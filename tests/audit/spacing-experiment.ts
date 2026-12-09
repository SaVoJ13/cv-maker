/**
 * Допоміжний скрипт аудиту PDF-10: для кожного значення розрядки (characterSpacing) — PDF із заголовками
 * всіх 6 мов і іменами в усіх розмірах/накресленнях, які є в шаблонах. Текст сторінок за pdf.js — у JSON;
 * pdftotext і pdfminer перевіряє tests/audit/spacing-check.py.  Запуск: npx tsx tests/audit/spacing-experiment.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { DOC } from '../../src/domain/docText.ts';
import { DOC_LANGS } from '../../src/domain/lang.ts';
import { analyze } from './lib.ts';

const dir = 'tmp/audit-out/spacing/exp';
mkdirSync(dir, { recursive: true });
const require = createRequire(import.meta.url);
const pdfMake = require('pdfmake/build/pdfmake.js');
const fonts = require('pdfmake/build/vfs_fonts.js');
pdfMake.vfs = fonts.pdfMake ? fonts.pdfMake.vfs : fonts;
const bytes = (doc: unknown): Promise<Uint8Array> => new Promise((r) => pdfMake.createPdf(doc).getBuffer((b: Uint8Array) => r(new Uint8Array(b))));

const lines = [
  ...new Set(
    DOC_LANGS.flatMap((l) => {
      const d = DOC[l];
      return [d.summary, d.exp, d.edu, d.skills, d.lang, d.interests, d.personal, d.hard, d.soft].map((s) => s.toUpperCase());
    }),
  ),
  'ANNA KOWALSKA',
  'АННА СМИРНОВА',
  'JAN WIŚNIEWSKI-ŁĄCKI',
  'FRONTEND DEVELOPER',
  'KIEROWCA KAT. C+E',
  'Anna Kowalska',
];
// розміри й накреслення, у яких розрядка є в шаблонах
const styles = [
  { fontSize: 9, bold: false },
  { fontSize: 9.5, bold: true },
  { fontSize: 10, bold: true },
  { fontSize: 10.5, bold: true },
  { fontSize: 10.5, bold: false },
  { fontSize: 11, bold: true },
  { fontSize: 11.5, bold: false },
  { fontSize: 11.5, bold: true },
  { fontSize: 21, bold: false },
  { fontSize: 22, bold: false },
  { fontSize: 25, bold: true },
];
const values = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.55, 0.6, 0.65, 0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.4, 1.6, 1.8, 2, 2.2, 2.5, 3, 3.5];
// окремий PDF на кожну пару «розрядка × стиль»; рядки розділені відступом, як заголовки в CV
const pdfjs: Record<string, string> = {};
for (const sp of values)
  for (const [i, st] of styles.entries()) {
    if (sp > 1.2 && st.fontSize < 20) continue; // велика розрядка — лише для імен
    const key = `sp${sp}-s${i}`;
    const content = lines.map((t) => ({ text: t, ...st, characterSpacing: sp, margin: [0, 0, 0, 10] }));
    const pdf = await bytes({ pageSize: 'A4', content, defaultStyle: { font: 'Roboto' } });
    writeFileSync(`${dir}/${key}.pdf`, pdf);
    pdfjs[key] = (await analyze(pdf)).pageText.join('\n');
  }
writeFileSync(`${dir}/pdfjs.json`, JSON.stringify({ lines, styles, pdfjs }));
console.log(Object.keys(pdfjs).length, 'PDF,', lines.length, 'рядків ×', styles.length, 'стилів');
