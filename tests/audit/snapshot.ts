/**
 * Допоміжний скрипт аудиту: «знімок» вигляду PDF для порівняння до/після виправлень.
 * Для кожної комбінації шаблон × мова × фікстура (+ щільності й акценти) записує кількість сторінок,
 * текст із координатами (0,01 pt) і SHA-256 пікселів кожної сторінки (рендер pdf.js, масштаб 1).
 *   npx tsx tests/audit/snapshot.ts before     → tmp/audit-out/snap-before.json
 *   npx tsx tests/audit/snapshot.ts after      → tmp/audit-out/snap-after.json
 *   npx tsx tests/audit/snapshot.ts compare before after   → список змінених комбінацій
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { TEMPLATES } from '../../src/domain/templates.ts';
import { DOC_LANGS } from '../../src/domain/lang.ts';
import { ACCENT_IDS, DENSITY_IDS } from '../../src/domain/constants.ts';
import type { Cv } from '../../src/domain/types.ts';
import { fixture, type FixtureId } from './fixtures.ts';
import { analyze, pdfBytes, photoPng, quadrantPhoto, renderPage, sha256 } from './lib.ts';

const OUT = new URL('../../tmp/audit-out/', import.meta.url);
type Snap = Record<string, { pages: number; text: string; pixels: string[] }>;

function cases(): [string, () => Cv][] {
  const out: [string, () => Cv][] = [];
  const fxs: FixtureId[] = ['minimal', 'medium', 'large', 'special', 'long', 'emoji'];
  for (const tpl of TEMPLATES) {
    for (const lang of DOC_LANGS) for (const fx of fxs) out.push([`${tpl}|${lang}|${fx}`, () => fixture(fx, lang, tpl)]);
    for (const d of DENSITY_IDS) out.push([`${tpl}|pl|medium|density-${d}`, () => Object.assign(fixture('medium', 'pl', tpl), { density: d })]);
    for (const a of ACCENT_IDS) out.push([`${tpl}|pl|medium|accent-${a}`, () => Object.assign(fixture('medium', 'pl', tpl), { accent: a })]);
  }
  return out;
}

async function take(label: string): Promise<void> {
  const photo = await photoPng(quadrantPhoto(800, 600), 800, 600, { x: 50, y: 30, zoom: 1 });
  const snap: Snap = {};
  const all = cases();
  for (const [key, make] of all) {
    const bytes = await pdfBytes(make(), photo);
    const info = await analyze(bytes);
    const text = info.items.map((i) => `${i.page}:${i.left.toFixed(2)},${i.top.toFixed(2)}:${i.str}`).join('\n');
    const pixels: string[] = [];
    for (let p = 1; p <= info.pages; p++) pixels.push(sha256(new Uint8Array((await renderPage(bytes, p, 1)).data.buffer)));
    snap[key] = { pages: info.pages, text: sha256(new TextEncoder().encode(text)), pixels };
  }
  mkdirSync(OUT, { recursive: true });
  writeFileSync(new URL(`snap-${label}.json`, OUT), JSON.stringify(snap));
  console.log(`знімок «${label}»: ${all.length} PDF`);
}

function compare(a: string, b: string): void {
  const A = JSON.parse(readFileSync(new URL(`snap-${a}.json`, OUT), 'utf8')) as Snap;
  const B = JSON.parse(readFileSync(new URL(`snap-${b}.json`, OUT), 'utf8')) as Snap;
  const changed: string[] = [];
  for (const k of Object.keys(A)) {
    const x = A[k]!;
    const y = B[k];
    if (!y) changed.push(`${k}: немає в «${b}»`);
    else if (x.pages !== y.pages || x.text !== y.text || x.pixels.join() !== y.pixels.join())
      changed.push(`${k}: сторінок ${x.pages}→${y.pages}, текст ${x.text === y.text ? 'той самий' : 'змінився'}, пікселі ${x.pixels.map((p, i) => (p === y.pixels[i] ? '=' : '≠')).join('')}`);
  }
  console.log(`порівняно ${Object.keys(A).length} PDF, змінилось ${changed.length}`);
  for (const c of changed) console.log('  ' + c);
}

const [cmd, a, b] = process.argv.slice(2);
if (cmd === 'compare') compare(a!, b!);
else await take(cmd ?? 'snap');
