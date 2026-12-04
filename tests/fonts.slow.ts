import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sampleCv, showsPhoto } from '../src/domain/cvOps.ts';
import { buildPdfDocument } from '../src/domain/pdf.ts';
import { DOC, EXTRAS_DOC, rodoText } from '../src/domain/docText.ts';
import { DOC_LANGS } from '../src/domain/lang.ts';
import { ALL_PHRASES } from '../src/domain/phrases/index.ts';
import { TEMPLATES } from '../src/domain/templates.ts';
import type { Cv, DocLang } from '../src/domain/types.ts';
import { PNG, allText, layoutPages, orphanHeadings } from './pdfLayout.ts';

/**
 * Шрифти PDF (Спринт 7): Roboto з pdfmake має містити кожен символ, який потрапляє в документ будь-якою мовою.
 * Якщо гліфа немає, pdfmake малює порожній квадрат (.notdef), тому перевіряємо покриття всіх чотирьох накреслень
 * (звичайний, жирний = Medium, курсив, жирний курсив) для тексту, справді розкладеного на сторінках.
 *
 * Щоб подивитися PDF очима: `$env:PDF_OUT="C:\шлях\до\теки"; npx tsx --test tests/fonts.slow.ts`
 * (PowerShell) — тест збереже приклад CV кожною мовою у вказану теку.
 */

const require = createRequire(import.meta.url);
const fontkit = require('@foliojs-fork/fontkit') as { create: (b: Buffer) => { hasGlyphForCodePoint: (c: number) => boolean } };
const vfsMod = require('pdfmake/build/vfs_fonts.js') as { pdfMake?: { vfs: Record<string, string> } } & Record<string, string>;
const vfs: Record<string, string> = vfsMod.pdfMake ? vfsMod.pdfMake.vfs : vfsMod;
const FONTS = ['Roboto-Regular.ttf', 'Roboto-Medium.ttf', 'Roboto-Italic.ttf', 'Roboto-MediumItalic.ttf'].map((f) => {
  assert.ok(vfs[f], `немає ${f} у vfs_fonts`);
  return { name: f, font: fontkit.create(Buffer.from(vfs[f]!, 'base64')) };
});

/** Символи, яких бракує хоча б в одному накресленні (пробіли й переноси не рахуються). */
function missingGlyphs(text: string): string[] {
  const out = new Set<string>();
  for (const ch of text) {
    if (/\s/.test(ch)) continue;
    const cp = ch.codePointAt(0)!;
    for (const f of FONTS) if (!f.font.hasGlyphForCodePoint(cp)) out.add(`${ch} U+${cp.toString(16).toUpperCase().padStart(4, '0')} (${f.name})`);
  }
  return [...out];
}

/** Обов'язкові літери з завдання + типографські знаки, які трапляються в текстах. */
const REQUIRED: Record<DocLang, string> = {
  pl: 'ąćęłńóśźżĄĆĘŁŃÓŚŹŻ„”–',
  en: '“”‘’–—…',
  es: 'ñÑ¿¡áéíóúüÁÉÍÓÚÜ«»',
  it: 'àèéìòùÀÈÉÌÒÙ’«»',
  de: 'äöüßÄÖÜ„“',
  ru: 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдеёжзийклмнопрстуфхцчшщъыьэюя«»№',
};

test('Roboto у PDF має всі потрібні літери: ä ö ü ß ñ ¿ ¡ à è é ì ò ù і кирилицю', () => {
  for (const lang of DOC_LANGS) assert.deepEqual(missingGlyphs(REQUIRED[lang]), [], lang);
});

test('велика ẞ (U+1E9E) відсутня в Roboto, але шаблони її не створюють: toUpperCase дає «SS»', () => {
  // відоме обмеження: якщо користувач сам вставить «ẞ», у PDF буде порожній квадрат (docs/translation-review.md)
  assert.equal(missingGlyphs('ẞ').length, FONTS.length);
  assert.equal('Straße'.toUpperCase(), 'STRASSE');
  assert.deepEqual(missingGlyphs(Object.values(DOC.de).join(' ').toUpperCase()), []);
});

test('усі тексти документа (підписи, клаузули, фрази) покриті шрифтом PDF', () => {
  for (const lang of DOC_LANGS) {
    const texts = [
      ...Object.values(DOC[lang]),
      ...Object.values(EXTRAS_DOC[lang]),
      rodoText({ lang, rodo: 'future', rodoTarget: '' }, true),
      ...ALL_PHRASES.map((p) => p.text[lang]),
    ];
    assert.deepEqual(missingGlyphs(texts.join(' ')), [], lang);
  }
});

function sampleFor(lang: DocLang, tpl: Cv['tpl']): Cv {
  const cv = sampleCv(lang);
  cv.tpl = tpl;
  cv.rodo = 'future'; // клаузула друкується в кожній мові, щоб перевірити і її текст
  cv.data.basics.photo = PNG;
  cv.data.basics.birthPlace = REQUIRED[lang].slice(0, 12); // рядок з особливими літерами в «Dane osobowe»
  return cv;
}

for (const lang of DOC_LANGS) {
  test(`PDF ${lang}: кожен шаблон розкладається, текст мовою документа, без символів поза шрифтом`, async () => {
    for (const tpl of TEMPLATES) {
      const cv = sampleFor(lang, tpl);
      const pages = await layoutPages(cv);
      const text = allText(pages);
      assert.deepEqual(missingGlyphs(text), [], `${lang}/${tpl}`);
      // заголовок досвіду мовою документа є на сторінці (у шаблонах зі смугою він може бути великими літерами)
      assert.ok(text.toLowerCase().includes(DOC[lang].exp.toLowerCase()), `${lang}/${tpl}: немає «${DOC[lang].exp}»`);
      assert.deepEqual(orphanHeadings(pages, tpl, lang), [], `${lang}/${tpl}`);
    }
  });
}

test('приклад CV кожною мовою вміщується на одну сторінку (як польський)', async () => {
  for (const lang of DOC_LANGS) assert.equal((await layoutPages(sampleCv(lang))).length, 1, lang);
});

test('PDF без клаузули: режим «none» не друкує ні тексту, ні лінії', async () => {
  const cv = sampleCv('de');
  assert.equal(cv.rodo, 'none');
  const text = allText(await layoutPages(cv));
  assert.doesNotMatch(text, /DSGVO|2016\/679/);
  cv.rodo = 'current';
  assert.match(allText(await layoutPages(cv)), /DSGVO/);
});

test('збереження прикладів PDF для ручної перевірки (лише коли задано PDF_OUT)', async (t) => {
  const dir = process.env.PDF_OUT;
  if (!dir) return t.skip('PDF_OUT не задано');
  mkdirSync(dir, { recursive: true });
  const pdfMake = require('pdfmake/build/pdfmake.js') as {
    vfs: unknown;
    createPdf: (doc: unknown) => { getBuffer: (cb: (b: Uint8Array) => void) => void };
  };
  pdfMake.vfs = vfs;
  for (const lang of DOC_LANGS)
    for (const tpl of ['modern', 'panel'] as const) {
      const cv = sampleFor(lang, tpl);
      const doc = buildPdfDocument(cv, showsPhoto(cv) ? PNG : undefined);
      const buf = await new Promise<Uint8Array>((resolve) => pdfMake.createPdf(doc).getBuffer(resolve));
      writeFileSync(join(dir, `cv-${lang}-${tpl}.pdf`), buf);
    }
});
