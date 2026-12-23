/**
 * Banco Económico · API Market v1.4.0, Pago Simple QR (integracion-api-banco-economico-qr D2, D3).
 * Solo servidor: credenciales en el secreto `BANECO_CONFIG`, URL en `BANECO_API_URL`.
 */
import { timingSafeEqual } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { z } from 'zod';
import { bankEncrypt } from './crypto.js';
import type { CreateOrderInput, PaymentProvider, ProviderOrderStatus } from './provider.js';

const configSchema = z.object({
  userName: z.string().min(1),
  password: z.string().min(1),
  aesKey: z.string().length(32),
  accountCredit: z.string().min(1),
  webhookToken: z.string().min(16),
});

export interface BanecoConfig extends z.infer<typeof configSchema> {
  apiUrl: string;
}

/** Lee la configuración del entorno; falla con un mensaje claro si falta algo (D6). */
export function banecoConfigFromEnv(env: NodeJS.ProcessEnv = process.env): BanecoConfig {
  const apiUrl = env.BANECO_API_URL?.trim();
  if (!apiUrl) throw new Error('Falta BANECO_API_URL en functions/.env.<proyecto>.');
  let raw: unknown;
  try {
    raw = JSON.parse(env.BANECO_CONFIG ?? '');
  } catch {
    throw new Error('Falta el secreto BANECO_CONFIG o no es JSON.');
  }
  const parsed = configSchema.safeParse(raw);
  if (!parsed.success) {
    // Solo los nombres de los campos: nunca los valores.
    const fields = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new Error(`BANECO_CONFIG incompleto o inválido: ${fields}.`);
  }
  return { ...parsed.data, apiUrl: apiUrl.endsWith('/') ? apiUrl : `${apiUrl}/` };
}

export class BankError extends Error {}

interface BankResponse {
  responseCode?: number;
  message?: string;
}

export interface PaymentQR {
  qrId: string;
  transactionId?: string;
  amount: number;
  currency: string;
  paymentDate?: string;
  paymentTime?: string;
}

type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

/** Vence 60 s antes del `exp` del JWT; sin `exp`, 10 minutos. */
export function tokenExpiry(token: string, now: number): number {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString()) as {
      exp?: unknown;
    };
    if (typeof payload.exp === 'number') return payload.exp * 1000 - 60_000;
  } catch {
    // Token sin formato JWT legible: se usa el plazo por defecto.
  }
  return now + 10 * 60_000;
}

const tokenCache = new Map<string, { value: string; expiresAt: number }>();

/** Solo tests. */
export function clearBankTokenCache() {
  tokenCache.clear();
}

export class BanecoClient {
  constructor(
    private readonly config: BanecoConfig,
    private readonly fetchImpl: FetchLike = fetch,
    private readonly now: () => number = Date.now,
  ) {}

  private get cacheKey() {
    return `${this.config.apiUrl}|${this.config.userName}`;
  }

  private async send<T extends BankResponse>(
    method: string,
    path: string,
    body?: unknown,
    token?: string,
  ): Promise<{ status: number; data: T }> {
    const response = await this.fetchImpl(new URL(path, this.config.apiUrl).toString(), {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    const data = (await response.json().catch(() => ({}))) as T;
    return { status: response.status, data };
  }

  private async token(): Promise<string> {
    const cached = tokenCache.get(this.cacheKey);
    if (cached && cached.expiresAt > this.now()) return cached.value;
    const { status, data } = await this.send<BankResponse & { token?: string }>(
      'POST',
      'api/authentication/authenticate',
      {
        userName: this.config.userName,
        password: bankEncrypt(this.config.password, this.config.aesKey),
      },
    );
    if (status !== 200 || data.responseCode !== 0 || !data.token) {
      throw new BankError(`Autenticación con el banco fallida: ${data.message || status}`);
    }
    tokenCache.set(this.cacheKey, {
      value: data.token,
      expiresAt: tokenExpiry(data.token, this.now()),
    });
    return data.token;
  }

  /** Llamada autenticada; si el banco responde 401 renueva el token una vez. */
  private async call<T extends BankResponse>(method: string, path: string, body?: unknown) {
    let result = await this.send<T>(method, path, body, await this.token());
    if (result.status === 401) {
      tokenCache.delete(this.cacheKey);
      result = await this.send<T>(method, path, body, await this.token());
    }
    if (result.status !== 200 || result.data.responseCode !== 0) {
      throw new BankError(`El banco respondió ${result.data.message || result.status} (${path}).`);
    }
    return result.data;
  }

  generateQR(input: {
    transactionId: string;
    amount: number;
    description: string;
    dueDate: string;
  }) {
    return this.call<BankResponse & { qrId?: string; qrImage?: string }>(
      'POST',
      'api/qrsimple/generateQR',
      {
        transactionId: input.transactionId,
        accountCredit: bankEncrypt(this.config.accountCredit, this.config.aesKey),
        currency: 'BOB',
        amount: Math.round(input.amount * 100) / 100,
        description: input.description,
        dueDate: input.dueDate,
        singleUse: true,
        modifyAmount: false,
      },
    ).then((data) => {
      if (!data.qrId || !data.qrImage) throw new BankError('El banco no devolvió el QR.');
      return { qrId: data.qrId, qrImage: data.qrImage };
    });
  }

  statusQR(qrId: string) {
    return this.call<
      BankResponse & { statusQrCode?: number; payment?: PaymentQR | PaymentQR[] | null }
    >('GET', `api/qrsimple/v2/statusQR/${encodeURIComponent(qrId)}`).then((data) => ({
      statusQrCode: data.statusQrCode ?? 0,
      payments: Array.isArray(data.payment) ? data.payment : data.payment ? [data.payment] : [],
    }));
  }

  async cancelQR(qrId: string): Promise<void> {
    await this.call('DELETE', 'api/qrsimple/cancelQR', { qrId });
  }
}

const ORDER_PREFIX = 'baneco_';
const QR_ID = /^[A-Za-z0-9-]{1,64}$/;

export const banecoOrderId = (qrId: string) => `${ORDER_PREFIX}${qrId}`;

function qrIdOf(orderId: string): string {
  if (!orderId.startsWith(ORDER_PREFIX)) throw new Error(`Orden ajena al banco: ${orderId}`);
  return orderId.slice(ORDER_PREFIX.length);
}

/** Fecha `yyyy-MM-dd` en Bolivia (vencimiento del QR; se anula antes, D4). */
export function laPazDate(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/La_Paz' }).format(date);
}

/** Pagado solo con el estado 1 y un pago por el mismo monto en bolivianos (D2). */
export function bankOrderStatus(
  status: { statusQrCode: number; payments: PaymentQR[] },
  expectedAmount: number,
): ProviderOrderStatus | 'amount-mismatch' {
  if (status.statusQrCode === 9) return 'expired';
  if (status.statusQrCode !== 1) return 'pending';
  const matches = status.payments.some(
    (p) => p.currency === 'BOB' && Math.abs(Number(p.amount) - expectedAmount) < 0.005,
  );
  return matches ? 'paid' : 'amount-mismatch';
}

/** Bearer Token del aviso, comparado en tiempo constante (D3). */
export function isAuthorizedNotification(header: string | undefined, token: string): boolean {
  const match = /^Bearer\s+(.+)$/i.exec(header ?? '');
  if (!match) return false;
  const given = Buffer.from(match[1].trim());
  const expected = Buffer.from(token);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export class BanecoPaymentProvider implements PaymentProvider {
  readonly name = 'baneco' as const;

  constructor(
    private readonly db: Firestore,
    private readonly client: BanecoClient,
    private readonly log: (message: string, data: object) => void = console.warn,
  ) {}

  async createOrder({ appointmentId, amount, expiresAt, description }: CreateOrderInput) {
    const { qrId, qrImage } = await this.client.generateQR({
      transactionId: appointmentId,
      amount,
      description: description.slice(0, 60),
      dueDate: laPazDate(expiresAt),
    });
    return {
      orderId: banecoOrderId(qrId),
      qrPayload: qrId,
      qrImage: `data:image/png;base64,${qrImage}`,
    };
  }

  async getStatus(orderId: string): Promise<ProviderOrderStatus> {
    const qrId = qrIdOf(orderId);
    const [status, payment] = await Promise.all([
      this.client.statusQR(qrId),
      this.db.doc(`payments/${orderId}`).get(),
    ]);
    const result = bankOrderStatus(status, Number(payment.get('amount')));
    if (result === 'amount-mismatch') {
      this.log('Pago del banco con monto distinto: no se confirma', {
        orderId,
        expected: Number(payment.get('amount')),
        received: status.payments.map((p) => `${p.amount} ${p.currency}`),
      });
      return 'pending';
    }
    return result;
  }

  async cancelOrder(orderId: string): Promise<void> {
    await this.client.cancelQR(qrIdOf(orderId));
  }

  /** La barbería devuelve el adelanto a mano (Reservas › Incidencias). */
  refund(): Promise<void> {
    return Promise.resolve();
  }

  parseNotification(body: unknown): string | null {
    if (typeof body !== 'object' || body === null) return null;
    const record = body as Record<string, unknown>;
    const payment = (record.payment ?? record.Payment) as Record<string, unknown> | undefined;
    const qrId = payment?.qrId;
    return typeof qrId === 'string' && QR_ID.test(qrId) ? banecoOrderId(qrId) : null;
  }
}
