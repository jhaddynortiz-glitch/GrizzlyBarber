import { ArrowRight, Check, Minus, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { BottomSheet, Button } from '@/components/ui';
import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';
import {
  assignBarber,
  lookupUserByEmail,
  type AssignBarberResult,
  type UserLookupResult,
} from '@/services/adminBarbersService';
import { BarberInitials } from './BarberStatusBadge';

const MIN_CHAIR = 1;
const MAX_CHAIR = 99;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface AddBarberSheetProps {
  open: boolean;
  occupiedChairs: number[];
  defaultChair: number;
  onOpenChange: (open: boolean) => void;
  onAssigned: (result: AssignBarberResult) => void;
}

/**
 * Hoja modal "Agregar barbero" (Figma 37:6838 · agregar-barbero D3).
 * Busca una cuenta existente por correo, valida sillón libre y asigna el rol de barbero.
 */
export function AddBarberSheet({
  open,
  occupiedChairs,
  defaultChair,
  onOpenChange,
  onAssigned,
}: AddBarberSheetProps) {
  const [busy, setBusy] = useState(false);

  return (
    <BottomSheet
      open={open}
      onOpenChange={(nextOpen) => !busy && onOpenChange(nextOpen)}
      title="Agregar barbero"
      description="El barbero debe tener una cuenta creada"
    >
      {open && (
        <AddBarberBody
          occupiedChairs={occupiedChairs}
          defaultChair={defaultChair}
          setBusy={setBusy}
          onAssigned={onAssigned}
        />
      )}
    </BottomSheet>
  );
}

function AddBarberBody({
  occupiedChairs,
  defaultChair,
  setBusy,
  onAssigned,
}: {
  occupiedChairs: number[];
  defaultChair: number;
  setBusy: (busy: boolean) => void;
  onAssigned: (result: AssignBarberResult) => void;
}) {
  const [email, setEmail] = useState('');
  const [searching, setSearching] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [lookup, setLookup] = useState<UserLookupResult | null>(null);
  const [chairNumber, setChairNumber] = useState(defaultChair);
  const [error, setError] = useState<string | null>(null);

  const chairTaken = occupiedChairs.includes(chairNumber);

  const handleSearch = async (e?: FormEvent) => {
    e?.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      setLookup(null);
      setError('Escribe un correo válido.');
      return;
    }

    setError(null);
    setLookup(null);
    setSearching(true);
    setBusy(true);
    try {
      const found = await lookupUserByEmail(cleanEmail);
      setLookup(found);
      if (found.isBarber) {
        setError('Esta cuenta ya tiene el rol de barbero.');
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No pudimos buscar ese correo.');
    } finally {
      setSearching(false);
      setBusy(false);
    }
  };

  const handleAssign = async () => {
    if (!lookup || lookup.isBarber || chairTaken) return;
    setError(null);
    setAssigning(true);
    setBusy(true);
    try {
      const result = await assignBarber(lookup.uid, chairNumber);
      onAssigned(result);
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : 'No pudimos asignar el rol de barbero.',
      );
    } finally {
      setAssigning(false);
      setBusy(false);
    }
  };

  const stepChair = (delta: number) => {
    setChairNumber((prev) => Math.min(MAX_CHAIR, Math.max(MIN_CHAIR, prev + delta)));
  };

  return (
    <div className="flex flex-col gap-[18px] pb-2">
      <form onSubmit={(e) => void handleSearch(e)} className="flex flex-col gap-1.5" noValidate>
        <label
          htmlFor="add-barber-email"
          className="font-display text-[13px] font-bold text-on-surface-variant"
        >
          Correo del usuario{' '}
          <span aria-hidden className="text-primary">
            *
          </span>
        </label>
        <div className="flex items-stretch gap-2">
          <input
            id="add-barber-email"
            type="email"
            autoComplete="email"
            placeholder="marcos.barber@gmail.com"
            value={email}
            disabled={assigning}
            onChange={(e) => {
              setEmail(e.target.value);
              if (lookup) setLookup(null);
              if (error) setError(null);
            }}
            className={cn(
              'h-11 min-w-0 flex-1 rounded-[10px] border border-primary/55 bg-background px-3.5 text-sm font-medium text-on-surface placeholder:text-outline focus:border-primary focus:outline-none',
              focusRing,
            )}
          />
          <Button
            type="submit"
            variant="secondary"
            loading={searching}
            disabled={assigning}
            className="w-24 shrink-0"
          >
            Buscar
          </Button>
        </div>
      </form>

      {lookup && !lookup.isBarber && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-success/50 bg-surface p-3.5"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <BarberInitials
              name={lookup.displayName}
              className="h-[42px] w-[42px] rounded-[10px] border-transparent bg-success/15 text-sm text-success"
            />
            <div className="min-w-0">
              <p className="truncate font-display text-base font-bold text-on-surface">
                {lookup.displayName}
              </p>
              <p className="truncate text-xs text-outline">
                {lookup.phone ? `${lookup.phone} · ` : ''}Rol actual: {lookup.roleLabel}
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success/15 px-2.5 py-1 font-display text-xs font-bold text-success">
            <Check aria-hidden className="h-3.5 w-3.5" />
            Existe
          </span>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-3">
          <span className="font-display text-sm font-bold text-on-surface-variant">
            N° de sillón asignado
          </span>
          <div className="flex items-center gap-3 rounded-[10px] border border-outline-variant/60 bg-background px-1.5 py-1">
            <button
              type="button"
              aria-label="Disminuir número de sillón"
              disabled={chairNumber <= MIN_CHAIR || assigning}
              onClick={() => stepChair(-1)}
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-[7px] bg-surface-high text-on-surface hover:bg-surface-highest disabled:opacity-40',
                focusRing,
              )}
            >
              <Minus aria-hidden className="h-4 w-4" />
            </button>
            <span className="min-w-[74px] text-center font-display text-sm font-bold text-primary">
              Sillón #{chairNumber}
            </span>
            <button
              type="button"
              aria-label="Aumentar número de sillón"
              disabled={chairNumber >= MAX_CHAIR || assigning}
              onClick={() => stepChair(1)}
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-[7px] bg-primary text-black hover:opacity-90 disabled:opacity-40',
                focusRing,
              )}
            >
              <Plus aria-hidden className="h-4 w-4" />
            </button>
          </div>
        </div>
        {chairTaken && (
          <p role="alert" className="text-right text-xs text-error">
            El sillón #{chairNumber} ya está ocupado por un barbero activo.
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="bg-error-container rounded-xl px-3.5 py-2.5 text-xs text-error">
          {error}
        </p>
      )}

      <Button
        type="button"
        variant="gradient"
        fullWidth
        loading={assigning}
        disabled={!lookup || lookup.isBarber || searching || chairTaken}
        onClick={() => void handleAssign()}
      >
        Asignar rol de barbero
        <ArrowRight aria-hidden className="h-4 w-4" />
      </Button>
    </div>
  );
}
