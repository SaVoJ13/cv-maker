/**
 * Допоміжний скрипт аудиту PDF-01: PNG «до/після» для переповненої бічної колонки і для звичайного CV.
 * «До» — buildPdfDocument без плану (як у 1.0.4), «після» — planPdfDocument (1.0.5).
 * Запуск: npx tsx tests/audit/pdf01-compare.ts → tmp/audit-out/pdf01/*.png
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fixture } from './fixtures.ts';
import { pdfBytes, analyze, flat, renderPage, napi, photoPng, quadrantPhoto } from './lib.ts';
import { buildPdfDocument } from '../../src/domain/pdf.ts';
import type { Cv } from '../../src/domain/types.ts';

const require = createRequire(import.meta.url);
const pdfMake = require('pdfmake/build/pdfmake.js');
const fonts = require('pdfmake/build/vfs_fonts.js');
pdfMake.vfs = fonts.pdfMake ? fonts.pdfMake.vfs : fonts;
const dir = 'tmp/audit-out/pdf01';
mkdirSync(dir, { recursive: true });
const photo = await photoPng(quadrantPhoto(800, 600), 800, 600, { x: 50, y: 30, zoom: 1 });
const old = (cv: Cv): Promise<Uint8Array> => new Promise((r) => pdfMake.createPdf(buildPdfDocument(cv, photo)).getBuffer((b: Uint8Array) => r(new Uint8Array(b))));

async function png(bytes: Uint8Array, name: string) {
  const info = await analyze(bytes);
  const pages = [];
  for (let p = 1; p <= info.pages; p++) pages.push(await renderPage(bytes, p, 0.8));
  const W = pages.reduce((s, r) => s + r.w + 10, 0);
  const H = Math.max(...pages.map((r) => r.h));
  const c = napi.createCanvas(W, H);
  const ctx = c.getContext('2d') as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#888';
  ctx.fillRect(0, 0, W, H);
  let x = 0;
  for (const r of pages) {
    const id = ctx.createImageData(r.w, r.h);
    id.data.set(r.data);
    ctx.putImageData(id, x, 0);
    x += r.w + 10;
  }
  writeFileSync(`${dir}/${name}.png`, c.toBuffer('image/png'));
  return info;
}

const cases = [
  ['nordic', 'medium', 'interests', 30],
  ['creative', 'medium', 'skillsHard', 45],
  ['panel', 'medium', 'interests', 30],
  ['nordic', 'minimal', 'interests', 70],
  ['panel', 'large', 'skillsSoft', 60],
] as const;
for (const [tpl, fx, field, n] of cases) {
  const cv = fixture(fx, 'pl', tpl);
  cv.data.basics.name ||= 'Anna Nowak';
  (cv.data as unknown as Record<string, string>)[field] = Array.from({ length: n }, (_, i) => `Pozycja ${i + 1}`).join(', ');
  const a = await png(await old(cv), `${tpl}-${fx}-${n}-before`);
  const b = await png(await pdfBytes(cv, photo), `${tpl}-${fx}-${n}-after`);
  const lost = (i: typeof a) => Array.from({ length: n }, (_, k) => k + 1).filter((k) => !new RegExp(`Pozycja ${k}(?!\d)`).test(flat(i.pageText.join(' ')))).length;
  const stray = b.items.filter((i) => i.str.trim() === '•' && (tpl === 'nordic' ? i.left > 410 : i.right < 180)).length;
  console.log(`${tpl} ${fx} ${field}×${n}: до ${a.pages} стор., втрачено ${lost(a)} | після ${b.pages} стор., втрачено ${lost(b)}, зайвих «•» у бічній колонці ${stray}`);
}
for (const tpl of ['nordic', 'creative', 'panel'] as const) {
  const cv = fixture('medium', 'pl', tpl);
  await png(await old(cv), `${tpl}-medium-fits-before`);
  await png(await pdfBytes(cv, photo), `${tpl}-medium-fits-after`);
}
console.log('PNG: tmp/audit-out/pdf01/');
