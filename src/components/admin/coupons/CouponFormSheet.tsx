import { ArrowRight, Check, Minus, Plus, Sparkles } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { BottomSheet, Button, TextField } from '@/components/ui';
import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';
import { laPazDateKey, addLaPazDays } from '@/lib/boliviaTime';
import { saveAdminCoupon } from '@/services/adminCouponsService';
import type { AdminCoupon, Barber, ServiceItem } from '@/types';

const DAYS = [
  { day: 1, letter: 'L' },
  { day: 2, letter: 'M' },
  { day: 3, letter: 'X' },
  { day: 4, letter: 'J' },
  { day: 5, letter: 'V' },
  { day: 6, letter: 'S' },
  { day: 0, letter: 'D' },
] as const;

const HOURS = [
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
  '18:00',
  '19:00',
  '20:00',
] as const;

function randomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'GRIZZLY';
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

/**
 * Hoja modal "Configurar cupón" (Figma 54:11192).
 */
export function CouponFormSheet({
  coupon,
  services,
  barbers,
  prefillDays,
  prefillHours,
  onOpenChange,
  onSaved,
}: {
  coupon: AdminCoupon | null;
  services: ServiceItem[];
  barbers: Barber[];
  prefillDays?: number[];
  prefillHours?: string[];
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const today = laPazDateKey(new Date());
  const editing = Boolean(coupon);

  const [code, setCode] = useState(coupon?.code ?? '');
  const [type] = useState(coupon?.type ?? 'discount');
  const [discountBs, setDiscountBs] = useState(coupon?.discountBs ?? 10);
  const [perk] = useState(coupon?.perk ?? '');
  const [pairPrice] = useState(coupon?.price ?? 70);
  const [label, setLabel] = useState(coupon?.label ?? '');
  const [unlimited, setUnlimited] = useState(coupon ? coupon.maxUses === null : false);
  const [maxUses, setMaxUses] = useState(coupon?.maxUses ?? 20);
  const [maxUsesPerClient, setMaxUsesPerClient] = useState(coupon?.maxUsesPerClient ?? 1);
  const [serviceIds, setServiceIds] = useState<string[]>(coupon?.serviceIds ?? []);
  const [barberIds, setBarberIds] = useState<string[]>(coupon?.barberIds ?? []);
  const [validDays, setValidDays] = useState<number[]>(coupon?.validDays ?? prefillDays ?? []);
  const [validHours, setValidHours] = useState<string[]>(coupon?.validHours ?? prefillHours ?? []);
  const [validFrom, setValidFrom] = useState(coupon?.validFrom ?? today);
  const [validUntil, setValidUntil] = useState(coupon?.validUntil ?? addLaPazDays(today, 14));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleItem = <T,>(list: T[], item: T, setList: (next: T[]) => void) => {
    setList(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase();
    const cleanLabel = label.trim().replace(/\s+/g, ' ');
    if (!/^[A-Z0-9-]{4,20}$/.test(cleanCode)) {
      return setError('El código debe tener entre 4 y 20 caracteres (letras, números o -).');
    }
    if (cleanLabel.length < 3 || cleanLabel.length > 120) {
      return setError('Escribe un texto visible para el cliente (3 a 120 caracteres).');
    }
    if (validFrom > validUntil) {
      return setError('La fecha de inicio no puede ser mayor a la fecha fin.');
    }

    setError(null);
    setSaving(true);
    try {
      await saveAdminCoupon({
        code: cleanCode,
        type,
        label: cleanLabel,
        ...(type === 'discount' ? { discountBs } : {}),
        ...(type === 'upgrade' ? { perk } : {}),
        ...(type === 'pair' ? { price: pairPrice } : {}),
        serviceIds,
        barberIds,
        validDays,
        validHours,
        maxUses: unlimited ? null : maxUses,
        maxUsesPerClient,
        validFrom,
        validUntil,
        active: coupon ? coupon.active : true,
      });
      onSaved();
    } catch (failure) {
      setSaving(false);
      setError(failure instanceof Error ? failure.message : 'No pudimos guardar el cupón.');
    }
  };

  return (
    <BottomSheet
      open
      onOpenChange={(open) => !saving && onOpenChange(open)}
      title="Configurar cupón"
      description="Crea una promoción para subir reservas"
    >
      <form noValidate onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-2.5">
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <span className="font-display text-[11px] font-bold uppercase tracking-[0.06em] text-on-surface-variant">
                Código *
              </span>
              {!editing && (
                <button
                  type="button"
                  onClick={() => setCode(randomCode())}
                  className={cn(
                    'inline-flex items-center gap-1 text-[11px] font-bold text-primary',
                    focusRing,
                  )}
                >
                  <Sparkles aria-hidden className="h-3 w-3" />
                  Generar
                </button>
              )}
            </div>
            <input
              aria-label="Código"
              value={code}
              disabled={editing || saving}
              onChange={(e) =>
                setCode(
                  e.target.value
                    .toUpperCase()
                    .replace(/[^A-Z0-9-]/g, '')
                    .slice(0, 20),
                )
              }
              placeholder="MARTES10"
              className="h-11 rounded-xl border border-outline-variant/40 bg-surface-lowest px-3 font-display text-sm font-bold uppercase text-on-surface disabled:opacity-60"
            />
          </div>

          {type === 'discount' && (
            <div className="flex flex-col gap-1">
              <span className="font-display text-[11px] font-bold uppercase tracking-[0.06em] text-on-surface-variant">
                Descuento *
              </span>
              <div className="flex h-11 items-center justify-between rounded-xl border border-outline-variant/40 bg-surface-lowest px-1.5">
                <button
                  type="button"
                  aria-label="Disminuir descuento"
                  disabled={saving || discountBs <= 1}
                  onClick={() => setDiscountBs((v) => Math.max(1, v - 5))}
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-high text-on-surface disabled:opacity-40"
                >
                  <Minus aria-hidden className="h-3.5 w-3.5" />
                </button>
                <span className="font-display text-sm font-bold text-primary">{discountBs} Bs</span>
                <button
                  type="button"
                  aria-label="Aumentar descuento"
                  disabled={saving}
                  onClick={() => setDiscountBs((v) => v + 5)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-on-primary"
                >
                  <Plus aria-hidden className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        <TextField
          label="Texto visible para el cliente"
          placeholder="Ej. 10 Bs de descuento en mañanas de Mar y Mié"
          value={label}
          onChange={(e) => setLabel(e.target.value.slice(0, 120))}
          disabled={saving}
          required
        />

        <div className="grid grid-cols-2 gap-2.5">
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <span className="font-display text-[11px] font-bold uppercase tracking-[0.06em] text-on-surface-variant">
                Límite *
              </span>
              <button
                type="button"
                onClick={() => setUnlimited((u) => !u)}
                className="text-[11px] font-bold text-primary"
              >
                {unlimited ? 'Con límite' : 'Sin límite'}
              </button>
            </div>
            <div className="flex h-11 items-center justify-between rounded-xl border border-outline-variant/40 bg-surface-lowest px-1.5">
              <button
                type="button"
                aria-label="Disminuir límite"
                disabled={saving || unlimited || maxUses <= 1}
                onClick={() => setMaxUses((v) => Math.max(1, v - 5))}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-high text-on-surface disabled:opacity-40"
              >
                <Minus aria-hidden className="h-3.5 w-3.5" />
              </button>
              <span className="font-display text-sm font-bold text-on-surface">
                {unlimited ? '∞' : maxUses}
              </span>
              <button
                type="button"
                aria-label="Aumentar límite"
                disabled={saving || unlimited}
                onClick={() => setMaxUses((v) => v + 5)}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-on-primary disabled:opacity-40"
              >
                <Plus aria-hidden className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <span className="font-display text-[11px] font-bold uppercase tracking-[0.06em] text-on-surface-variant">
              Por cliente
            </span>
            <div className="flex h-11 items-center justify-between rounded-xl border border-outline-variant/40 bg-surface-lowest px-1.5">
              <button
                type="button"
                aria-label="Disminuir por cliente"
                disabled={saving || maxUsesPerClient <= 1}
                onClick={() => setMaxUsesPerClient((v) => Math.max(1, v - 1))}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-high text-on-surface disabled:opacity-40"
              >
                <Minus aria-hidden className="h-3.5 w-3.5" />
              </button>
              <span className="font-display text-sm font-bold text-on-surface">
                {maxUsesPerClient}
              </span>
              <button
                type="button"
                aria-label="Aumentar por cliente"
                disabled={saving}
                onClick={() => setMaxUsesPerClient((v) => v + 1)}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-on-primary"
              >
                <Plus aria-hidden className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Servicios */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-on-surface">Servicios donde aplica</span>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setServiceIds([])}
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold',
                serviceIds.length === 0
                  ? 'border border-primary bg-primary/15 text-primary'
                  : 'bg-surface-high text-on-surface-variant',
                focusRing,
              )}
            >
              Todos {serviceIds.length === 0 && <Check aria-hidden className="h-3 w-3" />}
            </button>
            {services
              .filter((s) => s.active)
              .map((s) => {
                const active = serviceIds.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleItem(serviceIds, s.id, setServiceIds)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold',
                      active
                        ? 'border border-primary bg-primary/15 text-primary'
                        : 'bg-surface-high text-on-surface-variant',
                      focusRing,
                    )}
                  >
                    {s.name} {active && <Check aria-hidden className="h-3 w-3" />}
                  </button>
                );
              })}
          </div>
        </div>

        {/* Barberos */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-on-surface">Barberos donde aplica</span>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setBarberIds([])}
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold',
                barberIds.length === 0
                  ? 'border border-primary bg-primary/15 text-primary'
                  : 'bg-surface-high text-on-surface-variant',
                focusRing,
              )}
            >
              Todos {barberIds.length === 0 && <Check aria-hidden className="h-3 w-3" />}
            </button>
            {barbers
              .filter((b) => b.active)
              .map((b) => {
                const active = barberIds.includes(b.id);
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => toggleItem(barberIds, b.id, setBarberIds)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold',
                      active
                        ? 'border border-primary bg-primary/15 text-primary'
                        : 'bg-surface-high text-on-surface-variant',
                      focusRing,
                    )}
                  >
                    {b.name} {active && <Check aria-hidden className="h-3 w-3" />}
                  </button>
                );
              })}
          </div>
        </div>

        {/* Días válidos */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-on-surface">Días válidos</span>
            <button
              type="button"
              onClick={() => setValidDays([])}
              className="text-xs font-bold text-primary"
            >
              Todos
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {DAYS.map(({ day, letter }) => {
              const active = validDays.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleItem(validDays, day, setValidDays)}
                  className={cn(
                    'flex h-11 flex-col items-center justify-center rounded-xl border font-display text-xs font-bold',
                    active
                      ? 'border-primary bg-primary/15 text-primary'
                      : 'border-outline-variant/30 bg-surface-lowest text-outline',
                    focusRing,
                  )}
                >
                  <span>{letter}</span>
                  <span className="text-[10px]">{active ? '✓' : '-'}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Horarios habilitados */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-on-surface">
              Horarios habilitados (toca para activar)
            </span>
            <button
              type="button"
              onClick={() => setValidHours([])}
              className="text-xs font-bold text-primary"
            >
              Todas
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {HOURS.map((h) => {
              const active = validHours.includes(h);
              return (
                <button
                  key={h}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleItem(validHours, h, setValidHours)}
                  className={cn(
                    'flex h-11 flex-col items-center justify-center rounded-xl border font-display text-xs font-bold',
                    active
                      ? 'border-primary bg-primary/15 text-primary'
                      : 'border-outline-variant/30 bg-surface-lowest text-outline',
                    focusRing,
                  )}
                >
                  <span>{h}</span>
                  <span className="text-[9px] uppercase">{active ? 'Activo' : 'Off'}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Vigencia */}
        <div className="grid grid-cols-2 gap-2.5">
          <TextField
            label="Vigente desde"
            type="date"
            value={validFrom}
            onChange={(e) => setValidFrom(e.target.value)}
            disabled={saving}
            required
          />
          <TextField
            label="Vigente hasta"
            type="date"
            value={validUntil}
            onChange={(e) => setValidUntil(e.target.value)}
            disabled={saving}
            required
          />
        </div>

        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}

        <Button type="submit" variant="gradient" size="lg" fullWidth loading={saving}>
          {editing ? 'Guardar cambios' : 'Guardar y activar cupón'}
          <ArrowRight aria-hidden className="h-4 w-4" />
        </Button>
      </form>
    </BottomSheet>
  );
}
