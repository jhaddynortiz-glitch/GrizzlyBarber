import { BellRing, Mail, Pencil, Phone, Scissors } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { LoyaltyCard } from '@/components/home/LoyaltyCard';
import { SectionError, Skeleton } from '@/components/home/SectionError';
import { AreaSwitchLink } from '@/components/layout/AreaSwitchLink';
import { SignOutButton } from '@/components/layout/SignOutButton';
import { LegalLinks } from '@/components/legal/LegalLinks';
import { CompleteProfileCard } from '@/components/profile/CompleteProfileCard';
import { EditContactSheet } from '@/components/profile/EditContactSheet';
import { EditHaircutSheet } from '@/components/profile/EditHaircutSheet';
import { HaircutProfileView } from '@/components/profile/HaircutProfileView';
import { Button, Toggle } from '@/components/ui';
import { useSection, type Section } from '@/hooks/useSection';
import {
  ensureMemberCode,
  getProfile,
  setReminder,
  watchAvailableRewards,
} from '@/services/userProfileService';
import { useProfileStatus } from '@/store/profileStatus';
import { useSession } from '@/store/session';
import type { UserProfile } from '@/types';
import { formatPhone } from '@/lib/phone';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('') || '?';

function SectionTitle({ children }: { children: string }) {
  return (
    <h2 className="font-display text-xs font-bold uppercase tracking-[0.08em] text-primary">
      {children}
    </h2>
  );
}

/** Perfil del cliente (Figma 269:10077; perfil-cliente-pantalla). */
export default function ProfilePage() {
  const uid = useSession((s) => s.user?.uid ?? null);
  const updateUser = useSession((s) => s.updateUser);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const profile = useSection<UserProfile | null>(uid && `profile:${uid}:${version}`, () =>
    getProfile(uid ?? ''),
  );
  const [memberCode, setMemberCode] = useState<string | null>(null);
  const [rewards, setRewards] = useState(0);
  const [editing, setEditing] = useState<'contact' | 'haircut' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const data = profile?.status === 'ready' ? profile.data : null;
  const needsCode = Boolean(data && !data.memberCode);

  useEffect(() => {
    if (!needsCode) return;
    let active = true;
    ensureMemberCode().then(
      (code) => active && setMemberCode(code),
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [needsCode]);

  useEffect(() => {
    if (!uid) return;
    return watchAvailableRewards(uid, setRewards, () => setRewards(0));
  }, [uid]);

  if (!profile || profile.status === 'loading') {
    return (
      <div aria-busy="true" className="flex flex-col gap-4">
        <Skeleton className="h-[120px]" />
        <Skeleton className="h-[140px]" />
        <Skeleton className="h-[220px]" />
      </div>
    );
  }
  if (profile.status === 'ready' && !data && uid) {
    return (
      <div className="flex flex-col gap-6">
        <CompleteProfileCard
          onCreated={(name) => {
            updateUser({ displayName: name });
            useProfileStatus.getState().markComplete(uid);
            reload();
          }}
        />
        <SignOutButton />
      </div>
    );
  }
  if (profile.status === 'error' || !data || !uid) {
    return (
      <div className="flex flex-col gap-6">
        <SectionError
          message="No pudimos cargar tu perfil."
          onRetry={profile.status === 'error' ? profile.retry : reload}
        />
        <SignOutButton />
      </div>
    );
  }

  const code = data.memberCode ?? memberCode;
  const stamps: Section<number> = { status: 'ready', data: data.loyalty?.stamps ?? 0 };
  const reminder = data.reminders?.push2h === true;

  const toggleReminder = (on: boolean) => {
    setNotice(null);
    setReminder(uid, on).then(
      async () => {
        if (on && typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
          const permission = await Notification.requestPermission();
          if (permission !== 'granted') {
            setNotice('Activa las notificaciones del navegador para recibir los recordatorios.');
          }
        }
        reload();
      },
      () => setNotice('No pudimos guardar tu preferencia.'),
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-center gap-4">
        <span
          aria-hidden
          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary font-display text-xl font-bold text-on-primary"
        >
          {initials(data.displayName)}
        </span>
        <div className="min-w-0">
          <h1 className="truncate font-display text-2xl font-semibold text-on-surface">
            {data.displayName}
          </h1>
          <p className="font-display text-sm font-bold tracking-[0.06em] text-primary">
            {code ?? 'Generando código…'}
          </p>
          {data.createdAt && (
            <p className="text-xs text-on-surface-variant">
              Miembro desde {data.createdAt.getFullYear()}
            </p>
          )}
        </div>
      </header>

      {notice && (
        <p role="status" className="rounded-xl bg-surface-high px-4 py-3 text-sm text-on-surface">
          {notice}
        </p>
      )}

      <LoyaltyCard section={stamps} rewards={rewards} />

      <section aria-labelledby="contact-title" className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2
            id="contact-title"
            className="font-display text-xs font-bold uppercase tracking-[0.08em] text-primary"
          >
            Mis datos
          </h2>
          <Button variant="tonal" onClick={() => setEditing('contact')}>
            <Pencil aria-hidden className="h-4 w-4" />
            Editar
          </Button>
        </div>
        <dl className="flex flex-col gap-2 rounded-xl bg-surface p-4 text-sm">
          <div className="flex items-center gap-3">
            <Mail aria-hidden className="h-4 w-4 text-primary" />
            <dt className="sr-only">Correo</dt>
            <dd className="text-on-surface">{data.email}</dd>
          </div>
          <div className="flex items-center gap-3">
            <Phone aria-hidden className="h-4 w-4 text-primary" />
            <dt className="sr-only">Celular</dt>
            <dd className="text-on-surface">{formatPhone(data.phone)}</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="haircut-title" className="flex flex-col gap-3">
        <h2
          id="haircut-title"
          className="font-display text-xs font-bold uppercase tracking-[0.08em] text-primary"
        >
          Ficha técnica de corte
        </h2>
        <HaircutProfileView profile={data.haircutProfile ?? {}} />
        <Button variant="secondary" fullWidth onClick={() => setEditing('haircut')}>
          <Scissors aria-hidden className="h-4 w-4" />
          Actualizar mi fórmula de corte
        </Button>
      </section>

      <section className="flex flex-col gap-3">
        <SectionTitle>Recordatorios</SectionTitle>
        <Toggle
          icon={<BellRing />}
          label="Recordarme 2 h antes de mi cita"
          description="Te avisaremos cuando las notificaciones estén disponibles."
          checked={reminder}
          onCheckedChange={toggleReminder}
        />
      </section>

      <AreaSwitchLink to="admin" />
      <SignOutButton />
      <LegalLinks />

      {editing === 'contact' && (
        <EditContactSheet
          uid={uid}
          name={data.displayName}
          phone={data.phone}
          onOpenChange={(open) => !open && setEditing(null)}
          onSaved={(name) => {
            updateUser({ displayName: name });
            setEditing(null);
            setNotice('Tus datos se guardaron.');
            reload();
          }}
        />
      )}
      {editing === 'haircut' && (
        <EditHaircutSheet
          uid={uid}
          profile={data.haircutProfile ?? {}}
          onOpenChange={(open) => !open && setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setNotice('Tu fórmula de corte se guardó.');
            reload();
          }}
        />
      )}
    </div>
  );
}
