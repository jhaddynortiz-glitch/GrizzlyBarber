import {
  AlertTriangle,
  Check,
  Loader2,
  Lock,
  Pencil,
  Scissors,
  Star,
  Unlock,
  User,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BlockRulesSheet, type BlockRuleSaved } from '@/components/barber-profile/BlockRulesSheet';
import { EditBarberProfileSheet } from '@/components/barber-profile/EditBarberProfileSheet';
import { ExtraDayPanel } from '@/components/barber-profile/ExtraDayPanel';
import { OfferingSheet } from '@/components/barber-profile/OfferingSheet';
import { SectionError, Skeleton } from '@/components/home/SectionError';
import { AreaSwitchLink } from '@/components/layout/AreaSwitchLink';
import { SignOutButton } from '@/components/layout/SignOutButton';
import { LegalLinks } from '@/components/legal/LegalLinks';
import { Button, Toggle } from '@/components/ui';
import { focusRing } from '@/components/ui/focus';
import { useCatalog } from '@/hooks/useCatalog';
import { useNow } from '@/hooks/useNow';
import { cn } from '@/lib/cn';
import { watchBarberAppointments } from '@/services/agendaService';
import { bookingDays, dateAt, watchTakenSlots } from '@/services/availabilityService';
import {
  blockHour,
  profileDay,
  saveOffering,
  setDayInactive,
  setExtraDay,
  unblockHour,
  watchBarber,
  type ProfileHour,
} from '@/services/barberProfileService';
import { useSession } from '@/store/session';
import type { Appointment, Barber, ServiceItem, Slot } from '@/types';

const weekday = new Intl.DateTimeFormat('es-BO', { weekday: 'long' });
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const pad = (n: number) => String(n).padStart(2, '0');

function SectionTitle({ id, children }: { id: string; children: string }) {
  return (
    <h2 id={id} className="font-display text-2xl font-bold tracking-[-0.01em] text-on-surface">
      {children}
    </h2>
  );
}

const HOUR_TEXT: Record<ProfileHour['state'], string> = {
  booked: 'Cita',
  holding: 'En pago',
  blocked: 'Inactivo',
  free: 'Disponible',
};

/** Perfil del barbero (Figma 41:16709; perfil-barbero-pantalla). */
export default function BarberProfilePage() {
  const uid = useSession((s) => s.user?.uid ?? null);
  const [catalogVersion, setCatalogVersion] = useState(0);
  const catalog = useCatalog(catalogVersion);
  const now = useNow(30_000);
  const days = bookingDays(now);
  const daysKey = days.join(',');
  const barberId =
    catalog.status === 'ready'
      ? (catalog.data.barbers.find((b) => b.userId === uid)?.id ?? null)
      : null;

  const [live, setLive] = useState<{ id: string; barber: Barber | null; error?: boolean } | null>(
    null,
  );
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [selectedHour, setSelectedHour] = useState<string | null>(null);
  const [confirmInactive, setConfirmInactive] = useState(false);
  const [editing, setEditing] = useState<{
    service?: ServiceItem;
    current?: Barber['offerings'][string];
  } | null>(null);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [togglingServiceId, setTogglingServiceId] = useState<string | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    if (!barberId) return;
    return watchBarber(
      barberId,
      (barber) => setLive({ id: barberId, barber }),
      () => setLive({ id: barberId, barber: null, error: true }),
    );
  }, [barberId]);

  useEffect(() => {
    if (!barberId) return;
    const list = daysKey.split(',');
    const offAppts = watchBarberAppointments(barberId, list, setAppointments, () => undefined);
    const offSlots = watchTakenSlots(barberId, list, setSlots, () => undefined);
    return () => {
      offAppts();
      offSlots();
    };
  }, [barberId, daysKey]);

  const barber = live?.id === barberId ? live.barber : null;
  const profileDays = useMemo(
    () =>
      barber ? daysKey.split(',').map((d) => profileDay(barber, d, appointments, slots, now)) : [],
    [barber, daysKey, appointments, slots, now],
  );
  const day = profileDays.find((d) => d.date === selectedDay) ?? profileDays[0] ?? null;
  const hour = day?.hours.find((h) => h.startTime === selectedHour) ?? null;

  if (catalog.status === 'error' || live?.error) {
    return (
      <div className="flex flex-col gap-6">
        <SectionError
          message="No pudimos cargar tu perfil."
          onRetry={catalog.status === 'error' ? catalog.retry : () => window.location.reload()}
        />
        <SignOutButton />
      </div>
    );
  }
  if (catalog.status === 'ready' && !barberId) {
    return (
      <div className="flex flex-col gap-6">
        <p className="rounded-xl bg-surface-low px-4 py-8 text-center text-sm text-on-surface-variant">
          Tu cuenta no está vinculada a un barbero.
        </p>
        <SignOutButton />
      </div>
    );
  }
  if (!barber || !barberId || !day || catalog.status !== 'ready') {
    return (
      <div aria-busy="true" className="flex flex-col gap-4">
        <Skeleton className="h-[112px]" />
        <Skeleton className="h-[160px]" />
        <Skeleton className="h-[260px]" />
      </div>
    );
  }

  const run = (action: () => Promise<void>, ok?: string) => {
    setBusy(true);
    setNotice(null);
    action().then(
      () => {
        setBusy(false);
        if (ok) setNotice({ text: ok });
      },
      (error: unknown) => {
        setBusy(false);
        setNotice({
          text: error instanceof Error ? error.message : 'No pudimos guardar el cambio.',
          error: true,
        });
      },
    );
  };

  const toggleInactive = (on: boolean) => {
    if (on && day.confirmed.length > 0 && !confirmInactive) {
      setConfirmInactive(true);
      return;
    }
    setConfirmInactive(false);
    run(() => setDayInactive(barberId, day.date, on));
  };

  const services = catalog.data.services;
  const canToggleHour = hour && !hour.past && (hour.state === 'free' || hour.state === 'blocked');

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Mi perfil" className="flex items-center gap-4 rounded-xl bg-surface p-4">
        <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface-high shadow-lg">
          {barber.imageUrl ? (
            <img src={barber.imageUrl} alt="" className="h-full w-full object-cover object-top" />
          ) : (
            <User aria-hidden className="h-8 w-8 text-on-surface-variant" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-xl font-bold tracking-[-0.025em] text-on-surface">
            {barber.name}
          </h1>
          <p className="flex items-center gap-1 font-display text-base font-bold text-on-surface">
            <Star aria-hidden className="h-4 w-4 fill-primary text-primary" />
            {barber.ratingCount > 0 ? (
              barber.rating.toFixed(2)
            ) : (
              <span className="text-sm font-normal text-on-surface-variant">Sin valoraciones</span>
            )}
          </p>
          <p className="text-xs text-on-surface-variant">{barber.cutsCount} cortes realizados</p>
        </div>
        <button
          type="button"
          aria-label="Editar perfil"
          onClick={() => setProfileOpen(true)}
          className={cn(
            'inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-surface-high px-3 py-1.5 font-display text-xs font-semibold text-on-surface hover:text-primary',
            focusRing,
          )}
        >
          <Pencil aria-hidden className="h-3.5 w-3.5" />
          Editar
        </button>
      </section>

      {notice && (
        <p
          role={notice.error ? 'alert' : 'status'}
          className={cn(
            'rounded-xl px-4 py-3 text-sm',
            notice.error ? 'bg-error/10 text-error' : 'bg-surface-high text-on-surface',
          )}
        >
          {notice.text}
        </p>
      )}

      <section aria-labelledby="days-title" className="flex flex-col gap-4">
        <SectionTitle id="days-title">Disponibilidad de días</SectionTitle>
        {day.restDay ? (
          <ExtraDayPanel
            key={day.date}
            day={day}
            busy={busy}
            onSave={(hours) =>
              run(
                () => setExtraDay(day.date, hours),
                hours
                  ? `Habilitaste este día de ${pad(hours.start)}:00 a ${pad(hours.end)}:00.`
                  : 'Desactivaste el día extra.',
              )
            }
          />
        ) : (
          <Toggle
            label="Inactivo todo el día"
            description="Los clientes no podrán reservar este día."
            checked={day.inactive}
            disabled={busy}
            onCheckedChange={toggleInactive}
          />
        )}
        {confirmInactive && (
          <div role="alert" className="flex flex-col gap-2 rounded-xl bg-error/10 p-4 text-sm">
            <p className="flex items-center gap-2 font-semibold text-on-surface">
              <AlertTriangle aria-hidden className="h-4 w-4 text-error" />
              Este día tiene{' '}
              {day.confirmed.length === 1
                ? '1 cita confirmada'
                : `${day.confirmed.length} citas confirmadas`}
            </p>
            <ul className="list-inside list-disc text-on-surface-variant">
              {day.confirmed.map((a) => (
                <li key={a.id}>
                  {a.startTime} · {a.clientName || 'Cliente'}
                </li>
              ))}
            </ul>
            <p className="text-on-surface-variant">No se cancelan: debes atenderlas igual.</p>
            <div className="grid grid-cols-2 gap-2">
              <Button disabled={busy} onClick={() => toggleInactive(true)}>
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
                    'flex h-[125px] w-[105px] flex-col items-center justify-center gap-1 rounded-xl border border-surface-high font-display',
                    focusRing,
                    active ? 'bg-primary text-surface-low' : 'bg-surface-low',
                  )}
                >
                  <span
                    className={cn(
                      'text-[13px] font-bold uppercase tracking-[0.06em]',
                      active
                        ? 'text-[#333]'
                        : off
                          ? 'text-surface-high'
                          : 'text-on-surface-variant',
                    )}
                  >
                    {i === 0 ? 'Hoy' : cap(weekday.format(date))}
                  </span>
                  <span
                    className={cn(
                      'text-4xl font-bold',
                      !active && (off ? 'text-surface-high line-through' : 'text-on-surface'),
                    )}
                  >
                    {date.getDate()}
                  </span>
                  <span
                    className={cn(
                      'rounded px-1.5 py-0.5 text-[13px] font-semibold',
                      off
                        ? 'bg-surface-high text-surface-low'
                        : active
                          ? 'bg-[#333] text-primary'
                          : 'bg-[#333] text-primary',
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

      <section aria-labelledby="hours-title" className="flex flex-col gap-4">
        <SectionTitle id="hours-title">Disponibilidad de horas</SectionTitle>
        {day.inactive || !day.workable ? (
          <p className="rounded-xl bg-surface-low px-4 py-6 text-center text-sm text-on-surface-variant">
            {day.inactive ? 'Marcaste este día como inactivo.' : 'No trabajas este día.'}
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
                      disabledLook && 'border-transparent text-[#373737]',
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
          aria-describedby={hour?.reason ? 'rule-hint' : undefined}
          onClick={() => {
            if (!hour) {
              setRulesOpen(true);
              return;
            }
            run(
              () =>
                hour.state === 'blocked'
                  ? unblockHour(barberId, day.date, hour.startTime)
                  : blockHour(barberId, day.date, hour.startTime),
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
        {hour?.reason && (
          <p id="rule-hint" className="-mt-2 text-center text-xs text-on-surface-variant">
            Bloqueada por {hour.reason}. Se edita en Bloquear hora (toca de nuevo la hora para
            soltarla).
          </p>
        )}
        {hour && (hour.state === 'booked' || hour.state === 'holding') && (
          <p role="alert" className="-mt-2 text-center text-xs text-error">
            {hour.state === 'booked'
              ? 'Ese horario ya tiene una cita activa; no se puede bloquear.'
              : 'Ese horario está retenido por un cliente en pago; no se puede bloquear.'}
          </p>
        )}
      </section>

      <section aria-labelledby="services-title" className="flex flex-col gap-4">
        <SectionTitle id="services-title">Mis servicios</SectionTitle>
        <ul className="flex flex-col gap-4">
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
                  'flex items-center gap-4 rounded-xl border bg-surface-low p-5',
                  offering.active ? 'border-primary' : 'border-surface-highest',
                )}
              >
                <button
                  type="button"
                  aria-label={`Editar ${service.name}`}
                  onClick={() => setEditing({ service, current: offering })}
                  className={cn(
                    'flex min-w-0 flex-1 items-center gap-4 rounded-lg text-left',
                    focusRing,
                  )}
                >
                  <span className="flex h-24 w-[66px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-high">
                    {service.imageUrl ? (
                      <img src={service.imageUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <Scissors aria-hidden className="h-6 w-6 text-on-surface-variant" />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-display text-xl font-medium text-on-surface">
                      {service.name}
                    </span>
                    <span className="line-clamp-2 block font-display text-xs text-on-surface-variant">
                      {service.description}
                    </span>
                    <span className="block font-display text-2xl font-bold text-primary">
                      {offering.price} Bs
                      <span className="ml-2 text-xs font-normal text-on-surface-variant">
                        {offering.durationMinutes} min
                      </span>
                    </span>
                  </span>
                </button>
                {(() => {
                  const isToggling = togglingServiceId === service.id;
                  return (
                    <button
                      type="button"
                      aria-pressed={offering.active}
                      aria-busy={isToggling}
                      aria-label={`${offering.active ? 'Pausar' : 'Ofrecer'} ${service.name}`}
                      disabled={busy || isToggling}
                      onClick={() => {
                        setTogglingServiceId(service.id);
                        run(() =>
                          saveOffering({
                            serviceId: service.id,
                            price: offering.price,
                            durationMinutes: offering.durationMinutes,
                            active: !offering.active,
                          }).finally(() => setTogglingServiceId(null)),
                        );
                      }}
                      className={cn(
                        'flex h-[25px] w-[25px] shrink-0 items-center justify-center rounded-full',
                        focusRing,
                        offering.active ? 'bg-primary' : 'bg-surface-high',
                      )}
                    >
                      {isToggling ? (
                        <Loader2
                          aria-hidden
                          className={cn(
                            'h-3.5 w-3.5 animate-spin',
                            offering.active ? 'text-on-primary' : 'text-on-surface',
                          )}
                        />
                      ) : (
                        offering.active && <Check aria-hidden className="h-4 w-4 text-on-primary" />
                      )}
                    </button>
                  );
                })()}
              </li>
            );
          })}
        </ul>
        <Button variant="secondary" fullWidth onClick={() => setEditing({})}>
          <Scissors aria-hidden className="h-4 w-4" />
          Agregar servicio
        </Button>
      </section>

      <AreaSwitchLink to="admin" />
      <SignOutButton />
      <LegalLinks />

      {rulesOpen && (
        <BlockRulesSheet
          barber={barber}
          onOpenChange={setRulesOpen}
          onSaved={(result: BlockRuleSaved) => {
            setRulesOpen(false);
            setNotice({
              text: result.removed
                ? `Eliminaste el bloqueo ${result.reason}.`
                : `Guardaste el bloqueo ${result.reason}.${
                    result.conflicts > 0
                      ? ` Tienes ${result.conflicts} ${result.conflicts === 1 ? 'cita' : 'citas'} en esas horas; se mantienen.`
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
          onOpenChange={(open) => !open && setEditing(null)}
          onSaved={(created) => {
            setEditing(null);
            if (created) setCatalogVersion((v) => v + 1);
            setNotice({
              text: created
                ? 'Servicio creado y activado en tu perfil.'
                : 'Servicio guardado. Las citas ya reservadas conservan su precio.',
            });
          }}
        />
      )}
      {profileOpen && (
        <EditBarberProfileSheet
          barber={barber}
          onOpenChange={setProfileOpen}
          onSaved={() => {
            setProfileOpen(false);
            setCatalogVersion((v) => v + 1);
            setNotice({ text: 'Perfil actualizado.' });
          }}
        />
      )}
    </div>
  );
}
