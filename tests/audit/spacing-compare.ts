/**
 * Допоміжний скрипт аудиту PDF-10: сторінка 1 кожного шаблону «до» (розрядка як у 1.0.4) і «після» (track, ≤ 6 % кегля)
 * поруч, у tmp/audit-out/spacing/<шаблон>.png. Стара версія pdf.ts береться з git (коміт до зміни розрядки).
 * Запуск: npx tsx tests/audit/spacing-compare.ts [коміт, типово HEAD]
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { TEMPLATES } from '../../src/domain/templates.ts';
import { fixture } from './fixtures.ts';
import { napi, photoPng, quadrantPhoto, renderPage } from './lib.ts';

const OUT = 'tmp/audit-out/spacing';
mkdirSync(OUT, { recursive: true });
const rev = process.argv[2] ?? 'HEAD';
const TMP = 'src/domain/pdfSpacingOld.tmp.ts';
writeFileSync(TMP, execFileSync('git', ['show', `${rev}:src/domain/pdf.ts`], { encoding: 'utf8' }));
try {
  const require = createRequire(import.meta.url);
  const pdfMake = require('pdfmake/build/pdfmake.js');
  const fonts = require('pdfmake/build/vfs_fonts.js');
  pdfMake.vfs = fonts.pdfMake ? fonts.pdfMake.vfs : fonts;
  const after = (await import('../../src/domain/pdf.ts')).buildPdfDocument;
  const tmpModule = '../../src/domain/pdfSpacingOld.tmp.ts';
  const before = ((await import(tmpModule)) as { buildPdfDocument: typeof after }).buildPdfDocument;
  const photo = await photoPng(quadrantPhoto(800, 600), 800, 600, { x: 50, y: 30, zoom: 1 });
  const bytes = (doc: unknown): Promise<Uint8Array> => new Promise((r) => pdfMake.createPdf(doc).getBuffer((b: Uint8Array) => r(new Uint8Array(b))));
  const SCALE = 1.4;
  for (const tpl of TEMPLATES) {
    const cv = fixture('medium', 'pl', tpl);
    const a = await renderPage(await bytes(before(cv, photo)), 1, SCALE);
    const b = await renderPage(await bytes(after(cv, photo)), 1, SCALE);
    const LABEL = 30;
    const GAP = 16;
    const canvas = napi.createCanvas(a.w + b.w + GAP, Math.max(a.h, b.h) + LABEL);
    const ctx = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
    ctx.fillStyle = '#888888';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(`${tpl}: ДО (1.0.4)`, 8, 22);
    ctx.fillText(`${tpl}: ПІСЛЯ (розрядка ≤ 6 % кегля)`, a.w + GAP + 8, 22);
    for (const [img, x] of [[a, 0], [b, a.w + GAP]] as const) {
      const id = ctx.createImageData(img.w, img.h);
      id.data.set(img.data);
      ctx.putImageData(id, x, LABEL);
    }
    writeFileSync(`${OUT}/${tpl}.png`, canvas.toBuffer('image/png'));
  }
  console.log(`${TEMPLATES.length} PNG у ${OUT}/`);
} finally {
  rmSync(TMP);
}
