/** Pide escribir el id del proyecto de producción antes de tocarlo (entornos-dev-prod). */
import readline from 'node:readline/promises';

export const PROD_PROJECT = 'grizzly-barber-prod';

export async function confirmProd(action) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(
    `⚠️  Vas a ${action} en PRODUCCIÓN (${PROD_PROJECT}).\n   Escribe ${PROD_PROJECT} para continuar: `,
  );
  rl.close();
  if (answer.trim() !== PROD_PROJECT) {
    console.error('Cancelado: no se tocó producción.');
    process.exit(1);
  }
}
