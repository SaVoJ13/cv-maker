import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { sampleCv } from '../src/domain/cvOps.ts';
import { buildPdfDocument } from '../src/domain/pdf.ts';
import { canvasPlan } from '../src/domain/pdfPreview.ts';
import type { Cv } from '../src/domain/types.ts';
import { layoutPages } from './pdfLayout.ts';

/**
 * Перегляд «CV готове» в Node: справжні байти pdfmake відкриваються pdf.js (тією самою збіркою legacy, що й
 * у застосунку), кількість сторінок збігається з розкладкою, а оригінальні байти лишаються цілими
 * (pdf.js передає буфер воркеру, тому застосунок дає йому копію).
 */

const require = createRequire(import.meta.url);
const pdfMake = require('pdfmake/build/pdfmake.js') as {
  vfs: unknown;
  createPdf: (doc: unknown) => { getBuffer: (cb: (b: Uint8Array) => void) => void };
};
const fonts = require('pdfmake/build/vfs_fonts.js') as { pdfMake?: { vfs: unknown } };
pdfMake.vfs = fonts.pdfMake ? fonts.pdfMake.vfs : fonts;

function pdfBytes(cv: Cv): Promise<Uint8Array> {
  return new Promise((resolve) => pdfMake.createPdf(buildPdfDocument(cv)).getBuffer((b) => resolve(new Uint8Array(b))));
}

/** CV на кілька сторінок: багато місць роботи */
function longCv(copies: number): Cv {
  const cv = sampleCv('pl');
  const one = cv.data.experience[0]!;
  cv.data.experience = Array.from({ length: copies }, (_, i) => ({ ...one, id: `x${i}` }));
  return cv;
}

for (const [label, cv] of [
  ['1 сторінка', sampleCv('pl')],
  ['кілька сторінок', longCv(14)],
] as const) {
  test(`pdf.js відкриває збережені байти (${label}): сторінки збігаються з розкладкою`, async () => {
    const bytes = await pdfBytes(cv);
    const before = bytes.slice();
    const expected = (await layoutPages(cv)).length;
    const task = getDocument({ data: bytes.slice(), useWorkerFetch: false, useWasm: false, useSystemFonts: false });
    const doc = await task.promise;
    try {
      assert.equal(doc.numPages, expected);
      if (label !== '1 сторінка') assert.ok(expected >= 2, `очікували кілька сторінок, є ${expected}`);
      const vp = (await doc.getPage(1)).getViewport({ scale: 1 });
      assert.ok(Math.abs(vp.width - 595.28) < 1 && Math.abs(vp.height - 841.89) < 1, 'A4');
      assert.deepEqual(bytes, before, 'оригінальні байти не змінилися');
    } finally {
      await task.destroy();
    }
  });
}

test('pdf.js малює першу сторінку за планом canvasPlan (є темні пікселі тексту)', async (t) => {
  let canvasMod: { createCanvas: (w: number, h: number) => { getContext: (k: '2d') => unknown } } | null = null;
  try {
    canvasMod = require('@napi-rs/canvas');
  } catch {
    return t.skip('@napi-rs/canvas недоступний на цій машині');
  }
  const bytes = await pdfBytes(sampleCv('ru'));
  const task = getDocument({ data: bytes.slice(), useWorkerFetch: false, useWasm: false, useSystemFonts: false });
  const doc = await task.promise;
  try {
    const page = await doc.getPage(1);
    const size = page.getViewport({ scale: 1 });
    const plan = canvasPlan(300, size.width, size.height, 2);
    const canvas = canvasMod!.createCanvas(plan.pxWidth, plan.pxHeight);
    const ctx = canvas.getContext('2d') as { getImageData: (x: number, y: number, w: number, h: number) => { data: Uint8ClampedArray } };
    await page.render({ canvas: canvas as unknown as HTMLCanvasElement, canvasContext: ctx as unknown as CanvasRenderingContext2D, viewport: page.getViewport({ scale: plan.scale }) }).promise;
    const { data } = ctx.getImageData(0, 0, plan.pxWidth, plan.pxHeight);
    let dark = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i]! < 100 && data[i + 1]! < 100 && data[i + 2]! < 100 && data[i + 3]! > 0) dark++;
    assert.ok(dark > 500, `темних пікселів: ${dark}`);
  } finally {
    await task.destroy();
  }
});
