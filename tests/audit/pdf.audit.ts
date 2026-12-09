/**
 * Аудит генерації PDF (v1.0.4): матриця шаблонів × мов документа × фікстур.
 * Запуск: `npm run audit:pdf`. Результати: tmp/audit-out/results.json і tmp/audit-out/summary.md
 * (не комітяться). Повідомлення про збій називає комбінацію «шаблон × мова × фікстура».
 *
 * Статуси: FAIL — дефект (тест падає); WARN — відомий ризик/обмеження (тест не падає, але записано).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { delimiter, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOC_LANGS } from '../../src/domain/lang.ts';
import { TEMPLATES, SIDEBAR, TEMPLATE_META } from '../../src/domain/templates.ts';
import { ACCENT_IDS, DENSITY_IDS } from '../../src/domain/constants.ts';
import { DOC } from '../../src/domain/docText.ts';
import type { Cv, DocLang, TemplateId } from '../../src/domain/types.ts';
import { layoutPages, orphanHeadings } from '../pdfLayout.ts';
import { documentClause } from '../../src/domain/cvOps.ts';
import { printableCv } from '../../src/domain/glyphs.ts';
import { mainHas } from '../../src/domain/cvOps.ts';
const mainHasInterests = (t: TemplateId) => mainHas(t).interests;
import { expectedHeadings, expectedTexts, fixture, type FixtureId } from './fixtures.ts';
import { analyze, bare, flat, itemContrast, nearest, pdfBytes, photoPng, quadrantPhoto, renderPage, type PdfInfo, type TextItem } from './lib.ts';

export type Status = 'PASS' | 'FAIL' | 'WARN';
interface Row {
  tpl: TemplateId | '*';
  lang: DocLang | '*';
  fx: string;
  check: string;
  status: Status;
  detail: string;
}
const rows: Row[] = [];
const OUT = new URL('../../tmp/audit-out/', import.meta.url);

function rec(tpl: Row['tpl'], lang: Row['lang'], fx: string, check: string, problems: string[], warn = false, okDetail = ''): void {
  rows.push({ tpl, lang, fx, check, status: problems.length ? (warn ? 'WARN' : 'FAIL') : 'PASS', detail: problems.length ? problems.slice(0, 6).join(' | ') : okDetail });
}

/* ---------- шрифти: кодові точки проти гліфів Roboto (4 накреслення, як вбудовує pdfmake) ---------- */
const require = createRequire(import.meta.url);
const fontkit = require('@foliojs-fork/fontkit') as { create: (b: Buffer) => { hasGlyphForCodePoint: (c: number) => boolean } };
import { VFS } from './lib.ts';
const FACES = ['Roboto-Regular.ttf', 'Roboto-Medium.ttf', 'Roboto-Italic.ttf', 'Roboto-MediumItalic.ttf'].map((f) => fontkit.create(Buffer.from(VFS[f]!, 'base64')));
function missingGlyphs(text: string): string[] {
  const miss = new Set<string>();
  for (const ch of text) {
    if (/\s/.test(ch)) continue;
    const cp = ch.codePointAt(0)!;
    if (!FACES.every((f) => f.hasGlyphForCodePoint(cp))) miss.add(`${ch} U+${cp.toString(16).toUpperCase().padStart(4, '0')}`);
  }
  return [...miss];
}
/** Увесь текст, який шаблон може надрукувати для цього CV (дані + підписи мовою документа). */
function cvText(cv: Cv): string {
  // текст, який справді друкується (з 1.0.5 без символів поза шрифтом, PDF-04)
  return JSON.stringify(printableCv(cv).data).replace(/data:image[^"]*/g, '') + JSON.stringify(DOC[cv.lang]);
}

/* ---------- перевірки одного PDF ---------- */
const SEP_JUNK = /(^|\n)\s*[•·|–,;]\s*(\n|$)|[•·|]\s*[•·|]|,\s*,|\(\s*\)|:\s*(\n|$)/;

const FOOTER = /^\d+ \/ \d+$/;
/** Текст усіх сторінок без колонтитулів («1 / 3»): так абзац, перенесений на наступну сторінку, лишається цілим. */
export function docText(info: PdfInfo): string {
  return info.items
    .filter((i) => !FOOTER.test(i.str.trim()))
    .map((i) => i.str + (i.eol ? '\n' : ''))
    .join('');
}

function textProblems(cv: Cv, info: PdfInfo): { fail: string[]; warn: string[] } {
  const all = flat(docText(info));
  const allBare = bare(all);
  const fail: string[] = [];
  const warn: string[] = [];
  for (const e of expectedTexts(cv)) {
    const want = flat(e.text);
    if (all.includes(want) || (e.upperOk && all.includes(want.toUpperCase()))) continue;
    if (allBare.includes(bare(want)) || (e.upperOk && allBare.includes(bare(want.toUpperCase())))) {
      // збіг без пробілів: або звичайний перенос рядка (це не дефект), або літери, розділені пробілами (розрядка)
      const spaced = (x: string) => [...bare(x)].join(' ');
      if (all.includes(spaced(want)) || all.includes(spaced(want.toUpperCase()))) warn.push(`${e.what}: літери розділені пробілами «${spaced(want.toUpperCase()).slice(0, 30)}»`);
    } else fail.push(`${e.what} немає в тексті: «${want.slice(0, 50)}»`);
  }
  if (all !== all.normalize('NFC')) fail.push('текст не в NFC');
  if (/[\u0000\uFFFD\uE000-\uF8FF]/.test(all)) fail.push(`зламані символи (U+0000/U+FFFD/приватні): ${[...all.matchAll(/[\u0000\uFFFD\uE000-\uF8FF]/g)].length}`);
  if (/\b(undefined|null|NaN)\b/.test(all)) fail.push(`службове слово в тексті: ${all.match(/\b(undefined|null|NaN)\b/)![0]}`);
  return { fail, warn };
}

function geometryProblems(info: PdfInfo): string[] {
  const out: string[] = [];
  const vis = info.items.filter((i) => i.str.trim());
  for (const it of vis) {
    if (it.left < 15 || it.right > info.pageW - 15 || it.top < 10 || it.bottom > info.pageH - 12)
      out.push(`за межами/край сторінки p${it.page} «${it.str.slice(0, 30)}» [${it.left.toFixed(0)}–${it.right.toFixed(0)}, ${it.top.toFixed(0)}–${it.bottom.toFixed(0)}]`);
  }
  for (let p = 1; p <= info.pages; p++) {
    const pg = vis.filter((i) => i.page === p);
    for (let a = 0; a < pg.length; a++)
      for (let b = a + 1; b < pg.length; b++) {
        const A = pg[a]!;
        const B = pg[b]!;
        const w = Math.min(A.right, B.right) - Math.max(A.left, B.left);
        const h = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
        if (w > 1 && h > 0.45 * Math.min(A.size, B.size)) out.push(`накладання p${p} «${A.str.slice(0, 20)}» × «${B.str.slice(0, 20)}»`);
      }
  }
  return out;
}

/** Порядок розділів (одноколонкові): заголовки в потоці й на сторінці йдуть як у документі, вміст розділу між своїм і наступним заголовком. */
function orderProblems(cv: Cv, info: PdfInfo): string[] {
  const heads = expectedHeadings(cv);
  const pos = (i: TextItem) => i.page * 10_000 + i.top;
  const found: TextItem[] = [];
  const out: string[] = [];
  let from = 0;
  for (const h of heads) {
    const keys = [bare(h), bare(h.toUpperCase())];
    const it = info.items.find((i) => i.idx >= from && keys.includes(bare(i.str)));
    if (!it) {
      out.push(`заголовок «${h}» не знайдено в очікуваному порядку`);
      continue;
    }
    found.push(it);
    from = it.idx + 1;
  }
  for (let k = 1; k < found.length; k++) if (pos(found[k]!) < pos(found[k - 1]!)) out.push(`«${found[k]!.str}» вище за «${found[k - 1]!.str}»`);
  for (let k = 0; k < found.length; k++) {
    const h = found[k]!;
    const next = found[k + 1];
    const body = info.items.filter((i) => i.str.trim() && i.idx > h.idx && (!next || i.idx < next.idx));
    for (const it of body) {
      if (pos(it) < pos(h) - 2) out.push(`«${it.str.slice(0, 25)}» з розділу «${h.str}» стоїть вище за заголовок`);
      if (next && pos(it) > pos(next) + 2) out.push(`«${it.str.slice(0, 25)}» з розділу «${h.str}» стоїть нижче за наступний заголовок`);
    }
  }
  // шапка (усе до першого заголовка в потоці) — над першим заголовком
  if (found[0]) for (const it of info.items.filter((i) => i.str.trim() && i.idx < found[0]!.idx)) if (pos(it) > pos(found[0]!)) out.push(`шапка «${it.str.slice(0, 25)}» нижче першого розділу`);
  return out;
}

async function auditOne(cv: Cv, fx: string, photo?: string): Promise<{ fail: string[]; info: PdfInfo; bytes: Uint8Array }> {
  const tag = `${cv.tpl}×${cv.lang}×${fx}`;
  const fail: string[] = [];
  const bytes = await pdfBytes(cv, photo);
  const head = Buffer.from(bytes.slice(0, 5)).toString('latin1');
  const info = await analyze(bytes);
  const created = head === '%PDF-' && bytes.length > 2000 && info.pages >= 1 && info.items.some((i) => i.str.trim());
  rec(cv.tpl, cv.lang, fx, '1 створення', created ? [] : [`порожній або зламаний PDF (${bytes.length} B, ${info.pages} стор.)`], false, `${info.pages} стор., ${(bytes.length / 1024).toFixed(0)} KB`);
  if (!created) fail.push(`${tag}: PDF порожній`);

  const t = textProblems(cv, info);
  // з 1.0.5 емодзі прибираються (PDF-04), тож і фікстура emoji мусить пройти всі перевірки
  const knownLimit = false;
  rec(cv.tpl, cv.lang, fx, '2 текст копіюється', t.fail, knownLimit, `${expectedTexts(cv).length} фрагментів збіглися`);
  if (knownLimit) t.fail.length = 0;
  if (t.warn.length) rec(cv.tpl, cv.lang, fx, '2b розрядка літер', t.warn, true);
  fail.push(...t.fail.map((x) => `${tag}: ${x}`));

  const glyphs = missingGlyphs(cvText(cv));
  {
    rec(cv.tpl, cv.lang, fx, '3 гліфи', glyphs, false, 'усі кодові точки є в Roboto (4 накреслення)');
    fail.push(...glyphs.map((x) => `${tag}: немає гліфа ${x}`));
  }

  const geo = geometryProblems(info);
  const layout = await layoutPages(cv);
  if (layout.length !== info.pages) geo.push(`сторінок у розкладці ${layout.length}, у PDF ${info.pages}`);
  rec(cv.tpl, cv.lang, fx, '4 поля й накладання', geo, knownLimit, `${info.items.length} текстових елементів у межах`);
  if (!knownLimit) fail.push(...geo.map((x) => `${tag}: ${x}`));

  // клаузула про згоду: чи не розірвана між сторінками (спостереження, не дефект: pdfmake дозволяє розрив абзацу)
  const clause = documentClause(cv).trim();
  if (clause) {
    const head = bare(clause).slice(0, 20);
    const tail = bare(clause).slice(-8);
    const first = info.items.find((i) => bare(i.str).startsWith(head.slice(0, Math.min(head.length, bare(i.str).length))) && bare(i.str).length > 5 && head.startsWith(bare(i.str).slice(0, 10)));
    const last = [...info.items].reverse().find((i) => bare(i.str).endsWith(tail) || tail.endsWith(bare(i.str)) && bare(i.str).length > 3);
    const split = first && last && first.page !== last.page;
    rec(cv.tpl, cv.lang, fx, '5b клаузула на одній сторінці', split ? [`клаузула починається на стор. ${first.page}, закінчується на стор. ${last.page}`] : [], true, 'так');
  }
  const orphans = orphanHeadings(layout, cv.tpl, cv.lang);
  rec(cv.tpl, cv.lang, fx, '5 сироти', orphans.map((h) => `заголовок «${h}» сам унизу`));
  fail.push(...orphans.map((h) => `${tag}: сирота «${h}»`));

  if (SIDEBAR[cv.tpl]) {
    // двоколонкові: ATS-ризик відомий; фіксуємо, що бічна колонка йде в потоці раніше за основну
    const first = info.items.find((i) => i.str.trim());
    const sideFirst = first ? (SIDEBAR[cv.tpl] === 'left' ? first.left < 200 : first.left > 395) : false;
    rec(cv.tpl, cv.lang, fx, '6 порядок тексту', [sideFirst ? 'бічна колонка читається першою (до імені й досвіду)' : 'дві колонки: порядок змішаний'], true);
  } else {
    const ord = orderProblems(cv, info);
    rec(cv.tpl, cv.lang, fx, '6 порядок тексту', ord, false, `${expectedHeadings(cv).length} розділів у правильному порядку`);
    fail.push(...ord.map((x) => `${tag}: ${x}`));
  }
  return { fail, info, bytes };
}

const PHOTO = photoPng(quadrantPhoto(800, 600), 800, 600, { x: 50, y: 30, zoom: 1 });

/* ---------- A + B1/B2/B3/B5: повна матриця ---------- */
const MATRIX_FX: FixtureId[] = ['minimal', 'medium', 'large', 'special'];
for (const tpl of TEMPLATES)
  for (const lang of DOC_LANGS) {
    test(`A ${tpl} × ${lang}`, async () => {
      const fails: string[] = [];
      for (const fx of MATRIX_FX) {
        const cv = fixture(fx, lang, tpl);
        const r = await auditOne(cv, fx, await PHOTO);
        fails.push(...r.fail);
        if (fx === 'minimal') {
          // порожні поля: без порожніх заголовків і «осиротілих» роздільників
          const L = DOC[lang];
          const all = r.info.pageText.join('\n');
          const heads = [L.summary, L.exp, L.edu, L.skills, L.lang, L.interests].filter((h) => bare(all).toUpperCase().includes(bare(h).toUpperCase()));
          const junk = all.match(SEP_JUNK)?.[0];
          const p = [...heads.map((h) => `порожній заголовок «${h}»`), ...(junk ? [`зайвий роздільник ${JSON.stringify(junk)}`] : [])];
          rec(tpl, lang, fx, 'B1 порожні поля', p, false, 'немає порожніх заголовків і роздільників');
          fails.push(...p.map((x) => `${tpl}×${lang}×minimal: ${x}`));
        }
        if (fx === 'large' && tpl === 'classic') {
          const p = r.info.pages === 3 ? [] : [`очікували 3 сторінки в classic, є ${r.info.pages}`];
          rec(tpl, lang, fx, 'B3 рівно 3 сторінки (classic)', p, false, '3 стор.');
          fails.push(...p);
        }
        if (fx === 'medium' && tpl === 'classic') {
          const p = r.info.pages === 2 ? [] : [`очікували 2 сторінки в classic, є ${r.info.pages}`];
          rec(tpl, lang, fx, 'B2 рівно 2 сторінки (classic)', p, false, '2 стор.');
          fails.push(...p);
        }
      }
      assert.deepEqual(fails, [], fails.join('\n'));
    });
  }

/* ---------- B4: довгі рядки (pl — латиниця, ru — кирилиця в заголовках) ---------- */
for (const lang of ['pl', 'ru'] as const)
  test(`B4 довгі рядки × ${lang}`, async () => {
    const fails: string[] = [];
    for (const tpl of TEMPLATES) fails.push(...(await auditOne(fixture('long', lang, tpl), 'long', await PHOTO)).fail);
    assert.deepEqual(fails, [], fails.join('\n'));
  });

/* ---------- B5b: емодзі (документуємо поведінку) ---------- */
test('B5 емодзі: прибираються з PDF без порожніх прямокутників і зайвих пробілів (PDF-04)', async () => {
  const fails: string[] = [];
  for (const tpl of TEMPLATES) {
    const r = await auditOne(fixture('emoji', 'pl', tpl), 'emoji', await PHOTO);
    const txt = flat(docText(r.info));
    const p: string[] = [];
    if (/🏃|📷|☕/u.test(txt)) p.push('емодзі є в тексті PDF');
    if (/\u0000/.test(txt)) p.push('у тексті є U+0000 (порожній гліф)');
    // у бічній колонці (panel, nordic) інтереси — окремими рядками, в основній — через кому
    const want = SIDEBAR[tpl] && !mainHasInterests(tpl) ? ['Bieganie', 'Fotografia', 'Kawa'] : ['Bieganie, Fotografia, Kawa'];
    for (const w of want) if (!txt.includes(w)) p.push(`немає «${w}»`);
    rec(tpl, 'pl', 'emoji', 'B5 емодзі прибрано', p, false, 'емодзі немає, текст «Bieganie, Fotografia, Kawa»');
    fails.push(...r.fail, ...p.map((x) => `${tpl}×pl×emoji: ${x}`));
  }
  assert.deepEqual(fails, [], fails.join('\n'));
});

/* ---------- B6: фото ---------- */
const PHOTO_TPLS = TEMPLATES.filter((t) => TEMPLATE_META[t].photo);
test('B6 фото: вбудоване, не розтягнуте, кадр = photoX/photoY/photoZoom, без фото — без «дірки»', async () => {
  const fails: string[] = [];
  const src = quadrantPhoto(800, 600);
  const cases = [
    { crop: { x: 0, y: 0, zoom: 2 }, want: 'red' },
    { crop: { x: 100, y: 100, zoom: 2 }, want: 'yellow' },
    { crop: { x: 100, y: 0, zoom: 2 }, want: 'blue' },
    { crop: { x: 0, y: 100, zoom: 2 }, want: 'green' },
  ] as const;
  for (const tpl of PHOTO_TPLS) {
    for (const size of [70, 100, 125]) {
      for (const c of cases) {
        const cv = fixture('medium', 'pl', tpl);
        Object.assign(cv.data.basics, { photo: 'x', photoX: c.crop.x, photoY: c.crop.y, photoZoom: c.crop.zoom, photoSize: size, photoShape: 'square' });
        const png = await photoPng(src, 800, 600, c.crop);
        const bytes = await pdfBytes(cv, png);
        const info = await analyze(bytes);
        const p: string[] = [];
        const img = info.images.filter((i) => i.page === 1);
        if (img.length !== 1) p.push(`зображень на 1-й стор.: ${img.length}`);
        const im = img[0];
        if (im) {
          const sideW = tpl === 'panel' ? 176 : 0;
          const want = tpl === 'panel' ? Math.min(Math.round(108 * (size / 100)), sideW - 36) : Math.round(84 * (size / 100));
          if (Math.abs(im.w - im.h) > 0.5) p.push(`розтягнуте ${im.w.toFixed(1)}×${im.h.toFixed(1)}`);
          if (Math.abs(im.w - want) > 0.6) p.push(`розмір ${im.w.toFixed(1)} pt, очікували ${want}`);
          const scale = 2;
          const r = await renderPage(bytes, 1, scale);
          const cx = Math.round((im.left + im.w / 2) * scale);
          const cy = Math.round((im.top + im.h / 2) * scale);
          const i4 = (cy * r.w + cx) * 4;
          const got = nearest([r.data[i4]!, r.data[i4 + 1]!, r.data[i4 + 2]!]);
          if (got !== c.want) p.push(`кадр ${JSON.stringify(c.crop)}: у центрі ${got}, очікували ${c.want}`);
          if (im.left < 0 || im.left + im.w > info.pageW || im.top < 0 || im.top + im.h > info.pageH) p.push('фото за межами сторінки');
        }
        rec(tpl, 'pl', `photo ${size}% ${c.want}`, 'B6 фото', p, false, `квадрат ${im?.w.toFixed(1)} pt, кадр ${c.want}`);
        fails.push(...p.map((x) => `${tpl} фото ${size}%: ${x}`));
      }
    }
    // без фото: жодного зображення і текст займає місце фото (немає зарезервованої «дірки»)
    const withP = fixture('long', 'pl', tpl);
    const noP = fixture('long', 'pl', tpl);
    noP.data.basics.photo = '';
    const a = await analyze(await pdfBytes(withP, await PHOTO));
    const b = await analyze(await pdfBytes(noP));
    const p: string[] = [];
    if (b.images.length) p.push(`без фото є зображення: ${b.images.length}`);
    // ім'я в основній колонці (не в бічній): перший рядок імені починається з першого слова
    const first = withP.data.basics.name.split(/[\s-]/)[0]!;
    const nameNo = b.items.find((i) => i.page === 1 && i.str.startsWith(first) && i.size > 18);
    if (tpl === 'nordic' && nameNo && nameNo.left > 41) p.push(`nordic: ім'я з відступом ${nameNo.left.toFixed(0)} pt без фото`);
    if (tpl === 'panel') {
      const sideTop = Math.min(...b.items.filter((i) => i.page === 1 && i.left < 176 && i.str.trim()).map((i) => i.top));
      if (sideTop > 40) p.push(`panel: бічна колонка починається з ${sideTop.toFixed(0)} pt (місце під фото)`);
    }
    if (['modern', 'executive', 'driver', 'trades', 'student'].includes(tpl)) {
      const firstHead = b.items.find((i) => bare(i.str).toUpperCase() === bare(DOC.pl.summary).toUpperCase());
      const headerRightNo = Math.max(...b.items.filter((i) => i.page === 1 && firstHead && i.top < firstHead.top).map((i) => i.right));
      const firstHeadA = a.items.find((i) => bare(i.str).toUpperCase() === bare(DOC.pl.summary).toUpperCase());
      const headerRightA = Math.max(...a.items.filter((i) => i.page === 1 && firstHeadA && i.top < firstHeadA.top).map((i) => i.right));
      if (!(headerRightNo > headerRightA + 20)) p.push(`текст шапки без фото не займає місце фото (${headerRightNo.toFixed(0)} vs ${headerRightA.toFixed(0)} pt)`);
    }
    rec(tpl, 'pl', 'no-photo', 'B6 без фото', p, false, 'зображень 0, текст займає місце фото');
    fails.push(...p.map((x) => `${tpl} без фото: ${x}`));
  }
  assert.deepEqual(fails, [], fails.join('\n'));
});

/* ---------- B8: переповнена бічна колонка (бічна колонка малюється лише на 1-й сторінці, абсолютно) ---------- */
test('B8 бічна колонка: багато пунктів не губляться (creative, nordic, panel)', async () => {
  const fails: string[] = [];
  const cases = [
    { what: 'навичок', n: 45, set: (cv: Cv, v: string) => (cv.data.skillsHard = v) },
    { what: 'інтересів', n: 30, set: (cv: Cv, v: string) => (cv.data.interests = v) },
  ];
  for (const tpl of TEMPLATES.filter((t) => SIDEBAR[t]))
    for (const c of cases) {
      const cv = fixture('medium', 'pl', tpl);
      const items = Array.from({ length: c.n }, (_, i) => `Item${i + 1}x`);
      c.set(cv, items.join(', '));
      const all = flat((await analyze(await pdfBytes(cv, await PHOTO))).pageText.join(' '));
      const lost = items.filter((x) => !all.includes(x));
      const p = lost.length ? [`${c.n} ${c.what}: у PDF немає ${lost.length} (${lost.slice(0, 3).join(', ')}…)`] : [];
      rec(tpl, 'pl', `sidebar ${c.n} ${c.what}`, 'B8 переповнена бічна колонка', p, false, `усі ${c.n} ${c.what} є в тексті`);
      fails.push(...p.map((x) => `${tpl}×pl×sidebar: ${x}`));
    }
  assert.deepEqual(fails, [], fails.join('\n'));
});

/* ---------- B7: щільність і кольори, контраст (WCAG 2.x: 4.5 для звичайного тексту, 3 для ≥ 18 pt) ---------- */
test('B7 щільність: усі шаблони × compact/normal/airy без виходу за поля, накладань і сиріт', async () => {
  const fails: string[] = [];
  for (const tpl of TEMPLATES)
    for (const density of DENSITY_IDS) {
      const cv = fixture('medium', 'pl', tpl);
      cv.density = density;
      fails.push(...(await auditOne(cv, `density-${density}`, await PHOTO)).fail);
    }
  assert.deepEqual(fails, [], fails.join('\n'));
});

const CONTRAST_SCALE = 3;
test('B7 контраст тексту: усі шаблони × 12 кольорів акценту (рендер сторінки 1, найгірший елемент)', async () => {
  const fails: string[] = [];
  for (const tpl of TEMPLATES)
    for (const accent of ACCENT_IDS) {
      const cv = fixture('medium', 'pl', tpl);
      cv.accent = accent;
      const bytes = await pdfBytes(cv, await PHOTO);
      const info = await analyze(bytes);
      const p: string[] = [];
      const footer: string[] = [];
      let worst = 99;
      for (const page of [1, info.pages]) {
        const img = await renderPage(bytes, page, CONTRAST_SCALE);
        for (const it of info.items.filter((i) => i.page === page && i.str.trim() && i.size >= 5)) {
          const c = itemContrast(img, it, CONTRAST_SCALE);
          if (!c) continue;
          if (!FOOTER.test(it.str.trim())) worst = Math.min(worst, c.ratio);
          const need = it.size >= 18 ? 3 : 4.5;
          if (c.ratio >= need) continue;
          const msg = `«${it.str.slice(0, 22)}» ${c.fg} на ${c.bg} = ${c.ratio.toFixed(2)} (< ${need})`;
          if (FOOTER.test(it.str.trim())) footer.push(msg);
          else p.push(msg);
        }
        if (info.pages === 1) break;
      }
      rec(tpl, 'pl', `accent ${accent}`, 'B7 контраст', [...new Set(p)], false, `мін. ${worst.toFixed(2)}:1`);
      if (info.pages > 1) rec(tpl, 'pl', `accent ${accent}`, 'B7 контраст номера сторінки', [...new Set(footer)], true, 'номер сторінки ≥ 4.5');
      fails.push(...[...new Set(p)].map((x) => `${tpl}×${accent}: ${x}`));
    }
  assert.deepEqual(fails, [], fails.join('\n'));
});

// pdftotext (Xpdf або Poppler): з PATH, змінної PDFTOTEXT або з Git для Windows. Xpdf не читає stdin, тому пишемо тимчасовий файл.
const PDFTOTEXT = process.env.PDFTOTEXT || (existsSync('C:/Program Files/Git/ucrt64/bin/pdftotext.exe') ? 'C:/Program Files/Git/ucrt64/bin/pdftotext.exe' : 'pdftotext');
/* ---------- 2c: незалежний витяг тексту другою програмою (pdftotext), якщо встановлено ---------- */
function pdftotext(bytes: Uint8Array): string | null {
  try {
    mkdirSync(OUT, { recursive: true });
    const tmp = fileURLToPath(new URL('pdftotext-input.pdf', OUT));
    writeFileSync(tmp, bytes);
    const env = { ...process.env, PATH: `${dirname(PDFTOTEXT)}${delimiter}${process.env.PATH ?? ''}` };
    return execFileSync(PDFTOTEXT, ['-enc', 'UTF-8', tmp, '-'], { maxBuffer: 1 << 26, env, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8');
  } catch {
    return null;
  }
}
test('2c pdftotext: дані, заголовки й спецсимволи витягуються', async (t) => {
  if (pdftotext(await pdfBytes(fixture('minimal', 'pl', 'classic'))) === null) return t.skip('pdftotext не встановлено');
  const fails: string[] = [];
  for (const tpl of TEMPLATES)
    for (const lang of DOC_LANGS) {
      const cv = fixture('special', lang, tpl);
      const txt = pdftotext(await pdfBytes(cv, await PHOTO))!;
      const all = flat(txt.replace(/ ?\d+ \/ \d+$/gm, ''));
      // Poppler склеює слово з дефісом у кінці рядка («E-\nCommerce» → «ECommerce»): порівнюємо ще й без дефісів
      const loose = (x: string) => bare(x).replace(/-/g, '');
      const p: string[] = [];
      for (const e of expectedTexts(cv)) {
        const want = flat(e.text);
        const ok =
          all.includes(want) ||
          (e.upperOk && all.includes(want.toUpperCase())) ||
          loose(all).includes(loose(want)) ||
          (e.upperOk && loose(all).includes(loose(want.toUpperCase())));
        if (!ok) p.push(`${e.what}: «${want.slice(0, 40)}»`);
      }
      rec(tpl, lang, 'special', '2c pdftotext (друга програма)', p, false, `${expectedTexts(cv).length} фрагментів збіглися`);
      fails.push(...p.map((x) => `${tpl}×${lang}: ${x}`));
    }
  assert.deepEqual(fails, [], fails.join('\n'));
});

/* ---------- C2: рендер сторінок (як екран «CV готове») ---------- */
test('C2 рендер: кожна сторінка 1/2/3-сторінкових PDF не порожня, кількість сторінок = numPages', async () => {
  const fails: string[] = [];
  for (const tpl of TEMPLATES)
    for (const fx of ['minimal', 'medium', 'large'] as const) {
      const bytes = await pdfBytes(fixture(fx, 'pl', tpl), await PHOTO);
      const info = await analyze(bytes);
      const p: string[] = [];
      for (let pg = 1; pg <= info.pages; pg++) {
        const r = await renderPage(bytes, pg, 0.75);
        let ink = 0;
        for (let i = 0; i < r.data.length; i += 4) if (r.data[i]! < 235 || r.data[i + 1]! < 235 || r.data[i + 2]! < 235) ink++;
        const share = ink / (r.w * r.h);
        if (share < 0.004) p.push(`стор. ${pg} порожня (${(share * 100).toFixed(2)} % не-білих)`);
      }
      rec(tpl, 'pl', fx, 'C2 рендер сторінок', p, false, `${info.pages} стор. намальовано`);
      fails.push(...p.map((x) => `${tpl}×${fx}: ${x}`));
    }
  assert.deepEqual(fails, [], fails.join('\n'));
});

test.after(() => {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(new URL('results.json', OUT), JSON.stringify(rows, null, 1));
  // стислий звіт: матриця шаблон × мова (найгірший статус по фікстурах minimal/medium/large/special)
  const rank: Record<Status, number> = { PASS: 0, WARN: 1, FAIL: 2 };
  const cell = (tpl: string, lang: string) => {
    const r = rows.filter((x) => x.tpl === tpl && x.lang === lang && MATRIX_FX.includes(x.fx as FixtureId));
    if (!r.length) return 'НЕ ПЕРЕВІРЕНО';
    return r.reduce<Status>((s, x) => (rank[x.status] > rank[s] ? x.status : s), 'PASS');
  };
  let md = `| шаблон | ${DOC_LANGS.join(' | ')} |\n|---|${DOC_LANGS.map(() => '---').join('|')}|\n`;
  for (const t of TEMPLATES) md += `| ${t} | ${DOC_LANGS.map((l) => cell(t, l)).join(' | ')} |\n`;
  const byCheck = new Map<string, Record<Status, number>>();
  for (const r of rows) {
    const c = byCheck.get(r.check) ?? { PASS: 0, WARN: 0, FAIL: 0 };
    c[r.status]++;
    byCheck.set(r.check, c);
  }
  md += `\n| перевірка | PASS | WARN | FAIL |\n|---|---|---|---|\n`;
  for (const [k, c] of [...byCheck].sort()) md += `| ${k} | ${c.PASS} | ${c.WARN} | ${c.FAIL} |\n`;
  const minC = new Map<string, number>();
  for (const r of rows.filter((x) => x.check === 'B7 контраст')) {
    const vals = [...r.detail.matchAll(/(?:мін\. |= )([\d.]+)/g)].map((m) => Number(m[1]));
    if (vals.length) minC.set(r.tpl, Math.min(minC.get(r.tpl) ?? 99, ...vals));
  }
  md += `
| шаблон | мін. контраст тексту (без номера сторінки), 12 акцентів |
|---|---|
`;
  for (const [t, v] of minC) md += `| ${t} | ${v.toFixed(2)}:1 |
`;
  writeFileSync(new URL('summary.md', OUT), md);
});
