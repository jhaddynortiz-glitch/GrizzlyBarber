// Crea en Trello las tarjetas de docs/backlog.json en la lista "Tareas pendientes".
//
// Uso:
//   node scripts/create_backlog.mjs            # simulación: muestra lo que haría
//   node scripts/create_backlog.mjs --apply    # crea etiquetas y tarjetas
//   node scripts/create_backlog.mjs --apply --prune
//       además mueve a "Descartado" las tarjetas de "Tareas pendientes" que ya no están en el backlog
//
// Es idempotente: no crea una tarjeta si ya existe otra con el mismo nombre en el tablero.
import fs from 'fs';
import path from 'path';

const envPath = path.resolve(process.cwd(), '.env');
const env = {};
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const [k, ...v] = line.split('=');
    if (k && v.length) env[k.trim()] = v.join('=').trim();
  }
}
const key = process.env.TRELLO_API_KEY || env.TRELLO_API_KEY;
const token = process.env.TRELLO_TOKEN || env.TRELLO_TOKEN;
const boardId = process.env.TRELLO_BOARD_ID || env.TRELLO_BOARD_ID;
if (!key || !token || !boardId) {
  console.error('Faltan variables en .env (TRELLO_API_KEY, TRELLO_TOKEN, TRELLO_BOARD_ID).');
  process.exit(1);
}

const APPLY = process.argv.includes('--apply');
const PRUNE = process.argv.includes('--prune');
const TARGET_LIST = 'tareas pendientes';
const BLOCKED_LABEL = { name: 'Bloqueada', color: 'red' };
const LABEL_COLORS = {
  Frontend: 'blue',
  Firestore: 'orange',
  Auth: 'purple',
  'UI/UX': 'pink',
  OpenSpec: 'green',
};

async function req(endpoint, method = 'GET', params = {}) {
  const url = new URL(`https://api.trello.com/1${endpoint}`);
  url.searchParams.set('key', key);
  url.searchParams.set('token', token);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, { method });
  if (!res.ok) throw new Error(`${method} ${endpoint} → ${res.status}: ${await res.text()}`);
  return res.json();
}

function buildDesc(c) {
  const lines = [];
  lines.push(`**Objetivo / User Story**\n${c.story}`);
  lines.push(`**Spec OpenSpec:** \`openspec/specs/${c.spec}/spec.md\``);
  if (c.figma.length) lines.push(`**Figma:**\n${c.figma.map((u) => `- ${u}`).join('\n')}`);
  lines.push(`**Criterios de aceptación**\n${c.acceptance.map((a) => `- ${a}`).join('\n')}`);
  if (c.adapt?.length)
    lines.push(`**Adaptaciones respecto al Figma**\n${c.adapt.map((a) => `- ${a}`).join('\n')}`);
  if (c.deps.length) lines.push(`**Depende de**\n${c.deps.map((d) => `- ${d}`).join('\n')}`);
  lines.push(c.ready ? '**Estado:** ✅ Ready' : `**Estado:** ⛔ Bloqueada: ${c.blocker}`);
  lines.push(`_Épica: ${c.epic} · Fuente: docs/producto.md_`);
  return lines.join('\n\n');
}

const cards = JSON.parse(fs.readFileSync(path.resolve('docs/backlog.json'), 'utf8'));
const lists = await req(`/boards/${boardId}/lists`);
const list = lists.find((l) => l.name.toLowerCase().includes(TARGET_LIST));
if (!list) {
  console.error(
    `No se encontró la lista "${TARGET_LIST}". Listas: ${lists.map((l) => l.name).join(', ')}`,
  );
  process.exit(1);
}
const boardCards = await req(`/boards/${boardId}/cards`);
const existing = new Set(boardCards.map((c) => c.name));
const labels = await req(`/boards/${boardId}/labels`, 'GET', { limit: '1000' });
const labelId = {};
for (const l of labels) if (l.name) labelId[l.name] = l.id;

const needed = new Set(cards.flatMap((c) => c.labels));
if (cards.some((c) => !c.ready)) needed.add(BLOCKED_LABEL.name);
for (const name of needed) {
  if (labelId[name]) continue;
  const color = name === BLOCKED_LABEL.name ? BLOCKED_LABEL.color : LABEL_COLORS[name] || 'sky';
  console.log(`${APPLY ? '＋' : '(simulación) ＋'} etiqueta "${name}"`);
  if (APPLY) labelId[name] = (await req('/labels', 'POST', { name, color, idBoard: boardId })).id;
}

let created = 0;
let skipped = 0;
for (const [i, c] of cards.entries()) {
  if (existing.has(c.name)) {
    skipped++;
    console.log(`= ya existe: ${c.name}`);
    continue;
  }
  const names = [...c.labels, ...(c.ready ? [] : [BLOCKED_LABEL.name])];
  console.log(`${APPLY ? '＋' : '(simulación) ＋'} ${c.name}${c.ready ? '' : '  ⛔'}`);
  if (APPLY) {
    await req('/cards', 'POST', {
      idList: list.id,
      name: c.name,
      desc: buildDesc(c),
      pos: String((i + 1) * 1024),
      idLabels: names
        .map((n) => labelId[n])
        .filter(Boolean)
        .join(','),
    });
  }
  created++;
}
console.log(`\n${APPLY ? 'Creadas' : 'Se crearían'}: ${created} · Ya existían: ${skipped}`);
if (!APPLY) console.log('Ejecuta con --apply para crearlas.');

if (PRUNE) {
  const discard = lists.find((l) => l.name.toLowerCase().includes('descartado'));
  const keep = new Set(cards.map((c) => c.name));
  const stale = boardCards.filter((c) => c.idList === list.id && !keep.has(c.name));
  for (const c of stale) {
    console.log(`${APPLY ? '→' : '(simulación) →'} Descartado: ${c.name}`);
    if (APPLY) {
      await req(`/cards/${c.id}/actions/comments`, 'POST', {
        text: 'Reemplazada por el backlog de desarrollo por pantallas de Figma (docs/backlog.md).',
      });
      await req(`/cards/${c.id}`, 'PUT', { idList: discard.id });
    }
  }
  console.log(`${APPLY ? 'Descartadas' : 'Se descartarían'}: ${stale.length}`);
}
