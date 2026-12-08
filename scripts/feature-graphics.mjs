/**
 * Feature graphic 1024×500 для сторінки Google Play у кожній мові магазину.
 *
 * Запуск (PowerShell, у корені проєкту):
 *   node scripts/feature-graphics.mjs
 *   node scripts/feature-graphics.mjs --check-pl   — додатково перемалювати польську й показати відхилення від оригіналу
 *
 * Основа — оригінал assets/feature-graphic-1024x500.png (зелений фон, значок CV). Скрипт прибирає з нього польський
 * текст (фон відновлюється плавним переходом між чистими рядками над і під текстом) і пише текст потрібною мовою
 * тим самим шрифтом Inter: «CV Maker» 700/92px, рядок 1 600/36px, рядки 2–3 500/24px (параметри підібрані
 * попіксельним порівнянням з оригіналом). Якщо рядок задовгий, шрифт зменшується, доки текст не вміститься.
 *
 * Польська версія — копія оригіналу без змін.
 * Результат: tmp/store-screenshots/<locale>/feature-graphic.png і tmp/store-screenshots/feature-graphics-sheet.png.
 */
import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'assets', 'feature-graphic-1024x500.png');
const OUT = join(ROOT, 'tmp', 'store-screenshots');

/** Тексти: рядок 1 (під назвою), рядок 2 (дві частини через «·»), рядок 3. */
const TEXTS = {
  'en-US': ['Create a CV in minutes', ['15 templates', 'save as PDF'], 'no account needed'],
  'es-ES': ['Crea tu CV en minutos', ['15 plantillas', 'guarda en PDF'], 'sin crear cuenta'],
  'it-IT': ['Crea il tuo CV in pochi minuti', ['15 modelli', 'salva in PDF'], 'senza account'],
  'de-DE': ['Lebenslauf in wenigen Minuten', ['15 Vorlagen', 'als PDF speichern'], 'ohne Konto'],
  'ru-RU': ['Создайте резюме за несколько минут', ['15 шаблонов', 'сохранение в PDF'], 'без регистрации'],
  uk: ['Створіть CV за кілька хвилин', ['15 шаблонів', 'збереження в PDF'], 'без облікового запису'],
};
/** Для перевірки: польський текст оригіналу. */
const PL = ['Stwórz CV w kilka minut', ['15 szablonów', 'zapis do PDF'], 'bez zakładania konta'];

/** Стилі, підібрані за оригіналом. x — точка початку рядка, y — базова лінія. */
const STYLE = {
  title: { text: 'CV Maker', weight: 700, size: 92, spacing: -1.5, x: 454, y: 207, color: '#f5f0e6' },
  line1: { weight: 600, size: 36, min: 26, x: 454, y: 272, color: '#f5f0e6' },
  line2: { weight: 500, size: 24, min: 19, x: 454, y: 331, color: 'rgb(203,214,203)' },
  line3: { weight: 500, size: 24, min: 19, x: 454, y: 364, color: 'rgb(203,214,203)' },
};
/** Права межа тексту: не ближче 40 px до краю. */
const RIGHT = 1024 - 40;
/** Область польського тексту, яку відновлюємо з фону (над і під нею — чисті ряди). */
const ERASE = { x0: 444, y0: 128, y1: 372 };

function fontFaces() {
  const dir = join(ROOT, 'node_modules', '@fontsource', 'inter', 'files');
  const faces = [];
  for (const w of [500, 600, 700]) {
    for (const s of ['latin', 'latin-ext', 'cyrillic']) {
      const b64 = readFileSync(join(dir, `inter-${s}-${w}-normal.woff2`)).toString('base64');
      faces.push(`@font-face{font-family:'InterFG';font-weight:${w};src:url(data:font/woff2;base64,${b64}) format('woff2');}`);
    }
  }
  return faces.join('\n');
}

/** Малює всі банери в сторінці браузера; повертає PNG (base64) і звіт про розміри шрифтів. */
async function render(page, jobs) {
  return page.evaluate(
    async ({ jobs, STYLE, RIGHT, ERASE }) => {
      await document.fonts.ready;
      await Promise.all([500, 600, 700].map((w) => document.fonts.load(`${w} 24px InterFG`, 'AaąłСсЇї·')));
      const img = document.getElementById('src');
      const W = 1024;
      const H = 500;
      const base = document.createElement('canvas');
      base.width = W;
      base.height = H;
      const bctx = base.getContext('2d');
      bctx.drawImage(img, 0, 0);
      const data = bctx.getImageData(0, 0, W, H);
      const d = data.data;
      const avg = (x, ys) => [0, 1, 2].map((c) => ys.reduce((s, y) => s + d[(y * W + x) * 4 + c], 0) / ys.length);
      for (let x = ERASE.x0; x < W; x++) {
        const top = avg(x, [124, 125, 126, 127, 128]);
        const bot = avg(x, [372, 373, 374, 375, 376]);
        for (let y = ERASE.y0; y <= ERASE.y1; y++) {
          const t = (y - ERASE.y0) / (ERASE.y1 - ERASE.y0);
          for (let c = 0; c < 3; c++) d[(y * W + x) * 4 + c] = Math.round(top[c] + (bot[c] - top[c]) * t);
        }
      }
      bctx.putImageData(data, 0, 0);

      const out = [];
      for (const job of jobs) {
        const c = document.createElement('canvas');
        c.width = W;
        c.height = H;
        const ctx = c.getContext('2d');
        ctx.drawImage(base, 0, 0);
        const report = [];
        const draw = (st, text, name) => {
          let size = st.size;
          ctx.letterSpacing = `${st.spacing ?? 0}px`;
          for (;;) {
            ctx.font = `${st.weight} ${size}px InterFG`;
            const m = ctx.measureText(text);
            const right = st.x + m.actualBoundingBoxRight;
            if (right <= RIGHT) {
              report.push({ name, size, right: Math.round(right) });
              break;
            }
            if (size <= (st.min ?? size)) throw new Error(`${job.code}: «${text}» не вміщається навіть ${size}px`);
            size = Math.round((size - 0.5) * 2) / 2;
          }
          ctx.fillStyle = st.color;
          ctx.fillText(text, st.x, st.y);
        };
        draw(STYLE.title, STYLE.title.text, 'title');
        draw(STYLE.line1, job.lines[0], 'line1');
        draw(STYLE.line2, `${job.lines[1][0]}  ·  ${job.lines[1][1]}`, 'line2');
        draw(STYLE.line3, job.lines[2], 'line3');
        out.push({ code: job.code, png: c.toDataURL('image/png').split(',')[1], report });
      }
      return out;
    },
    { jobs, STYLE, RIGHT, ERASE },
  );
}

/** Середнє відхилення (0–255 на канал) перемальованої польської версії від оригіналу. */
async function diffWithOriginal(page, pngB64) {
  return page.evaluate(async (b64) => {
    const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
    const a = document.getElementById('src');
    const b = await load(`data:image/png;base64,${b64}`);
    const get = (im) => { const c = document.createElement('canvas'); c.width = 1024; c.height = 500; const x = c.getContext('2d'); x.drawImage(im, 0, 0); return x.getImageData(0, 0, 1024, 500).data; };
    const da = get(a);
    const db = get(b);
    let sum = 0;
    let max = 0;
    for (let i = 0; i < da.length; i += 4) for (let c = 0; c < 3; c++) { const e = Math.abs(da[i + c] - db[i + c]); sum += e; if (e > max) max = e; }
    return { mean: +(sum / (1024 * 500 * 3)).toFixed(3), max };
  }, pngB64);
}

async function main() {
  const checkPl = process.argv.includes('--check-pl');
  const srcB64 = readFileSync(SRC).toString('base64');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>${fontFaces()}</style></head><body>
<img id="src" src="data:image/png;base64,${srcB64}"></body></html>`);
    await page.locator('#src').evaluate((el) => (el.complete ? null : new Promise((ok) => (el.onload = ok))));

    const jobs = Object.entries(TEXTS).map(([code, lines]) => ({ code, lines }));
    if (checkPl) jobs.push({ code: 'pl-check', lines: PL });
    const results = await render(page, jobs);

    const files = [];
    mkdirSync(join(OUT, 'pl-PL'), { recursive: true });
    const plFile = join(OUT, 'pl-PL', 'feature-graphic.png');
    copyFileSync(SRC, plFile);
    files.push(['pl-PL', plFile]);
    for (const r of results) {
      if (r.code === 'pl-check') {
        const diff = await diffWithOriginal(page, r.png);
        console.log(`перевірка: перемальована польська відрізняється від оригіналу в середньому на ${diff.mean} (макс. ${diff.max}) з 255`);
        writeFileSync(join(OUT, 'feature-graphic-pl-check.png'), Buffer.from(r.png, 'base64'));
        continue;
      }
      const dir = join(OUT, r.code);
      mkdirSync(dir, { recursive: true });
      const file = join(dir, 'feature-graphic.png');
      writeFileSync(file, Buffer.from(r.png, 'base64'));
      files.push([r.code, file]);
      console.log(`${r.code}: ${r.report.map((x) => `${x.name} ${x.size}px (до x=${x.right})`).join(', ')}`);
    }

    // Контактний лист: усі мови в колонку, з підписом мови.
    const rows = files
      .map(([code, f]) => `<div class="r"><p>${code}</p><img src="data:image/png;base64,${readFileSync(f).toString('base64')}"></div>`)
      .join('');
    const sheet = await browser.newPage({ viewport: { width: 1024 + 48, height: 600 } });
    await sheet.setContent(`<!DOCTYPE html><html><head><style>
body{margin:0;padding:24px;background:#e9e4d8;font:600 18px sans-serif;color:#333;width:1024px}
.r{margin-bottom:20px}.r p{margin:0 0 6px}img{display:block;width:1024px;height:500px;border-radius:8px}
</style></head><body>${rows}</body></html>`);
    await sheet.screenshot({ path: join(OUT, 'feature-graphics-sheet.png'), fullPage: true });

    for (const [, f] of files) {
      const kb = statSync(f).size / 1024;
      if (kb > 1024) throw new Error(`${f}: ${kb.toFixed(0)} КБ — більше 1 МБ`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
