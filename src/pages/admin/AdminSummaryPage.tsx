import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BarberPerformance } from '@/components/admin/summary/BarberPerformance';
import { ClientRetention } from '@/components/admin/summary/ClientRetention';
import { OccupancyGrid } from '@/components/admin/summary/OccupancyGrid';
import { WeekdaySlots } from '@/components/admin/summary/WeekdaySlots';
import { CancellationReasons } from '@/components/admin/summary/CancellationReasons';
import { ConversionCard } from '@/components/admin/summary/ConversionCard';
import { FunnelChart } from '@/components/admin/summary/FunnelChart';
import { QrPaymentResult } from '@/components/admin/summary/QrPaymentResult';
import { ServiceViews } from '@/components/admin/summary/ServiceViews';
import { GrossIncomeCard } from '@/components/admin/summary/GrossIncomeCard';
import { SummaryStats } from '@/components/admin/summary/SummaryStats';
import { WeeklyIncomeChart } from '@/components/admin/summary/WeeklyIncomeChart';
import { CashCalendar } from '@/components/cash/CashCalendar';
import { SectionError, Skeleton } from '@/components/home/SectionError';
import { SegmentedTabs } from '@/components/ui';
import { useNow } from '@/hooks/useNow';
import { changeLabel, getAdminSummary, type AdminSummary } from '@/services/adminSummaryService';
import { getAdminConversion, type AdminConversion } from '@/services/adminConversionService';
import { getAdminDemand, type AdminDemand } from '@/services/adminDemandService';
import { localDateKey } from '@/services/appointmentService';
import { dateAt } from '@/services/availabilityService';
import { monthOf, periodRange, type CashMode } from '@/services/cashService';
import { PendingActionsCard } from '@/components/admin/summary/PendingActionsCard';

const TABS = [
  { value: 'caja', label: 'Caja' },
  { value: 'conversion', label: 'Conversión' },
  { value: 'demanda', label: 'Demanda' },
];

const MODES = [
  { value: 'day', label: 'Hoy' },
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mes' },
];

const monthName = new Intl.DateTimeFormat('es-BO', { month: 'long' });
const dayName = new Intl.DateTimeFormat('es-BO', { day: 'numeric', month: 'short' });

/** "Diciembre", "Semana del 14 dic" o "16 dic". */
function periodTitle(mode: CashMode, from: string): string {
  const d = dateAt(from);
  if (mode === 'month') {
    const name = monthName.format(d);
    return name.charAt(0).toUpperCase() + name.slice(1);
  }
  const day = dayName.format(d).replace('.', '');
  return mode === 'week' ? `Semana del ${day}` : day;
}

type LoadState =
  | { key: string; status: 'ready'; summary: AdminSummary }
  | { key: string; status: 'error'; message: string };

type ConversionState =
  | { key: string; status: 'ready'; data: AdminConversion }
  | { key: string; status: 'error'; message: string };

const PERIOD_TEXT: Record<CashMode, string> = {
  day: 'este día',
  week: 'esta semana',
  month: 'este mes',
};

/** Contenido de la pestaña Conversión (resumen-conversion D6). */
function ConversionTab({
  state,
  mode,
  onRetry,
}: {
  state: ConversionState | null;
  mode: CashMode;
  onRetry: () => void;
}) {
  if (state?.status === 'error') return <SectionError message={state.message} onRetry={onRetry} />;
  if (!state) {
    return (
      <div aria-busy="true" aria-label="Cargando conversión" className="flex flex-col gap-3">
        <Skeleton className="h-[120px]" />
        <Skeleton className="h-[420px]" />
        <Skeleton className="h-[140px]" />
      </div>
    );
  }
  const { data } = state;
  return (
    <div className="flex flex-col gap-4">
      <ConversionCard data={data} periodText={PERIOD_TEXT[mode]} />
      <FunnelChart data={data} />
      <QrPaymentResult data={data} />
      <ServiceViews data={data} />
      <CancellationReasons data={data} />
    </div>
  );
}

type DemandState =
  | { key: string; status: 'ready'; data: AdminDemand }
  | { key: string; status: 'error'; message: string };

const NEW_LABEL: Record<CashMode, string> = {
  day: 'Nuevos este día',
  week: 'Nuevos esta semana',
  month: 'Nuevos este mes',
};

/** Contenido de la pestaña Demanda (resumen-demanda D5). */
function DemandTab({
  state,
  mode,
  onRetry,
}: {
  state: DemandState | null;
  mode: CashMode;
  onRetry: () => void;
}) {
  if (state?.status === 'error') return <SectionError message={state.message} onRetry={onRetry} />;
  if (!state) {
    return (
      <div aria-busy="true" aria-label="Cargando demanda" className="flex flex-col gap-3">
        <Skeleton className="h-[420px]" />
        <Skeleton className="h-[220px]" />
        <Skeleton className="h-[180px]" />
      </div>
    );
  }
  const { data } = state;
  return (
    <div className="flex flex-col gap-4">
      {data.occupancy.available === 0 ? (
        <p className="rounded-xl bg-surface-low px-4 py-6 text-center text-sm text-on-surface-variant">
          {data.period
            ? 'No hubo turnos disponibles en este periodo.'
            : 'Este periodo todavía no empezó.'}
        </p>
      ) : (
        <>
          <OccupancyGrid data={data} />
          <WeekdaySlots data={data} />
        </>
      )}
      <ClientRetention data={data} newLabel={NEW_LABEL[mode]} />
    </div>
  );
}

/** Contenido de la pestaña Caja (resumen-caja D3). */
function CashTab({
  state,
  mode,
  onRetry,
}: {
  state: LoadState | null;
  mode: CashMode;
  onRetry: () => void;
}) {
  if (state?.status === 'error') return <SectionError message={state.message} onRetry={onRetry} />;
  if (!state) {
    return (
      <div aria-busy="true" aria-label="Cargando resumen" className="flex flex-col gap-3">
        <Skeleton className="h-[170px]" />
        <Skeleton className="h-[92px]" />
        <Skeleton className="h-[220px]" />
      </div>
    );
  }
  const { summary } = state;
  return (
    <div className="flex flex-col gap-4">
      <PendingActionsCard />
      <GrossIncomeCard
        summary={summary}
        title={`Entrada en bruto · ${periodTitle(mode, summary.period.from)}`}
        changeText={changeLabel(mode, summary.previous)}
      />
      {summary.cuts === 0 && (
        <p className="rounded-xl bg-surface-low px-4 py-6 text-center text-sm text-on-surface-variant">
          Sin cortes cobrados en este periodo.
        </p>
      )}
      <SummaryStats summary={summary} />
      <WeeklyIncomeChart summary={summary} />
      <BarberPerformance summary={summary} />
    </div>
  );
}

/**
 * Resumen del panel (Figma 12-5575): periodo y calendario comunes, y pestañas
 * Caja · Conversión · Demanda por `?tab=`. Los totales se calculan en el servidor (AD3).
 */
export default function AdminSummaryPage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.value === params.get('tab')) ? params.get('tab')! : 'caja';
  const today = localDateKey(useNow(60_000));
  const [mode, setMode] = useState<CashMode>('month');
  const [anchor, setAnchor] = useState(today);
  const [month, setMonth] = useState(monthOf(today));
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<LoadState | null>(null);
  // Puntos del calendario de la última respuesta, para que no parpadeen mientras carga.
  const [dots, setDots] = useState<ReadonlySet<string>>(new Set());
  const [conversion, setConversion] = useState<ConversionState | null>(null);
  const [demand, setDemand] = useState<DemandState | null>(null);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const key = `${mode}|${anchor}|${month}|${attempt}`;
  useEffect(() => {
    let live = true;
    getAdminSummary({ mode, anchor, month }).then(
      (summary) => {
        if (!live) return;
        setState({ key, status: 'ready', summary });
        setDots(new Set(summary.activeDates));
      },
      (error: Error) => {
        console.error('Resumen: no se pudo cargar', error);
        if (live) setState({ key, status: 'error', message: error.message });
      },
    );
    return () => {
      live = false;
    };
    // `key` resume periodo, mes e intento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Conversión y Demanda solo se piden con su pestaña abierta (misma clave de periodo).
  const conversionKey = `${mode}|${anchor}|${attempt}`;
  useEffect(() => {
    if (tab !== 'conversion') return;
    let live = true;
    getAdminConversion({ mode, anchor, month }).then(
      (data) => live && setConversion({ key: conversionKey, status: 'ready', data }),
      (error: Error) => {
        console.error('Conversión: no se pudo cargar', error);
        if (live) setConversion({ key: conversionKey, status: 'error', message: error.message });
      },
    );
    return () => {
      live = false;
    };
    // `conversionKey` resume periodo e intento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversionKey, tab]);

  useEffect(() => {
    if (tab !== 'demanda') return;
    let live = true;
    getAdminDemand({ mode, anchor, month }).then(
      (data) => live && setDemand({ key: conversionKey, status: 'ready', data }),
      (error: Error) => {
        console.error('Demanda: no se pudo cargar', error);
        if (live) setDemand({ key: conversionKey, status: 'error', message: error.message });
      },
    );
    return () => {
      live = false;
    };
    // `conversionKey` resume periodo e intento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversionKey, tab]);

  const changeMonth = (next: string) => {
    setMonth(next);
    setAnchor(next === monthOf(today) ? today : `${next}-01`);
  };

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl font-bold uppercase text-on-surface">Resumen</h1>
      <SegmentedTabs
        label="Periodo"
        options={MODES}
        value={mode}
        onValueChange={(value) => setMode(value as CashMode)}
      />
      <CashCalendar
        month={month}
        today={today}
        period={periodRange(mode, anchor)}
        active={dots}
        onMonthChange={changeMonth}
        onPick={setAnchor}
      />
      <SegmentedTabs
        label="Secciones del resumen"
        options={TABS}
        value={tab}
        onValueChange={(value) => setParams(value === 'caja' ? {} : { tab: value })}
      >
        <SegmentedTabs.Panel value="caja" className="pt-4">
          <CashTab state={state?.key === key ? state : null} mode={mode} onRetry={retry} />
        </SegmentedTabs.Panel>
        <SegmentedTabs.Panel value="conversion" className="pt-4">
          <ConversionTab
            state={conversion?.key === conversionKey ? conversion : null}
            mode={mode}
            onRetry={retry}
          />
        </SegmentedTabs.Panel>
        <SegmentedTabs.Panel value="demanda" className="pt-4">
          <DemandTab
            state={demand?.key === conversionKey ? demand : null}
            mode={mode}
            onRetry={retry}
          />
        </SegmentedTabs.Panel>
      </SegmentedTabs>
    </div>
  );
}
