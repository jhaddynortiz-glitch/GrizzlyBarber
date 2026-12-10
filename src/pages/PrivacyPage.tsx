import { LegalDocumentView } from '@/components/legal/LegalDocumentView';
import { PRIVACY } from '@/content/legal';

/** /privacidad: Política de Privacidad (terminos-y-privacidad). Pública. */
export default function PrivacyPage() {
  return <LegalDocumentView doc={PRIVACY} />;
}
