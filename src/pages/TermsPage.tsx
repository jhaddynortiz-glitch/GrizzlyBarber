import { LegalDocumentView } from '@/components/legal/LegalDocumentView';
import { TERMS } from '@/content/legal';

/** /terminos: Términos y Condiciones (terminos-y-privacidad). Pública. */
export default function TermsPage() {
  return <LegalDocumentView doc={TERMS} />;
}
