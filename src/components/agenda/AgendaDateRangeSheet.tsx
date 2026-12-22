import { Calendar, RotateCcw } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { BottomSheet, Button, TextField } from '@/components/ui';
import { focusRing } from '@/components/ui/focus';
import { addLaPazDays } from '@/lib/boliviaTime';
import { cn } from '@/lib/cn';
import { MAX_RANGE_DAYS, agendaRangeDays } from '@/services/agendaService';

/** Hoja para buscar un rango de fechas en la agenda del barbero (`agenda-dias-pasados`). */
export function AgendaDateRangeSheet({
  open,
  todayKey,
  initialFrom,
  initialTo,
  hasCustomRange,
  onOpenChange,
  onApply,
  onReset,
}: {
  open: boolean;
  todayKey: string;
  initialFrom: string;
  initialTo: string;
  hasCustomRange: boolean;
  onOpenChange: (open: boolean) => void;
  onApply: (from: string, to: string) => void;
  onReset: () => void;
}) {
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [error, setError] = useState<string | null>(null);

  const applyPreset = (presetFrom: string, presetTo: string) => {
    setFrom(presetFrom);
    setTo(presetTo);
    setError(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!from || !to) return setError('Elige ambas fechas.');
    if (from > to) return setError('La fecha "Desde" no puede ser mayor a "Hasta".');
    const days = agendaRangeDays(from, to);
    if (days.length === 0) return setError('Rango de fechas inválido.');
    if (addLaPazDays(from, MAX_RANGE_DAYS - 1) < to) {
      return setError(`Puedes consultar hasta ${MAX_RANGE_DAYS} días por búsqueda.`);
    }
    setError(null);
    onApply(from, to);
  };

  const presets = [
    { label: 'Últimos 7 días', from: addLaPazDays(todayKey, -7), to: addLaPazDays(todayKey, -1) },
    { label: 'Últimos 15 días', from: addLaPazDays(todayKey, -15), to: todayKey },
    { label: 'Últimos 30 días', from: addLaPazDays(todayKey, -29), to: todayKey },
  ];

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Buscar por fechas"
      description="Consulta citas de días anteriores para revisar o confirmar cobros pendientes"
    >
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-1.5">
          {presets.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => applyPreset(p.from, p.to)}
              className={cn(
                'rounded-full border px-3 py-1.5 font-display text-xs font-semibold transition-colors',
                from === p.from && to === p.to
                  ? 'border-primary bg-primary/15 text-primary'
                  : 'border-outline-variant/40 bg-surface-high text-on-surface-variant hover:border-outline-variant',
                focusRing,
              )}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <TextField
            label="Desde"
            type="date"
            value={from}
            max={todayKey}
            onChange={(e) => {
              setFrom(e.target.value);
              setError(null);
            }}
            required
          />
          <TextField
            label="Hasta"
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setError(null);
            }}
            required
          />
        </div>

        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}

        <div className="flex flex-col gap-2">
          <Button type="submit" variant="gradient" size="lg" fullWidth>
            <Calendar aria-hidden className="h-4 w-4" />
            Ver rango
          </Button>
          {hasCustomRange && (
            <Button
              type="button"
              variant="secondary"
              size="md"
              fullWidth
              onClick={() => {
                onReset();
                onOpenChange(false);
              }}
            >
              <RotateCcw aria-hidden className="h-4 w-4" />
              Volver a vista actual
            </Button>
          )}
        </div>
      </form>
    </BottomSheet>
  );
}
