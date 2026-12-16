/**
 * Catálogo de componentes base para revisión visual contra Figma.
 * Solo en desarrollo: http://localhost:5173/dev/componentes (ver app/router.tsx).
 */
import { Bell, Calendar, Download, Lock, Mail, Scissors, Timer, User } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import {
  Badge,
  BottomSheet,
  Button,
  Checkbox,
  Chip,
  FilterPills,
  PasswordField,
  SegmentedTabs,
  StepProgress,
  Tag,
  TextField,
  Toggle,
} from './index';
import { PhoneField } from './PhoneField';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-xl bg-surface-low p-4">
      <h2 className="text-xs font-bold uppercase tracking-[0.08em] text-primary">{title}</h2>
      {children}
    </section>
  );
}

const MOTIVOS = ['Llegaré tarde al turno', 'Imprevisto personal', 'Imprevisto laboral'];

export default function ComponentCatalog() {
  const [filter, setFilter] = useState('pendientes');
  const [motivo, setMotivo] = useState('Imprevisto personal');
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 bg-background px-5 py-8">
      <header>
        <h1 className="text-3xl font-bold text-on-surface">Componentes base</h1>
        <p className="text-sm text-on-surface-variant">Grizzly Barber · revisión contra Figma</p>
      </header>

      <Section title="Button">
        <Button fullWidth>Continuar</Button>
        <Button variant="gradient" size="lg" fullWidth>
          CREAR MI CUENTA
        </Button>
        <Button variant="secondary" fullWidth>
          Cancelar Cita
        </Button>
        <Button variant="tonal" size="lg" fullWidth>
          <Download aria-hidden className="h-4 w-4" />
          Descargar Código QR
        </Button>
        <div className="flex gap-2">
          <Button loading>Ingresando</Button>
          <Button disabled>Deshabilitado</Button>
        </div>
      </Section>

      <Section title="Campos">
        <TextField
          label="Nombre completo"
          required
          icon={<User />}
          placeholder="Ej. Carlos Montenegro"
        />
        <PhoneField label="Número de celular" required placeholder="(7) 123-4567" />
        <TextField
          label="Correo electrónico"
          optional
          icon={<Mail />}
          placeholder="carlos@ejemplo.com"
        />
        <PasswordField
          label="Contraseña"
          required
          icon={<Lock />}
          defaultValue="grizzly2024"
          hint="Mínimo 8 caracteres"
        />
        <TextField label="Con error" error="Ingresa un correo válido" defaultValue="carlos@" />
        <PasswordField
          label="Contraseña (estilo de Iniciar sesión)"
          labelStyle="normal"
          icon={<Lock />}
          labelAside={
            <span className="font-display text-xs font-semibold text-primary">
              ¿Olvidaste tu clave?
            </span>
          }
        />
        <Checkbox label="Recordarme en este equipo" defaultChecked />
      </Section>

      <Section title="Toggle">
        <Toggle
          icon={<Bell />}
          label="Notificación Push"
          description="2 horas antes del turno"
          defaultChecked
        />
        <Toggle
          icon={<Timer />}
          label="Hueco Anticipado"
          description="Avisar si se libera un turno"
        />
      </Section>

      <Section title="SegmentedTabs">
        <SegmentedTabs
          label="Mis citas"
          options={[
            { value: 'proximas', label: 'Próximas', icon: <Scissors /> },
            { value: 'completadas', label: 'Completadas' },
            { value: 'canceladas', label: 'Canceladas' },
          ]}
        />
      </Section>

      <Section title="FilterPills">
        <FilterPills
          label="Filtrar citas"
          value={filter}
          onValueChange={setFilter}
          options={[
            { value: 'todos', label: 'Todos', count: 8 },
            { value: 'pendientes', label: 'Pendientes', count: 3 },
            { value: 'finalizado', label: 'Finalizado', count: 2 },
            { value: 'cancelados', label: 'Cancelados', count: 1 },
          ]}
        />
      </Section>

      <Section title="Badge · Tag · Chip">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="pending">Pendiente</Badge>
          <Badge variant="completed">Completada</Badge>
          <Badge variant="cancelled">Cancelada</Badge>
          <Badge variant="featured">Recomendado</Badge>
        </div>
        <div className="flex flex-wrap gap-2">
          <Tag>Taper Fade</Tag>
          <Tag>Diseño Líneas</Tag>
          <Tag>Degradado</Tag>
        </div>
        <div className="flex flex-wrap gap-2">
          {MOTIVOS.map((m) => (
            <Chip key={m} selected={motivo === m} onSelectedChange={() => setMotivo(m)}>
              {m}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title="StepProgress">
        <StepProgress current={1} />
        <StepProgress current={3} />
      </Section>

      <Section title="BottomSheet">
        <Button variant="secondary" fullWidth onClick={() => setSheetOpen(true)}>
          <Calendar aria-hidden className="h-4 w-4" />
          Abrir panel
        </Button>
        <BottomSheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          title="¿Quieres cancelar?"
          description="Al cancelar con más de 2 horas de anticipación, tu adelanto será devuelto; de lo contrario lo perderás."
        >
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-2">
              {MOTIVOS.map((m) => (
                <Chip key={m} selected={motivo === m} onSelectedChange={() => setMotivo(m)}>
                  {m}
                </Chip>
              ))}
            </div>
            <Button fullWidth onClick={() => setSheetOpen(false)}>
              Confirmar cancelación
            </Button>
          </div>
        </BottomSheet>
      </Section>
    </main>
  );
}
