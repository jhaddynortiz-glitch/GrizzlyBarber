import { AlertTriangle, Check, Lock, Scissors, Unlock } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BlockRulesSheet, type BlockRuleSaved } from '@/components/barber-profile/BlockRulesSheet';
import { ExtraDayPanel } from '@/components/barber-profile/ExtraDayPanel';
import { OfferingSheet } from '@/components/barber-profile/OfferingSheet';
import { SectionError, Skeleton } from '@/components/home/SectionError';
import { Button, Toggle } from '@/components/ui';
import { focusRing } from '@/components/ui/focus';
import { useNow } from '@/hooks/useNow';
import { cn } from '@/lib/cn';
import { watchBarberAppointments } from '@/services/agendaService';
import { bookingDays, dateAt, watchTakenSlots } from '@/services/availabilityService';
import {
  blockHour,
  profileDay,
  saveOffering,
  setAdminDayInactive,
  setExtraDay,
  unblockHour,
  watchBarber,
  type ProfileHour,
} from '@/services/barberProfileService';
import { listServices } from '@/services/catalogService';
import type { Appointment, Barber, ServiceItem, Slot } from '@/types';

const weekday = new Intl.DateTimeFormat('es-BO', { weekday: 'long' });
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

const HOUR_TEXT: Record<ProfileHour['state'], string> = {
  booked: 'Cita',
  holding: 'En pago',
  blocked: 'Inactivo',
  free: 'Disponible',
};

function SectionTitle({ id, children }: { id: string; children: string }) {
  return (
    <h2 id={id} className="font-display text-xl font-bold tracking-[-0.01em] text-on-surface">
      {children}
    </h2>
  );
}

/**
 * Pestaña Servicios en `/admin/barberos/:barberId` (Figma 37:7801 · AD9).
 * Permite al admin gestionar días inactivos, bloqueos de horas y servicios del barbero.
 */
export function AdminBarberServicesTab({ barberId }: { barberId: string }) {
  const now = useNow(30_000);
  const days = bookingDays(now);
  const daysKey = days.join(',');

  const [barberState, setBarberState] = useState<{
    id: string;
    barber: Barber | null;
    error?: boolean;
  } | null>(null);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [servicesError, setServicesError] = useState(false);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [selectedHour, setSelectedHour] = useState<string | null>(null);
  const [confirmInactive, setConfirmInactive] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [editing, setEditing] = useState<{
    service?: ServiceItem;
    current?: { price: number; durationMinutes: number; active: boolean };
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;
    listServices().then(
      (list) => {
        if (!active) return;
        setServices(list);
        setServicesError(false);
      },
      () => active && setServicesError(true),
    );
    const stopBarber = watchBarber(
      barberId,
      (b) => active && setBarberState({ id: barberId, barber: b }),
      () => active && setBarberState({ id: barberId, barber: null, error: true }),
    );
    const dayList = daysKey.split(',');
    const stopAppts = watchBarberAppointments(
      barberId,
      dayList,
      (list) => active && setAppointments(list),
      () => undefined,
    );
    const stopSlots = watchTakenSlots(
      barberId,
      dayList,
      (list) => active && setSlots(list),
      () => undefined,
    );
    return () => {
      active = false;
      stopBarber();
      stopAppts();
      stopSlots();
    };
  }, [barberId, daysKey, reloadToken]);

  const barber = barberState?.id === barberId ? barberState.barber : null;
  const loadError = (barberState?.id === barberId && barberState.error) || servicesError;

  const profileDays = useMemo(() => {
    if (!barber) return [];
    return days.map((d) =>
      profileDay(
        barber,
        d,
        appointments.filter((a) => a.date === d),
        slots.filter((s) => s.date === d),
        now,
      ),
    );
  }, [barber, days, appointments, slots, now]);

  const day = profileDays.find((d) => d.date === selectedDay) ?? profileDays[0] ?? null;
  const hour = day?.hours.find((h) => h.startTime === selectedHour) ?? null;

  if (loadError) {
    return (
      <SectionError
        message="No pudimos cargar los servicios y disponibilidad."
        onRetry={() => setReloadToken((n) => n + 1)}
      />
    );
  }
  if (!barber || !day) {
    return (
      <div aria-busy="true" aria-label="Cargando servicios" className="flex flex-col gap-3">
        <Skeleton className="h-[110px]" />
        <Skeleton className="h-[180px]" />
      </div>
    );
  }

  const run = (action: () => Promise<unknown>, okText?: string) => {
    setBusy(true);
    setNotice(null);
    action().then(
      () => {
        setBusy(false);
        setSelectedHour(null);
        setConfirmInactive(false);
        if (okText) setNotice({ text: okText });
      },
      (failure: unknown) => {
        setBusy(false);
        setNotice({
          text: failure instanceof Error ? failure.message : 'No pudimos guardar el cambio.',
          error: true,
        });
      },
    );
  };

  const toggleDayInactive = (next: boolean) => {
    if (!next) {
      run(() => setAdminDayInactive(barberId, day.date, false), 'Día habilitado nuevamente.');
      return;
    }
    if (day.confirmed.length > 0 && !confirmInactive) {
      setConfirmInactive(true);
      return;
    }
    run(
      () => setAdminDayInactive(barberId, day.date, true),
      'Día marcado como inactivo todo el día.',
    );
  };

  const canToggleHour =
    hour !== null && !hour.past && (hour.state === 'free' || hour.state === 'blocked');

  return (
    <div className="flex flex-col gap-6">
      {notice && (
        <p
          role={notice.error ? 'alert' : 'status'}
          className={cn(
            'rounded-xl px-4 py-3 text-sm',
            notice.error ? 'bg-error-container text-error' : 'bg-success/10 text-success',
          )}
        >
          {notice.text}
        </p>
      )}

      <section aria-labelledby="admin-days-title" className="flex flex-col gap-3">
        <SectionTitle id="admin-days-title">Disponibilidad de días</SectionTitle>
        <Toggle
          label="Inactivo todo el día"
          checked={day.inactive}
          disabled={busy || !day.workable}
          onCheckedChange={toggleDayInactive}
        />
        {confirmInactive && (
          <div
            role="alertdialog"
            aria-label="Confirmar día inactivo"
            className="flex flex-col gap-3 rounded-xl border border-error/40 bg-surface-low p-4"
          >
            <p className="flex items-start gap-2 text-xs text-on-surface">
              <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-error" />
              <span>
                Este barbero tiene {day.confirmed.length}{' '}
                {day.confirmed.length === 1 ? 'cita confirmada' : 'citas confirmadas'} ese día. Si
                lo marcas inactivo no recibirá nuevas reservas, pero sus citas actuales se
                mantienen.
              </span>
            </p>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() =>
                  run(
                    () => setAdminDayInactive(barberId, day.date, true),
                    'Día marcado como inactivo todo el día.',
                  )
                }
              >
                Marcar inactivo igual
              </Button>
              <Button variant="secondary" disabled={busy} onClick={() => setConfirmInactive(false)}>
                Volver
              </Button>
            </div>
          </div>
        )}

        <ul
          aria-label="Día"
          className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]"
        >
          {profileDays.map((d, i) => {
            const active = d.date === day.date;
            const off = d.inactive || !d.workable;
            const date = dateAt(d.date);
            return (
              <li key={d.date} className="shrink-0">
                <button
                  type="button"
                  aria-pressed={active}
                  aria-label={`${cap(weekday.format(date))} ${date.getDate()}, ${off ? 'inactivo' : `${d.free} cupos`}`}
                  onClick={() => {
                    setSelectedDay(d.date);
                    setSelectedHour(null);
                    setConfirmInactive(false);
                  }}
                  className={cn(
                    'flex h-[112px] w-[96px] flex-col items-center justify-center gap-1 rounded-xl border border-surface-high font-display',
                    focusRing,
                    active ? 'bg-primary text-surface-low' : 'bg-surface-low',
                  )}
                >
                  <span
                    className={cn(
                      'text-xs font-bold uppercase tracking-[0.06em]',
                      active
                        ? 'text-surface-low'
                        : off
                          ? 'text-surface-high'
                          : 'text-on-surface-variant',
                    )}
                  >
                    {i === 0 ? 'Hoy' : cap(weekday.format(date))}
                  </span>
                  <span
                    className={cn(
                      'text-3xl font-bold',
                      !active && (off ? 'text-surface-high line-through' : 'text-on-surface'),
                    )}
                  >
                    {date.getDate()}
                  </span>
                  <span
                    className={cn(
                      'rounded px-1.5 py-0.5 text-xs font-semibold',
                      off ? 'bg-surface-high text-surface-low' : 'bg-surface-highest text-primary',
                    )}
                  >
                    {off ? '0 cupos' : `${d.free} cupos`}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="admin-hours-title" className="flex flex-col gap-3">
        <SectionTitle id="admin-hours-title">Disponibilidad de horas</SectionTitle>
        {!day.inactive && (!day.workable || day.extra !== null) && (
          <ExtraDayPanel
            key={day.date}
            day={day}
            busy={busy}
            onSave={(hours) =>
              run(
                () => setExtraDay(day.date, hours, barberId),
                hours ? 'Día habilitado para recibir reservas.' : 'Día extra desactivado.',
              )
            }
          />
        )}
        {day.inactive || !day.workable ? (
          <p className="rounded-xl bg-surface-low px-4 py-6 text-center text-sm text-on-surface-variant">
            {day.inactive ? 'Marcaste este día como inactivo.' : 'No trabaja este día.'}
          </p>
        ) : (
          <ul aria-label="Horas" className="grid grid-cols-3 gap-2.5">
            {day.hours.map((h) => {
              const selected = h.startTime === selectedHour;
              const disabledLook = h.past || h.state === 'blocked';
              return (
                <li key={h.startTime} className="relative">
                  {h.current && (
                    <span className="absolute -top-1.5 left-1/2 z-10 -translate-x-1/2 rounded-full bg-primary px-1.5 font-display text-[8px] font-bold uppercase tracking-[0.07em] text-surface-high">
                      Ahora
                    </span>
                  )}
                  <button
                    type="button"
                    aria-pressed={selected}
                    disabled={h.past}
                    onClick={() => setSelectedHour(selected ? null : h.startTime)}
                    className={cn(
                      'flex h-[60px] w-full flex-col items-center justify-center rounded-lg border bg-surface-low font-display transition-colors',
                      focusRing,
                      h.state === 'free' && !h.past
                        ? 'border-primary text-primary'
                        : 'border-surface-high text-on-surface',
                      disabledLook && 'border-transparent text-outline',
                      selected && 'bg-primary text-on-primary',
                    )}
                  >
                    <span
                      className={cn(
                        'text-base font-semibold tracking-[0.04em]',
                        h.state === 'blocked' && 'line-through',
                      )}
                    >
                      {h.startTime}
                    </span>
                    <span className="max-w-full truncate px-1 text-[11px] font-light uppercase tracking-[0.04em]">
                      {h.state === 'booked'
                        ? `Cita: ${h.clientName}`
                        : h.reason
                          ? h.reason
                          : h.past && h.state === 'free'
                            ? 'Pasó'
                            : HOUR_TEXT[h.state]}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <Button
          variant="secondary"
          fullWidth
          disabled={busy || (hour !== null && (!canToggleHour || Boolean(hour.reason)))}
          onClick={() => {
            if (!hour) {
              setRulesOpen(true);
              return;
            }
            run(
              () =>
                hour.state === 'blocked'
                  ? unblockHour(barberId, day.date, hour.startTime, true)
                  : blockHour(barberId, day.date, hour.startTime, true),
              hour.state === 'blocked'
                ? `Las ${hour.startTime} vuelven a estar disponibles.`
                : `Bloqueaste las ${hour.startTime} de este día.`,
            );
          }}
        >
          {hour?.state === 'blocked' && !hour.reason ? (
            <Unlock aria-hidden className="h-4 w-4" />
          ) : (
            <Lock aria-hidden className="h-4 w-4" />
          )}
          {!hour
            ? 'Bloquear hora'
            : hour.state === 'blocked' && !hour.reason
              ? 'Desbloquear hora'
              : 'Bloquear solo este día'}
        </Button>
        {hour && (hour.state === 'booked' || hour.state === 'holding') && (
          <p role="alert" className="-mt-1 text-center text-xs text-error">
            {hour.state === 'booked'
              ? 'Ese horario ya tiene una cita activa; no se puede bloquear.'
              : 'Ese horario está retenido por un cliente en pago; no se puede bloquear.'}
          </p>
        )}
      </section>

      <section aria-labelledby="admin-services-title" className="flex flex-col gap-3">
        <SectionTitle id="admin-services-title">Mis servicios</SectionTitle>
        <ul className="flex flex-col gap-3">
          {services.map((service) => {
            const offering = barber.offerings[service.id] ?? {
              price: service.basePrice,
              durationMinutes: service.baseDuration,
              active: false,
            };
            return (
              <li
                key={service.id}
                className={cn(
                  'flex items-center gap-3 rounded-xl border bg-surface-low p-4',
                  offering.active ? 'border-primary' : 'border-surface-highest',
                )}
              >
                <button
                  type="button"
                  aria-label={`Editar ${service.name}`}
                  onClick={() => setEditing({ service, current: offering })}
                  className={cn(
                    'flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left',
                    focusRing,
                  )}
                >
                  <span className="flex h-20 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-high">
                    {service.imageUrl ? (
                      <img src={service.imageUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <Scissors aria-hidden className="h-5 w-5 text-on-surface-variant" />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-display text-lg font-medium text-on-surface">
                      {service.name}
                    </span>
                    <span className="line-clamp-2 block text-xs text-on-surface-variant">
                      {service.description}
                    </span>
                    <span className="block font-display text-xl font-bold text-primary">
                      {offering.price} Bs
                      <span className="ml-2 text-xs font-normal text-on-surface-variant">
                        {offering.durationMinutes} min
                      </span>
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  aria-pressed={offering.active}
                  aria-label={`${offering.active ? 'Pausar' : 'Ofrecer'} ${service.name}`}
                  disabled={busy}
                  onClick={() =>
                    run(() =>
                      saveOffering({
                        serviceId: service.id,
                        price: offering.price,
                        durationMinutes: offering.durationMinutes,
                        active: !offering.active,
                        barberId,
                      }),
                    )
                  }
                  className={cn(
                    'flex h-[25px] w-[25px] shrink-0 items-center justify-center rounded-full',
                    focusRing,
                    offering.active ? 'bg-primary' : 'bg-surface-high',
                  )}
                >
                  {offering.active && <Check aria-hidden className="h-4 w-4 text-on-primary" />}
                </button>
              </li>
            );
          })}
        </ul>
        <Button variant="secondary" fullWidth onClick={() => setEditing({})}>
          <Scissors aria-hidden className="h-4 w-4" />
          Agregar servicio
        </Button>
      </section>

      {rulesOpen && (
        <BlockRulesSheet
          barber={barber}
          barberId={barberId}
          onOpenChange={setRulesOpen}
          onSaved={(result: BlockRuleSaved) => {
            setRulesOpen(false);
            setNotice({
              text: result.removed
                ? `Eliminaste el bloqueo ${result.reason}.`
                : `Guardaste el bloqueo ${result.reason}.${
                    result.conflicts > 0
                      ? ` Tiene ${result.conflicts} ${result.conflicts === 1 ? 'cita' : 'citas'} en esas horas; se mantienen.`
                      : ''
                  }`,
            });
          }}
        />
      )}

      {editing && (
        <OfferingSheet
          key={editing.current ? (editing.service?.id ?? 'edit') : 'create'}
          service={editing.service}
          current={editing.current}
          barberId={barberId}
          onOpenChange={(open) => !open && setEditing(null)}
          onSaved={(created) => {
            setEditing(null);
            if (created) setReloadToken((n) => n + 1);
            setNotice({
              text: created
                ? 'Servicio creado y activado para el barbero.'
                : 'Servicio actualizado para el barbero.',
            });
          }}
        />
      )}
    </div>
  );
}
