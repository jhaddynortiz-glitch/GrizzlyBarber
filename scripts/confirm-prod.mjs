/** `node scripts/confirm-prod.mjs "<acción>"`: confirma antes de un deploy a producción. */
import { confirmProd } from './lib/confirm-prod.mjs';

await confirmProd(process.argv[2] ?? 'desplegar');
