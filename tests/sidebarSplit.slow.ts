import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { planPdfDocument } from '../src/export/pdfPlan.ts';
import { buildPdfDocument } from '../src/domain/pdf.ts';
import { sampleCv } from '../src/domain/cvOps.ts';
import { TEMPLATES } from '../src/domain/templates.ts';
import { DOC_LANGS } from '../src/domain/lang.ts';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { Cv } from '../src/domain/types.ts';

const require = createRequire(import.meta.url);
const pdfMake = require('pdfmake/build/pdfmake.js');
const fonts = require('pdfmake/build/vfs_fonts.js');
pdfMake.vfs = fonts.pdfMake ? fonts.pdfMake.vfs : fonts;

/** Текст і кількість сторінок готового PDF (pdf.js), як його побачить користувач. */
async function pdfText(cv: Cv): Promise<{ pages: number; text: string }> {
  const doc = await planPdfDocument(cv, undefined, pdfMake);
  const bytes: Uint8Array = await new Promise((r) => pdfMake.createPdf(doc).getBuffer((b: Uint8Array) => r(new Uint8Array(b))));
  const pdf = await getDocument({ data: bytes, useWorkerFetch: false, useWasm: false, useSystemFonts: false, verbosity: 0 }).promise;
  let text = '';
  for (let p = 1; p <= pdf.numPages; p++) {
    const c = await (await pdf.getPage(p)).getTextContent();
    text += c.items.map((i) => ('str' in i ? i.str : '')).join(' ') + '\n';
  }
  const pages = pdf.numPages;
  await pdf.cleanup();
  return { pages, text };
}

/** Порівнюємо визначення документа як JSON (функції фону/колонтитула — через їхній результат). */
function snapshot(doc: ReturnType<typeof buildPdfDocument>): string {
  return JSON.stringify({ ...doc, background: [1, 2, 3].map((p) => doc.background?.(p)), footer: doc.footer(1, 2), pageBreakBefore: null });
}

test('PDF-01: CV, що вміщається, отримує точно той самий документ, що й без плану (усі шаблони × мови)', async () => {
  for (const tpl of TEMPLATES)
    for (const lang of DOC_LANGS) {
      const cv = { ...sampleCv(lang), tpl };
      assert.equal(snapshot(await planPdfDocument(cv, undefined, pdfMake)), snapshot(buildPdfDocument(cv)), `${tpl}×${lang}`);
    }
});

test('PDF-01: переповнена бічна колонка переноситься, жоден пункт не губиться', async () => {
  for (const tpl of ['creative', 'panel', 'nordic'] as const)
    for (const n of [30, 60]) {
      const cv = { ...sampleCv('pl'), tpl };
      cv.data.interests = Array.from({ length: n }, (_, i) => `Hobby${i + 1}x`).join(', ');
      const { text } = await pdfText(cv);
      for (let i = 1; i <= n; i++) assert.ok(text.includes(`Hobby${i}x`), `${tpl}: немає Hobby${i}x з ${n}`);
    }
});

test('PDF-01: однієї сторінки замало — додається 2-га для продовження бічної колонки', async () => {
  const cv = { ...sampleCv('pl'), tpl: 'nordic' as const };
  cv.data.experience = [];
  cv.data.summary = '';
  cv.data.interests = Array.from({ length: 60 }, (_, i) => `Hobby${i + 1}x`).join(', ');
  const { pages, text } = await pdfText(cv);
  assert.equal(pages, 2);
  for (let i = 1; i <= 60; i++) assert.ok(text.includes(`Hobby${i}x`), `немає Hobby${i}x`);
});
