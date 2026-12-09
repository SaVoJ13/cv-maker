/**
 * Допоміжний скрипт аудиту PDF-05/PDF-06: ПРОПОЗИЦІЯ зміни кольорів (у код не вноситься).
 * 1) Робить копію src/domain/pdf.ts з мінімальною правкою кольорів (src/domain/pdfContrast.tmp.ts).
 * 2) Малює «до/після» для кожного зачепленого шаблону й акценту в tmp/audit-out/contrast/.
 * 3) Записує саму правку як tmp/audit-out/contrast/contrast-proposal.patch і видаляє копію.
 * Запуск: npx tsx tests/audit/contrast-proposal.ts
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { ACCENTS } from '../../src/domain/constants.ts';
import { contrastRatio } from '../../src/domain/color.ts';
import type { AccentId, TemplateId } from '../../src/domain/types.ts';
import { fixture } from './fixtures.ts';
import { analyze, itemContrast, napi, photoPng, quadrantPhoto, renderPage } from './lib.ts';

const OUT = 'tmp/audit-out/contrast';
mkdirSync(OUT, { recursive: true });
const SRC = 'src/domain/pdf.ts';
const TMP = 'src/domain/pdfContrast.tmp.ts';

/** Мінімальна правка: колір тексту змінюється лише там, де контраст нижчий за 4,7:1 (запас над 4,5 на згладжування й рендер). */
const HELPER = `
/**
 * Мінімально змінений колір тексту fg на тлі bg: якщо контраст уже ≥ 4,7:1 (WCAG 4,5 + запас на згладжування й рендер),
 * колір той самий; інакше крок за кроком (1 %) змішуємо його з toward (білим для світлого тексту, чорним для сірого).
 */
function readable(fg: string, bg: string, toward = '#FFFFFF', min = 4.7): string {
  let c = fg;
  for (let t = 0.01; contrastRatio(c, bg) < min && t <= 1; t += 0.01) c = mixHex(fg, toward, t);
  return c;
}
`;
const EDITS: [string, string][] = [
  ["import { tint } from './color';", "import { contrastRatio, mixHex, tint } from './color';"],
  ['/* ---------- nagłówek ---------- */', HELPER.trim() + '\n\n  /* ---------- nagłówek ---------- */'],
  [
    "{ fontSize: 12.5, color: '#ffffff' }, '#E9EEF3', '#D5DDE6');",
    "{ fontSize: 12.5, color: '#ffffff' }, readable('#E9EEF3', ac), readable('#D5DDE6', ac));",
  ],
  [
    "{ fontSize: 12.5, color: '#ffffff' }, '#EEF2F7', '#D5DDE6')),",
    "{ fontSize: 12.5, color: '#ffffff' }, readable('#EEF2F7', ac), readable('#D5DDE6', ac))),",
  ],
  [
    "const subColor = light ? '#E6EAF0' : '#444444';",
    "const subColor = light ? readable('#E6EAF0', tpl === 'creative' ? CREATIVE_SIDE : ac) : '#444444';",
  ],
  [
    "fontSize: 8, color: '#999999', margin: [0, 14, 0, 0] }",
    "fontSize: 8, color: readable('#999999', tpl === 'elegant' ? CREAM : '#FFFFFF', '#000000'), margin: [0, 14, 0, 0] }",
  ],
];

let src = readFileSync(SRC, 'utf8');
for (const [a, b] of EDITS) {
  if (src.split(a).length !== 2) throw new Error(`не знайдено рівно один раз: ${a}`);
  src = src.replace(a, b);
}
// функцію-помічник ставимо на рівень модуля (перед buildPdfDocument), а не всередину
src = src.replace(HELPER.trim() + '\n\n  /* ---------- nagłówek ---------- */', '/* ---------- nagłówek ---------- */');
src = src.replace('export function buildPdfDocument(', HELPER.trim() + '\n\nexport function buildPdfDocument(');
writeFileSync(TMP, src);

const require = createRequire(import.meta.url);
const pdfMake = require('pdfmake/build/pdfmake.js');
const fonts = require('pdfmake/build/vfs_fonts.js');
pdfMake.vfs = fonts.pdfMake ? fonts.pdfMake.vfs : fonts;
const before = (await import('../../src/domain/pdf.ts')).buildPdfDocument;
// шлях у змінній: тимчасовий файл існує лише під час роботи скрипта
const tmpModule = '../../src/domain/pdfContrast.tmp.ts';
const after = ((await import(tmpModule)) as { buildPdfDocument: typeof before }).buildPdfDocument;
const photo = await photoPng(quadrantPhoto(800, 600), 800, 600, { x: 50, y: 30, zoom: 1 });
const bytes = (doc: unknown): Promise<Uint8Array> => new Promise((r) => pdfMake.createPdf(doc).getBuffer((b: Uint8Array) => r(new Uint8Array(b))));

const SCALE = 2;
/** Фрагмент сторінки (pt) у растр. */
async function crop(pdf: Uint8Array, page: number, x: number, y: number, w: number, h: number) {
  const r = await renderPage(pdf, page, SCALE);
  const W = Math.round(w * SCALE);
  const H = Math.round(h * SCALE);
  const out = new Uint8ClampedArray(W * H * 4);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const s = ((Math.round(y * SCALE) + j) * r.w + Math.round(x * SCALE) + i) * 4;
      out.set(r.data.subarray(s, s + 4), (j * W + i) * 4);
    }
  return { w: W, h: H, data: out };
}
/** Найгірший контраст звичайного тексту в зоні (за рендером, як аудит B7). */
async function worst(pdf: Uint8Array, page: number, zone: (i: { left: number; top: number; right: number; bottom: number }) => boolean) {
  const info = await analyze(pdf);
  const img = await renderPage(pdf, page, 3);
  let min = 99;
  // лише звичайний текст (< 18 pt, норма 4,5); великий (ім'я) має норму 3:1
  for (const it of info.items.filter((i) => i.page === page && i.str.trim() && i.size < 18 && zone(i))) {
    const c = itemContrast(img, it, 3);
    if (c) min = Math.min(min, c.ratio);
  }
  return min;
}

interface Case {
  tpl: TemplateId;
  accent: AccentId;
  what: string;
  page: number;
  box: [number, number, number, number];
}
const cases: Case[] = [
  ...(['emerald', 'azure', 'amber'] as const).flatMap((accent) => [
    { tpl: 'modern' as const, accent, what: 'шапка: контакти й «Prawo jazdy»', page: 1, box: [30, 30, 540, 150] as [number, number, number, number] },
    { tpl: 'executive' as const, accent, what: 'шапка: контакти й «Prawo jazdy»', page: 1, box: [0, 0, 595, 170] as [number, number, number, number] },
  ]),
  { tpl: 'panel', accent: 'emerald', what: 'бічна колонка: підписи (адреса, телефон…)', page: 1, box: [0, 150, 176, 260] },
  { tpl: 'classic', accent: 'navy', what: 'номер сторінки «1 / 2»', page: 1, box: [200, 800, 200, 42] },
  { tpl: 'elegant', accent: 'navy', what: 'номер сторінки «1 / 2» на кремовому тлі', page: 1, box: [200, 800, 200, 42] },
];

const report: string[] = [];
for (const c of cases) {
  const cv = fixture('medium', 'pl', c.tpl);
  cv.accent = c.accent;
  const a = await bytes(before(cv, photo));
  const b = await bytes(after(cv, photo));
  const [x, y, w, h] = c.box;
  const ca = await crop(a, c.page, x, y, w, h);
  const cb = await crop(b, c.page, x, y, w, h);
  const zone = (i: { left: number; top: number; right: number; bottom: number }) => i.left >= x && i.right <= x + w && i.top >= y && i.bottom <= y + h;
  const wa = await worst(a, c.page, zone);
  const wb = await worst(b, c.page, zone);
  const LABEL = 28;
  const canvas = napi.createCanvas(Math.max(ca.w, cb.w), ca.h + cb.h + LABEL * 2 + 6);
  const ctx = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000000';
  ctx.font = '18px sans-serif';
  ctx.fillText(`ДО (1.0.4): мін. контраст ${wa.toFixed(2)}:1`, 6, 20);
  const ia = ctx.createImageData(ca.w, ca.h);
  ia.data.set(ca.data);
  ctx.putImageData(ia, 0, LABEL);
  ctx.fillText(`ПІСЛЯ (пропозиція): мін. контраст ${wb.toFixed(2)}:1`, 6, LABEL + ca.h + 6 + 20);
  const ib = ctx.createImageData(cb.w, cb.h);
  ib.data.set(cb.data);
  ctx.putImageData(ib, 0, LABEL * 2 + ca.h + 6);
  const file = `${c.tpl}-${c.accent}.png`;
  writeFileSync(`${OUT}/${file}`, canvas.toBuffer('image/png'));
  report.push(`| ${c.tpl} | ${c.accent} | ${c.what} | ${wa.toFixed(2)} | ${wb.toFixed(2)} | ${file} |`);
}

// які кольори зміняться (за кодом, для всіх 12 акцентів)
const helper = (fg: string, bg: string, toward = '#FFFFFF', min = 4.7) => {
  let col = fg;
  for (let t = 0.01; contrastRatio(col, bg) < min && t <= 1; t += 0.01) {
    const m = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const [r1, g1, b1] = m(fg);
    const [r2, g2, b2] = m(toward);
    const mix = (p: number, q: number) => Math.round(p + (q - p) * t).toString(16).padStart(2, '0');
    col = `#${mix(r1!, r2!)}${mix(g1!, g2!)}${mix(b1!, b2!)}`.toUpperCase();
  }
  return col;
};
const changes: string[] = [];
for (const [id, ac] of Object.entries(ACCENTS))
  for (const [where, fg] of [
    ['modern: контакти', '#E9EEF3'],
    ['modern/executive: «Prawo jazdy» та ін.', '#D5DDE6'],
    ['executive: контакти', '#EEF2F7'],
    ['panel: підписи в бічній колонці', '#E6EAF0'],
  ] as const) {
    const n = helper(fg, ac);
    if (n !== fg) changes.push(`| ${id} | ${where} | ${fg} → ${n} | ${contrastRatio(fg, ac).toFixed(2)} → ${contrastRatio(n, ac).toFixed(2)} |`);
  }
for (const [bgName, bg] of [['біле тло', '#FFFFFF'], ['кремове тло elegant', '#F7F2E8']] as const) {
  const n = helper('#999999', bg, '#000000');
  changes.push(`| усі | номер сторінки, ${bgName} | #999999 → ${n} | ${contrastRatio('#999999', bg).toFixed(2)} → ${contrastRatio(n, bg).toFixed(2)} |`);
}

writeFileSync(
  `${OUT}/README.md`,
  `# Пропозиція кольорів (PDF-05, PDF-06) — НЕ застосовано\n\n## Що зміниться (за кодом)\n\n| акцент | де | колір | контраст |\n|---|---|---|---|\n${changes.join('\n')}\n\nІнші акценти й тексти не змінюються.\n\n## До/після (рендер pdf.js, найгірший текст у фрагменті)\n\n| шаблон | акцент | що | до | після | файл |\n|---|---|---|---|---|---|\n${report.join('\n')}\n`,
);
// патч: різниця між pdf.ts і копією з правкою
let patch = '';
try {
  execFileSync('git', ['diff', '--no-index', '--', SRC, TMP], { encoding: 'utf8' });
} catch (e) {
  patch = String((e as { stdout?: string }).stdout ?? '');
}
writeFileSync(`${OUT}/contrast-proposal.patch`, patch.split(TMP).join(SRC));
rmSync(TMP);
console.log(readFileSync(`${OUT}/README.md`, 'utf8'));
