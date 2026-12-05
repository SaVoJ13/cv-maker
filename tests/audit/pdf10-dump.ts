/**
 * Допоміжний скрипт аудиту PDF-10: PDF кожного шаблону (pl і ru, medium) у tmp/audit-out/pdf10/ і те,
 * як заголовок «PODSUMOWANIE ZAWODOWE»/«ПРОФЕССИОНАЛЬНЫЙ ПРОФИЛЬ» та ім'я витягує pdf.js.
 * Ті самі файли потім читають pdftotext (Xpdf) і pdfminer (див. docs/audit-pdf-1.0.5.md).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { TEMPLATES } from '../../src/domain/templates.ts';
import { DOC } from '../../src/domain/docText.ts';
import { fixture } from './fixtures.ts';
import { analyze, pdfBytes } from './lib.ts';

const dir = 'tmp/audit-out/pdf10';
mkdirSync(dir, { recursive: true });
const rows: Record<string, Record<string, string>> = {};
for (const lang of ['pl', 'ru'] as const)
  for (const tpl of TEMPLATES) {
    const cv = fixture('medium', lang, tpl);
    const bytes = await pdfBytes(cv);
    writeFileSync(`${dir}/${tpl}-${lang}.pdf`, bytes);
    const info = await analyze(bytes);
    const heading = DOC[lang].summary;
    const compact = (s: string) => s.replace(/\s+/g, '').toUpperCase();
    const h = info.items.find((i) => compact(i.str) === compact(heading));
    const n = info.items.find((i) => compact(i.str) === compact(cv.data.basics.name));
    rows[`${tpl}-${lang}`] = { heading: h?.str ?? '(не знайдено)', name: n?.str ?? '(не знайдено)' };
  }
writeFileSync(`${dir}/pdfjs.json`, JSON.stringify(rows, null, 1));
console.log(JSON.stringify(rows));
