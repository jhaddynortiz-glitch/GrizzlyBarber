import { useNavigate, useSearchParams } from 'react-router-dom';
import { CompleteProfileCard } from '@/components/profile/CompleteProfileCard';
import { SignOutButton } from '@/components/layout/SignOutButton';
import { useProfileStatus } from '@/store/profileStatus';
import { useSession } from '@/store/session';
import { postLoginTarget } from '@/app/redirect';

/** Completar perfil obligatorio para clientes sin `users/{uid}` (perfil-cliente-pantalla). */
export default function CompleteProfilePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const uid = useSession((s) => s.user?.uid ?? null);
  const isAdmin = useSession((s) => s.isAdmin);
  const updateUser = useSession((s) => s.updateUser);
  const markComplete = useProfileStatus((s) => s.markComplete);

  return (
    <div className="flex flex-col gap-6">
      <CompleteProfileCard
        onCreated={(name) => {
          updateUser({ displayName: name });
          if (uid) markComplete(uid);
          void navigate(postLoginTarget('client', params.get('redirect'), isAdmin), {
            replace: true,
          });
        }}
      />
      <SignOutButton />
    </div>
  );
}
