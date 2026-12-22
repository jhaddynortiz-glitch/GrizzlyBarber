import { ArrowRight, Minus, Plus, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button, Select, TextField } from '@/components/ui';
import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';
import {
  DEFAULT_BUSINESS_CONFIG,
  loadBusinessConfig,
  saveBusinessConfig,
  uploadQrBnbImage,
  type BusinessConfigPayload,
} from '@/services/adminConfigService';
import type { WeeklySchedule } from '@/types';

const BOOKING_DAY_OPTIONS = [5, 7, 10, 14, 30] as const;

/** Flujo de verificación QR (P2c, Figma 46-7646). */
const QR_MODE_OPTIONS = [
  { value: 'manual', label: 'Manual · Comprobante' },
  { value: 'auto', label: 'Automático · API' },
] as const;

const WEEKDAYS = [
  { key: '1', label: 'Lun' },
  { key: '2', label: 'Mar' },
  { key: '3', label: 'Mié' },
  { key: '4', label: 'Jue' },
  { key: '5', label: 'Vie' },
  { key: '6', label: 'Sáb' },
  { key: '0', label: 'Dom' },
] as const;

const HOUR_OPTIONS = Array.from({ length: 25 }, (_, i) => i);
const padHour = (h: number) => `${String(h).padStart(2, '0')}:00`;

function StepperRow({
  title,
  subtitle,
  valueLabel,
  onDecrement,
  onIncrement,
  disableDecrement = false,
  disableIncrement = false,
}: {
  title: string;
  subtitle: string;
  valueLabel: string;
  onDecrement: () => void;
  onIncrement: () => void;
  disableDecrement?: boolean;
  disableIncrement?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-surface p-3.5">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-on-surface">{title}</p>
        <p className="text-xs text-outline">{subtitle}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2 rounded-xl border border-outline-variant/40 bg-surface-lowest p-1">
        <button
          type="button"
          onClick={onDecrement}
          disabled={disableDecrement}
          aria-label={`Disminuir ${title}`}
          className={cn(
            'flex h-7 w-7 items-center justify-center rounded-lg bg-surface-high text-on-surface transition-opacity disabled:opacity-40',
            focusRing,
          )}
        >
          <Minus aria-hidden className="h-3.5 w-3.5" />
        </button>
        <span className="min-w-[54px] text-center font-display text-xs font-bold text-primary">
          {valueLabel}
        </span>
        <button
          type="button"
          onClick={onIncrement}
          disabled={disableIncrement}
          aria-label={`Aumentar ${title}`}
          className={cn(
            'flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-on-primary transition-opacity disabled:opacity-40',
            focusRing,
          )}
        >
          <Plus aria-hidden className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

/**
 * Pestaña Ajustes de Negocio (`/admin/negocio?tab=ajustes`, Figma 46:7646).
 */
export function BusinessSettingsTab() {
  const [config, setConfig] = useState<BusinessConfigPayload>(DEFAULT_BUSINESS_CONFIG);
  const [latText, setLatText] = useState('');
  const [lngText, setLngText] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingQr, setUploadingQr] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editingBank, setEditingBank] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    loadBusinessConfig()
      .then((loaded) => {
        if (!active) return;
        setConfig(loaded);
        setLatText(loaded.shop.location ? String(loaded.shop.location.lat) : '');
        setLngText(loaded.shop.location ? String(loaded.shop.location.lng) : '');
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError('No pudimos cargar la configuración del negocio.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const updateShop = <K extends keyof BusinessConfigPayload['shop']>(
    key: K,
    value: BusinessConfigPayload['shop'][K],
  ) => {
    setNotice(null);
    setConfig((prev) => ({ ...prev, shop: { ...prev.shop, [key]: value } }));
  };

  const updateAccount = (
    key: keyof BusinessConfigPayload['shop']['paymentAccount'],
    value: string,
  ) => {
    setNotice(null);
    setConfig((prev) => ({
      ...prev,
      shop: {
        ...prev.shop,
        paymentAccount: { ...prev.shop.paymentAccount, [key]: value },
      },
    }));
  };

  const updateLoyalty = <K extends keyof BusinessConfigPayload['loyalty']>(
    key: K,
    value: BusinessConfigPayload['loyalty'][K],
  ) => {
    setNotice(null);
    setConfig((prev) => ({ ...prev, loyalty: { ...prev.loyalty, [key]: value } }));
  };

  const cycleBookingDays = (delta: -1 | 1) => {
    const idx = BOOKING_DAY_OPTIONS.indexOf(config.shop.bookingDays);
    const next =
      BOOKING_DAY_OPTIONS[Math.min(BOOKING_DAY_OPTIONS.length - 1, Math.max(0, idx + delta))];
    updateShop('bookingDays', next);
  };

  const toggleDayHours = (dayKey: string) => {
    const current: WeeklySchedule = config.shop.openingHours ?? {};
    const next: WeeklySchedule = {
      ...current,
      [dayKey]: current[dayKey] ? null : { start: 9, end: 21 },
    };
    updateShop('openingHours', next);
  };

  const changeDayHours = (dayKey: string, field: 'start' | 'end', value: number) => {
    const current: WeeklySchedule = config.shop.openingHours ?? {};
    const existing = current[dayKey] ?? { start: 9, end: 21 };
    const updated =
      field === 'start'
        ? { start: Math.min(value, existing.end - 1), end: existing.end }
        : { start: existing.start, end: Math.max(value, existing.start + 1) };
    updateShop('openingHours', { ...current, [dayKey]: updated });
  };

  const handleQrUpload = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setNotice(null);
    setUploadingQr(true);
    try {
      const url = await uploadQrBnbImage(file);
      updateAccount('qrImageUrl', url);
      setNotice('Imagen del QR BNB subida. Pulsa "Guardar cambios" para aplicarla.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No pudimos subir la imagen del QR.');
    } finally {
      setUploadingQr(false);
    }
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);

    const hasLat = latText.trim() !== '';
    const hasLng = lngText.trim() !== '';
    let location: { lat: number; lng: number } | null = null;
    if (hasLat || hasLng) {
      const lat = Number(latText);
      const lng = Number(lngText);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        setError('Las coordenadas deben ser números válidos.');
        return;
      }
      location = { lat, lng };
    }

    setSaving(true);
    try {
      const saved = await saveBusinessConfig({
        ...config,
        shop: { ...config.shop, location },
      });
      setConfig(saved);
      setNotice('Configuración guardada. Aplica a las próximas reservas y premios.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No pudimos guardar los cambios.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-4">
        {[0, 1, 2].map((key) => (
          <div key={key} className="h-44 animate-pulse rounded-2xl bg-surface-low" />
        ))}
      </div>
    );
  }

  const bookingIdx = BOOKING_DAY_OPTIONS.indexOf(config.shop.bookingDays);
  const salonShare = 100 - config.shop.barberSharePercent;

  return (
    <form onSubmit={(e) => void handleSave(e)} className="flex flex-col gap-4">
      {error && (
        <p role="alert" className="bg-error-container rounded-xl px-3.5 py-2.5 text-xs text-error">
          {error}
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="rounded-xl border border-primary/30 bg-primary/10 px-3.5 py-2.5 text-xs text-primary"
        >
          {notice}
        </p>
      )}

      {/* 1. Pagos QR y reservas */}
      <section className="flex flex-col gap-3 rounded-2xl border border-outline-variant/40 bg-surface-low p-4">
        <h2 className="font-display text-xs font-bold uppercase tracking-[0.08em] text-primary">
          PAGOS QR Y RESERVAS
        </h2>
        <StepperRow
          title="Adelanto fijo"
          subtitle="Monto para confirmar turno"
          valueLabel={`${config.shop.depositAmount} Bs`}
          onDecrement={() =>
            updateShop('depositAmount', Math.max(1, config.shop.depositAmount - 1))
          }
          onIncrement={() => updateShop('depositAmount', config.shop.depositAmount + 1)}
          disableDecrement={config.shop.depositAmount <= 1}
        />
        <StepperRow
          title="Tiempo para pagar QR"
          subtitle="Antes de liberar el horario"
          valueLabel={`${config.shop.holdMinutes} min`}
          onDecrement={() => updateShop('holdMinutes', Math.max(5, config.shop.holdMinutes - 1))}
          onIncrement={() => updateShop('holdMinutes', Math.min(60, config.shop.holdMinutes + 1))}
          disableDecrement={config.shop.holdMinutes <= 5}
          disableIncrement={config.shop.holdMinutes >= 60}
        />

        <div className="flex flex-col gap-2.5 rounded-xl bg-surface p-3.5">
          <div>
            <p className="text-sm font-semibold text-on-surface">Flujo de verificación QR</p>
            <p className="text-xs text-outline">Cómo se confirma el adelanto</p>
          </div>
          <div
            className="grid grid-cols-2 gap-1.5"
            role="group"
            aria-label="Flujo de verificación QR"
          >
            {QR_MODE_OPTIONS.map((option) => {
              const active = config.shop.qrVerificationMode === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateShop('qrVerificationMode', option.value)}
                  className={cn(
                    'rounded-lg px-2 py-2 font-display text-xs font-bold transition-colors',
                    active
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-high text-on-surface-variant hover:text-on-surface',
                    focusRing,
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-outline">
            Manual: el cliente sube su comprobante y el barbero aprueba. Automático: la API del
            banco confirma al instante. Aplica solo a reservas nuevas.
          </p>
        </div>

        <div className="flex flex-col gap-3 rounded-xl bg-surface p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-on-surface">
                Cuenta QR BNB · {config.shop.paymentAccount.accountNumber || 'Sin número'}
              </p>
              <p className="text-xs text-outline">
                {config.shop.paymentAccount.holder || 'Titular pendiente'} · Vigente{' '}
                {config.shop.paymentAccount.validUntil || '—'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingBank((v) => !v)}
              className={cn(
                'rounded-lg px-2 py-1 text-xs font-semibold text-primary hover:bg-primary/10',
                focusRing,
              )}
            >
              {editingBank ? 'Ocultar' : 'Editar cuenta'}
            </button>
          </div>

          {editingBank && (
            <div className="grid grid-cols-1 gap-2.5 pt-1">
              <TextField
                label="Banco"
                value={config.shop.paymentAccount.bank}
                onChange={(e) => updateAccount('bank', e.target.value)}
                required
              />
              <TextField
                label="Titular"
                value={config.shop.paymentAccount.holder}
                onChange={(e) => updateAccount('holder', e.target.value)}
                required
              />
              <TextField
                label="Número de cuenta"
                value={config.shop.paymentAccount.accountNumber}
                onChange={(e) => updateAccount('accountNumber', e.target.value)}
                required
              />
              <TextField
                label="Concepto"
                value={config.shop.paymentAccount.concept}
                onChange={(e) => updateAccount('concept', e.target.value)}
              />
              <TextField
                label="Vigencia (ej. Nov 2027)"
                value={config.shop.paymentAccount.validUntil}
                onChange={(e) => updateAccount('validUntil', e.target.value)}
              />
            </div>
          )}

          {config.shop.paymentAccount.qrImageUrl && (
            <div className="flex items-center gap-3 rounded-lg bg-surface-lowest p-2">
              <img
                src={config.shop.paymentAccount.qrImageUrl}
                alt="QR BNB actual"
                className="h-14 w-14 rounded object-cover"
              />
              <p className="text-xs text-on-surface-variant">Imagen de QR activa</p>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              void handleQrUpload(file);
            }}
          />
          <Button
            type="button"
            variant="secondary"
            fullWidth
            loading={uploadingQr}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload aria-hidden className="h-4 w-4" />
            Actualizar imagen del QR BNB
          </Button>
        </div>
      </section>

      {/* 2. Ventana de reservas */}
      <section className="flex flex-col gap-3 rounded-2xl border border-outline-variant/40 bg-surface-low p-4">
        <h2 className="font-display text-xs font-bold uppercase tracking-[0.08em] text-primary">
          VENTANA DE RESERVAS
        </h2>
        <StepperRow
          title="Días de anticipación"
          subtitle="Ventana visible al cliente"
          valueLabel={`${config.shop.bookingDays} días`}
          onDecrement={() => cycleBookingDays(-1)}
          onIncrement={() => cycleBookingDays(1)}
          disableDecrement={bookingIdx <= 0}
          disableIncrement={bookingIdx >= BOOKING_DAY_OPTIONS.length - 1}
        />
        <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Días de anticipación">
          {BOOKING_DAY_OPTIONS.map((days) => {
            const active = config.shop.bookingDays === days;
            return (
              <button
                key={days}
                type="button"
                aria-pressed={active}
                onClick={() => updateShop('bookingDays', days)}
                className={cn(
                  'rounded-lg py-2 font-display text-xs font-bold transition-colors',
                  active
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-high text-on-surface-variant hover:text-on-surface',
                  focusRing,
                )}
              >
                {days} días
              </button>
            );
          })}
        </div>
        <p className="text-xs text-outline">
          En fechas altas amplía a 14 días (2 semanas) para recibir reservas anticipadas.
        </p>
      </section>

      {/* 3. Tarjeta Grizzly */}
      <section className="flex flex-col gap-3 rounded-2xl border border-outline-variant/40 bg-surface-low p-4">
        <h2 className="font-display text-xs font-bold uppercase tracking-[0.08em] text-primary">
          TARJETA GRIZZLY
        </h2>
        <StepperRow
          title="Cortes para 1 gratis"
          subtitle="Sellos requeridos"
          valueLabel={String(config.loyalty.cutsRequired)}
          onDecrement={() =>
            updateLoyalty('cutsRequired', Math.max(1, config.loyalty.cutsRequired - 1))
          }
          onIncrement={() =>
            updateLoyalty('cutsRequired', Math.min(20, config.loyalty.cutsRequired + 1))
          }
          disableDecrement={config.loyalty.cutsRequired <= 1}
          disableIncrement={config.loyalty.cutsRequired >= 20}
        />
        <StepperRow
          title="Vigencia del premio"
          subtitle="Días para canjear"
          valueLabel={`${config.loyalty.rewardValidityDays} días`}
          onDecrement={() =>
            updateLoyalty('rewardValidityDays', Math.max(1, config.loyalty.rewardValidityDays - 5))
          }
          onIncrement={() =>
            updateLoyalty(
              'rewardValidityDays',
              Math.min(365, config.loyalty.rewardValidityDays + 5),
            )
          }
          disableDecrement={config.loyalty.rewardValidityDays <= 1}
          disableIncrement={config.loyalty.rewardValidityDays >= 365}
        />
      </section>

      {/* 4. Reparto barbero / salón */}
      <section className="flex flex-col gap-3 rounded-2xl border border-outline-variant/40 bg-surface-low p-4">
        <h2 className="font-display text-xs font-bold uppercase tracking-[0.08em] text-primary">
          REPARTO BARBERO / SALÓN
        </h2>
        <StepperRow
          title="Porcentaje del barbero"
          subtitle={`Salón recibe ${salonShare} %`}
          valueLabel={`${config.shop.barberSharePercent} %`}
          onDecrement={() =>
            updateShop('barberSharePercent', Math.max(1, config.shop.barberSharePercent - 5))
          }
          onIncrement={() =>
            updateShop('barberSharePercent', Math.min(100, config.shop.barberSharePercent + 5))
          }
          disableDecrement={config.shop.barberSharePercent <= 1}
          disableIncrement={config.shop.barberSharePercent >= 100}
        />
      </section>

      {/* 5. Ubicación y horario de atención */}
      <section className="flex flex-col gap-3 rounded-2xl border border-outline-variant/40 bg-surface-low p-4">
        <h2 className="font-display text-xs font-bold uppercase tracking-[0.08em] text-primary">
          UBICACIÓN Y HORARIO
        </h2>
        <div className="grid grid-cols-1 gap-2.5">
          <TextField
            label="Nombre del salón"
            value={config.shop.name}
            onChange={(e) => updateShop('name', e.target.value)}
            required
          />
          <TextField
            label="Dirección"
            value={config.shop.address}
            onChange={(e) => updateShop('address', e.target.value)}
            required
          />
          <TextField
            label="Ciudad"
            value={config.shop.city}
            onChange={(e) => updateShop('city', e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-2.5">
            <TextField
              label="Latitud"
              type="text"
              inputMode="decimal"
              value={latText}
              onChange={(e) => setLatText(e.target.value)}
              placeholder="-16.50"
            />
            <TextField
              label="Longitud"
              type="text"
              inputMode="decimal"
              value={lngText}
              onChange={(e) => setLngText(e.target.value)}
              placeholder="-68.12"
            />
          </div>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <p className="text-xs font-semibold text-on-surface-variant">Horario de atención</p>
          {WEEKDAYS.map(({ key, label }) => {
            const range = config.shop.openingHours?.[key] ?? null;
            return (
              <div
                key={key}
                className="flex items-center justify-between gap-2 rounded-xl bg-surface px-3 py-2"
              >
                <button
                  type="button"
                  aria-pressed={Boolean(range)}
                  onClick={() => toggleDayHours(key)}
                  className={cn(
                    'min-w-[52px] rounded-lg px-2.5 py-1 font-display text-xs font-bold',
                    range ? 'bg-primary text-on-primary' : 'bg-surface-high text-outline',
                    focusRing,
                  )}
                >
                  {label}
                </button>
                {range ? (
                  <div className="flex items-center gap-1.5 text-xs text-on-surface">
                    <Select
                      ariaLabel={`Apertura ${label}`}
                      value={range.start}
                      options={HOUR_OPTIONS.slice(0, 24).map((h) => ({
                        value: h,
                        label: padHour(h),
                        disabled: h >= range.end,
                      }))}
                      onValueChange={(v) => changeDayHours(key, 'start', v)}
                    />
                    <span className="text-outline">a</span>
                    <Select
                      ariaLabel={`Cierre ${label}`}
                      value={range.end}
                      options={HOUR_OPTIONS.slice(1).map((h) => ({
                        value: h,
                        label: padHour(h),
                        disabled: h <= range.start,
                      }))}
                      onValueChange={(v) => changeDayHours(key, 'end', v)}
                    />
                  </div>
                ) : (
                  <span className="text-xs text-outline">Cerrado</span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <Button type="submit" variant="gradient" size="lg" fullWidth loading={saving}>
        Guardar cambios
        <ArrowRight aria-hidden className="h-4 w-4" />
      </Button>
    </form>
  );
}
