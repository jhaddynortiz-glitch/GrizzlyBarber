import type { Firestore } from 'firebase-admin/firestore';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BanecoClient,
  BanecoPaymentProvider,
  BankError,
  banecoConfigFromEnv,
  bankOrderStatus,
  clearBankTokenCache,
  isAuthorizedNotification,
  laPazDate,
  tokenExpiry,
  type BanecoConfig,
} from './baneco.js';
import { bankDecrypt } from './crypto.js';

const config: BanecoConfig = {
  apiUrl: 'https://banco.test/ApiGateway/',
  userName: 'usuario',
  password: 'clave',
  aesKey: '40A318B299F245C2B697176723088629',
  accountCredit: '1061602532',
  webhookToken: 'token-del-aviso-de-pago',
};

const jwt = (exp: number) => `h.${Buffer.from(JSON.stringify({ exp })).toString('base64url')}.f`;

type Call = { url: string; method: string; body: Record<string, unknown> | null; auth?: string };

/** `fetch` simulado: responde según la ruta y guarda las llamadas. */
function fakeBank(routes: Record<string, Array<{ status?: number; body: unknown }>>) {
  const calls: Call[] = [];
  const fetchImpl = vi.fn((url: string, init: RequestInit) => {
    const path = new URL(url).pathname.replace('/ApiGateway/', '');
    const headers = init.headers as Record<string, string>;
    calls.push({
      url: path,
      method: String(init.method),
      body:
        typeof init.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : null,
      auth: headers.Authorization,
    });
    const key = Object.keys(routes).find((k) => path.startsWith(k));
    const queue = key ? routes[key] : [];
    const next = queue.length > 1 ? queue.shift()! : queue[0];
    if (!next) throw new Error(`Ruta sin respuesta: ${path}`);
    return Promise.resolve(new Response(JSON.stringify(next.body), { status: next.status ?? 200 }));
  });
  return { fetchImpl, calls };
}

const NOW = Date.parse('2026-12-22T18:00:00Z');
const auth = { body: { token: jwt(NOW / 1000 + 3600), responseCode: 0, message: '' } };

beforeEach(() => clearBankTokenCache());

describe('configuración', () => {
  it('lee la URL y el secreto', () => {
    const { apiUrl, ...secret } = config;
    const read = banecoConfigFromEnv({
      BANECO_API_URL: apiUrl.slice(0, -1),
      BANECO_CONFIG: JSON.stringify(secret),
    });
    expect(read).toEqual(config);
  });

  it('falla sin la URL o con el secreto incompleto, sin mostrar valores', () => {
    expect(() => banecoConfigFromEnv({ BANECO_CONFIG: '{}' })).toThrow(/BANECO_API_URL/);
    expect(() => banecoConfigFromEnv({ BANECO_API_URL: 'https://x' })).toThrow(/BANECO_CONFIG/);
    const bad = JSON.stringify({ ...config, aesKey: 'corta' });
    let message = '';
    try {
      banecoConfigFromEnv({ BANECO_API_URL: 'https://x', BANECO_CONFIG: bad });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toMatch(/aesKey/);
    expect(message).not.toMatch(/clave|1061602532/);
  });
});

describe('BanecoClient', () => {
  it('se autentica con la contraseña cifrada y reutiliza el token', async () => {
    const { fetchImpl, calls } = fakeBank({
      'api/authentication/authenticate': [auth],
      'api/qrsimple/v2/statusQR': [{ body: { statusQrCode: 0, responseCode: 0 } }],
    });
    const client = new BanecoClient(config, fetchImpl, () => NOW);
    await client.statusQR('QR1');
    await client.statusQR('QR1');
    const logins = calls.filter((c) => c.url === 'api/authentication/authenticate');
    expect(logins).toHaveLength(1);
    expect(logins[0].body!.userName).toBe('usuario');
    expect(bankDecrypt(String(logins[0].body!.password), config.aesKey)).toBe('clave');
    expect(calls[1].auth).toMatch(/^Bearer h\./);
  });

  it('genera el QR de uso único con la cuenta cifrada', async () => {
    const { fetchImpl, calls } = fakeBank({
      'api/authentication/authenticate': [auth],
      'api/qrsimple/generateQR': [{ body: { qrId: 'Q1', qrImage: 'iVBOR', responseCode: 0 } }],
    });
    const client = new BanecoClient(config, fetchImpl, () => NOW);
    expect(
      await client.generateQR({
        transactionId: 'cita-1',
        amount: 10,
        description: 'Adelanto',
        dueDate: '2026-12-22',
      }),
    ).toEqual({ qrId: 'Q1', qrImage: 'iVBOR' });
    const body = calls[1].body!;
    expect(body).toMatchObject({
      transactionId: 'cita-1',
      currency: 'BOB',
      amount: 10,
      dueDate: '2026-12-22',
      singleUse: true,
      modifyAmount: false,
    });
    expect(bankDecrypt(String(body.accountCredit), config.aesKey)).toBe('1061602532');
  });

  it('renueva el token una vez si el banco responde 401', async () => {
    const { fetchImpl, calls } = fakeBank({
      'api/authentication/authenticate': [auth],
      'api/qrsimple/cancelQR': [{ status: 401, body: {} }, { body: { responseCode: 0 } }],
    });
    await new BanecoClient(config, fetchImpl, () => NOW).cancelQR('Q1');
    expect(calls.map((c) => c.url)).toEqual([
      'api/authentication/authenticate',
      'api/qrsimple/cancelQR',
      'api/authentication/authenticate',
      'api/qrsimple/cancelQR',
    ]);
    expect(calls[1].method).toBe('DELETE');
  });

  it('convierte responseCode distinto de 0 en error con el mensaje del banco', async () => {
    const { fetchImpl } = fakeBank({
      'api/authentication/authenticate': [auth],
      'api/qrsimple/cancelQR': [{ body: { responseCode: 5, message: 'QR pagado' } }],
    });
    await expect(new BanecoClient(config, fetchImpl, () => NOW).cancelQR('Q1')).rejects.toThrow(
      new BankError('El banco respondió QR pagado (api/qrsimple/cancelQR).'),
    );
  });

  it('falla si las credenciales no son válidas', async () => {
    const { fetchImpl } = fakeBank({
      'api/authentication/authenticate': [
        { body: { responseCode: 1, message: 'Credenciales de autenticación no valida' } },
      ],
    });
    await expect(new BanecoClient(config, fetchImpl, () => NOW).statusQR('Q')).rejects.toThrow(
      /Autenticación con el banco fallida: Credenciales/,
    );
  });
});

describe('reglas', () => {
  const paid = (amount: number, currency = 'BOB') => ({
    statusQrCode: 1,
    payments: [{ qrId: 'Q', amount, currency }],
  });

  it('pagado solo con estado 1 y el mismo monto en BOB', () => {
    expect(bankOrderStatus(paid(10), 10)).toBe('paid');
    expect(bankOrderStatus(paid(9), 10)).toBe('amount-mismatch');
    expect(bankOrderStatus(paid(10, 'USD'), 10)).toBe('amount-mismatch');
    expect(bankOrderStatus({ statusQrCode: 0, payments: [] }, 10)).toBe('pending');
    expect(bankOrderStatus({ statusQrCode: 9, payments: [] }, 10)).toBe('expired');
  });

  it('usa el exp del token menos 60 s', () => {
    expect(tokenExpiry(jwt(1000), 0)).toBe(940_000);
    expect(tokenExpiry('no-es-jwt', 5)).toBe(5 + 600_000);
  });

  it('fecha de vencimiento en hora de Bolivia', () => {
    expect(laPazDate(new Date('2026-12-23T02:30:00Z'))).toBe('2026-12-22');
  });

  it('acepta solo el Bearer Token configurado', () => {
    expect(isAuthorizedNotification('Bearer token-del-aviso-de-pago', config.webhookToken)).toBe(
      true,
    );
    expect(isAuthorizedNotification('Bearer otro', config.webhookToken)).toBe(false);
    expect(isAuthorizedNotification(undefined, config.webhookToken)).toBe(false);
    expect(isAuthorizedNotification('Basic abc', config.webhookToken)).toBe(false);
  });
});

describe('BanecoPaymentProvider', () => {
  const db = (amount: number) =>
    ({
      doc: () => ({ get: () => Promise.resolve({ get: () => amount }) }),
    }) as unknown as Firestore;

  const client = (over: Partial<BanecoClient>) => over as BanecoClient;

  it('crea la orden con el qrId y la imagen del banco', async () => {
    const generateQR = vi.fn().mockResolvedValue({ qrId: 'Q7', qrImage: 'iVBOR' });
    const provider = new BanecoPaymentProvider(db(10), client({ generateQR }));
    const order = await provider.createOrder({
      appointmentId: 'cita-1',
      amount: 10,
      expiresAt: new Date('2026-12-22T18:10:00Z'),
      description: 'x'.repeat(80),
    });
    expect(order).toEqual({
      orderId: 'baneco_Q7',
      qrPayload: 'Q7',
      qrImage: 'data:image/png;base64,iVBOR',
    });
    expect(generateQR).toHaveBeenCalledWith({
      transactionId: 'cita-1',
      amount: 10,
      description: 'x'.repeat(60),
      dueDate: '2026-12-22',
    });
  });

  it('no confirma un pago por otro monto y lo registra', async () => {
    const log = vi.fn();
    const statusQR = vi.fn().mockResolvedValue({
      statusQrCode: 1,
      payments: [{ qrId: 'Q7', amount: 5, currency: 'BOB' }],
    });
    const provider = new BanecoPaymentProvider(db(10), client({ statusQR }), log);
    expect(await provider.getStatus('baneco_Q7')).toBe('pending');
    expect(statusQR).toHaveBeenCalledWith('Q7');
    expect(log).toHaveBeenCalledTimes(1);
  });

  it('anula el QR de la orden', async () => {
    const cancelQR = vi.fn().mockResolvedValue(undefined);
    await new BanecoPaymentProvider(db(10), client({ cancelQR })).cancelOrder('baneco_Q7');
    expect(cancelQR).toHaveBeenCalledWith('Q7');
  });

  it('lee el qrId del aviso del banco', () => {
    const provider = new BanecoPaymentProvider(db(10), client({}));
    expect(provider.parseNotification({ payment: { qrId: '22113001016800000017' } })).toBe(
      'baneco_22113001016800000017',
    );
    expect(provider.parseNotification({ Payment: { qrId: 'Q1' } })).toBe('baneco_Q1');
    expect(provider.parseNotification({ payment: { qrId: '../x' } })).toBeNull();
    expect(provider.parseNotification({})).toBeNull();
  });
});
