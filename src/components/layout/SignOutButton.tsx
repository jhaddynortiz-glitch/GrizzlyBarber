import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui';
import { signOutUser } from '@/services/authService';

/** Cierra la sesión y vuelve al inicio público. */
export function SignOutButton() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setBusy(true);
    setError(null);
    try {
      await signOutUser();
      await navigate('/', { replace: true });
    } catch {
      setError('No se pudo cerrar la sesión. Intenta de nuevo.');
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <Button variant="secondary" onClick={() => void handleClick()} disabled={busy}>
        <LogOut aria-hidden className="h-4 w-4" />
        Cerrar sesión
      </Button>
      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
    </div>
  );
}
