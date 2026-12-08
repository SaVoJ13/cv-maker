/**
 * Скріншоти для сторінки Google Play: 5 сцен для кожної мови магазину.
 *
 * Запуск (PowerShell, у корені проєкту):
 *   npm run build
 *   npx tsx scripts/store-screenshots.mjs            — усі мови
 *   npx tsx scripts/store-screenshots.mjs de-DE uk   — лише вибрані
 *
 * Результат: tmp/store-screenshots/<locale>/screenshot-01.png … screenshot-05.png (1080×1920) і contact-sheet.png.
 * Папка tmp/ не потрапляє в git.
 *
 * Як це працює:
 * - знімаємо production-збірку з dist/ (без кнопки розробника, без реклами й Pass) через `vite preview`;
 * - мову інтерфейсу задає мова «пристрою» (locale браузера): застосунок визначає її сам, як на телефоні;
 *   мова документа для нових CV — та сама, для української інтерфейсу — польська (так у коді, defaultDocLang);
 * - дані лише вигадані: порожній стан + вбудовані приклади CV (src/domain/sampleData.ts), фото — стандартний силует;
 * - темна тема — через системну тему браузера (prefers-color-scheme), як на телефоні з темною темою;
 * - кожен знімок перевіряється: у тексті екрана немає рядків реклами/Pass/цін/кнопки розробника,
 *   заголовок над екраном уміщається у дві лінії й не виходить за межі.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { MESSAGES } from '../src/domain/i18n/index.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'tmp', 'store-screenshots');
const PORT = 4179;
const BASE = `http://localhost:${PORT}/`;

/** Мови магазину: код Play → мова браузера, мова інтерфейсу застосунку, підписи 5 сцен. */
const LOCALES = {
  'pl-PL': {
    browser: 'pl-PL',
    ui: 'pl',
    captions: [
      'Wybierz szablon, uzupełnij dane i pobierz PDF',
      'Szablony i 12 kolorów akcentu',
      'Szablony na różne stanowiska',
      'Jasny i ciemny motyw',
      'Kopia zapasowa Twoich CV',
    ],
  },
  'en-US': {
    browser: 'en-US',
    ui: 'en',
    captions: [
      'Choose a template, fill in your details and download a PDF',
      'Templates and 12 accent colors',
      'Templates for different jobs',
      'Light and dark theme',
      'Back up your CVs',
    ],
  },
  'es-ES': {
    browser: 'es-ES',
    ui: 'es',
    captions: [
      'Elige una plantilla, completa tus datos y descarga el PDF',
      'Plantillas y 12 colores de acento',
      'Plantillas para distintos puestos',
      'Tema claro y oscuro',
      'Copia de seguridad de tus CV',
    ],
  },
  'it-IT': {
    browser: 'it-IT',
    ui: 'it',
    captions: [
      'Scegli un modello, inserisci i dati e scarica il PDF',
      'Modelli e 12 colori d’accento',
      'Modelli per lavori diversi',
      'Tema chiaro e scuro',
      'Backup dei tuoi CV',
    ],
  },
  'de-DE': {
    browser: 'de-DE',
    ui: 'de',
    captions: [
      'Vorlage wählen, Daten eintragen, PDF herunterladen',
      'Vorlagen und 12 Akzentfarben',
      'Vorlagen für verschiedene Berufe',
      'Helles und dunkles Design',
      'Sicherung deiner Lebensläufe',
    ],
  },
  'ru-RU': {
    browser: 'ru-RU',
    ui: 'ru',
    captions: [
      'Выберите шаблон, заполните данные и скачайте PDF',
      'Шаблоны и 12 акцентных цветов',
      'Шаблоны для разных профессий',
      'Светлая и тёмная тема',
      'Резервная копия ваших резюме',
    ],
  },
  uk: {
    browser: 'uk-UA',
    ui: 'uk',
    captions: [
      'Оберіть шаблон, заповніть дані й завантажте PDF',
      'Шаблони і 12 кольорів акценту',
      'Шаблони для різних професій',
      'Світла й темна тема',
      'Резервна копія ваших CV',
    ],
  },
};

/** Екран застосунку в CSS-пікселях; на знімку він удвічі більший (760×1500 у кадрі 1080×1920). */
const APP_W = 380;
const APP_H = 750;
const SCALE = 2;

/** Ключі перекладів, яких не має бути на жодному знімку: реклама, згоди на рекламу, Pass, покупки. */
const FORBIDDEN_KEY = /^(gate|pass|ads|set_ads|pdf_hint)(_|$)/;
/** Прямі ознаки заборонених речей у будь-якій мові. */
const FORBIDDEN_TEXT = [/\bPass\b/, /Resetuj/, /(?<!\p{L})zł(?!\p{L})/u, /€/, /\bPLN\b/, /\$\s?\d/, /\bUSD\b/, /AdMob/i];

/** Рядки, що є лише в рекламі/Pass: рядок, який має і звичайний ключ (напр. «Pobierz PDF»), не вважаємо ознакою. */
function forbiddenStrings(ui) {
  const all = Object.entries(MESSAGES[ui]).filter(([, v]) => typeof v === 'string');
  const normal = new Set(all.filter(([k]) => !FORBIDDEN_KEY.test(k)).map(([, v]) => v.trim()));
  return all
    .filter(([k, v]) => FORBIDDEN_KEY.test(k) && v.trim().length >= 6 && !normal.has(v.trim()))
    .map(([, v]) => v.trim());
}

async function checkClean(page, ui, where) {
  const text = await page.evaluate(() => document.body.innerText);
  const problems = [];
  for (const s of forbiddenStrings(ui)) if (text.includes(s)) problems.push(`рядок «${s}»`);
  for (const re of FORBIDDEN_TEXT) if (re.test(text)) problems.push(`збіг ${re}`);
  const lock = await page.locator('[data-icon="lock"], .lock, .gate').count();
  if (lock) problems.push('замок/ворота на екрані');
  if (problems.length) throw new Error(`${where}: ${problems.join('; ')}`);
}

/* ---------- сцени ---------- */

async function freshPage(browser, cfg, dark) {
  const ctx = await browser.newContext({
    viewport: { width: APP_W, height: APP_H },
    deviceScaleFactor: SCALE,
    locale: cfg.browser,
    colorScheme: dark ? 'dark' : 'light',
    isMobile: true,
    hasTouch: true,
  });
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const lang = await page.evaluate(() => document.documentElement.lang);
  if (lang !== cfg.ui) throw new Error(`мова інтерфейсу ${lang}, очікувалась ${cfg.ui}`);
  return { ctx, page };
}

async function settle(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(700);
}

async function openPicker(page) {
  await page.locator('nav.nav .nav-new').click();
  await page.locator('.pickgrid .pickcard').first().waitFor();
}

/** Прокручує галерею так, щоб вибрана картка була по центру. */
async function centerCard(page, tpl) {
  const card = page.locator(`.pickcard[data-tpl="${tpl}"]`);
  await card.click();
  await card.evaluate((el) => el.scrollIntoView({ inline: 'center', block: 'nearest' }));
}

/** Прокручує екран так, щоб елемент стояв одразу під верхньою панеллю застосунку. */
async function scrollUnderBar(page, selector, gap = 12) {
  await page.locator(selector).first().evaluate((el, gap) => {
    const bar = document.querySelector('.appbar');
    el.style.scrollMarginTop = `${(bar ? bar.getBoundingClientRect().height : 0) + gap}px`;
    el.scrollIntoView({ block: 'start' });
  }, gap);
}

const SCENES = [
  // 1. Головний екран (світла тема): «створіть перше CV», три кроки.
  { dark: false, run: async () => {} },
  // 2. Вибір шаблону: заголовок, 12 кольорів, фільтр «З фото», вибраний шаблон із фото.
  {
    dark: false,
    run: async (page) => {
      await openPicker(page);
      await page.locator('.pick-controls .seg button').nth(2).click();
      await centerCard(page, 'modern');
      await page.locator('.pickgrid').evaluate((el) => (el.scrollLeft = 0));
      await scrollUnderBar(page, '#pick-title');
    },
  },
  // 3. Галерея: шаблон «Водій» (з фото й блоком прав водія).
  {
    dark: false,
    run: async (page) => {
      await openPicker(page);
      await centerCard(page, 'driver');
      await scrollUnderBar(page, '.pick-controls .seg', -6);
    },
  },
  // 4. Головний екран у темній темі.
  { dark: true, run: async () => {} },
  // 5. Налаштування в темній темі: тема й резервна копія.
  {
    dark: true,
    run: async (page) => {
      await page.locator('nav.nav .nav-item').last().click();
      await page.locator('#set-theme').waitFor();
      // Сторінка налаштувань коротка: додаємо порожнє місце внизу (його закриває нижня панель),
      // щоб «Тема» могла стати одразу під верхню панель, а «Резервна копія» — повністю над нижньою.
      await page.addStyleTag({ content: '#main{padding-bottom:420px !important}' });
      await scrollUnderBar(page, '#set-theme', 24);
    },
  },
];

/* ---------- кадр із заголовком ---------- */

/** Файл як data: URL — сторінка з setContent не має доступу до file://. */
function dataUrl(file, mime) {
  return `data:${mime};base64,${readFileSync(file).toString('base64')}`;
}

function fontFaces() {
  const dir = join(ROOT, 'node_modules', '@fontsource', 'inter', 'files');
  return ['latin', 'latin-ext', 'cyrillic']
    .map((s) => {
      const url = dataUrl(join(dir, `inter-${s}-700-normal.woff2`), 'font/woff2');
      return `@font-face{font-family:'InterStore';font-weight:700;src:url('${url}') format('woff2');}`;
    })
    .join('\n');
}

function frameHtml(caption, shotUrl, dark) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
${fontFaces()}
html,body{margin:0;width:1080px;height:1920px;overflow:hidden}
body{background:radial-gradient(1200px 900px at 95% 0%,#2a8a72 0%,rgba(42,138,114,0) 60%),linear-gradient(170deg,#127a62 0%,#0d6553 45%,#09503f 100%);
font-family:'InterStore',sans-serif;}
#cap{position:absolute;left:80px;right:80px;top:110px;height:200px;display:flex;align-items:center;justify-content:center;
text-align:center;color:#f6f1e4;font-weight:700;letter-spacing:-1.5px;line-height:1.08;}
#cap span{display:block;max-width:920px;text-wrap:balance}
#phone{position:absolute;left:158px;top:350px;width:764px;height:1504px;border-radius:58px;overflow:hidden;
box-shadow:0 30px 80px rgba(0,0,0,.35),0 0 0 2px ${dark ? '#2c6b5c' : '#0b4b3d'};background:${dark ? '#1b1714' : '#f4efe2'}}
#phone img{position:absolute;left:2px;top:2px;width:760px;height:1500px;display:block}
</style></head><body>
<div id="cap"><span id="t">${caption.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span></div>
<div id="phone"><img src="${shotUrl}"></div>
</body></html>`;
}

/** Найбільший розмір шрифту (від 78 до 52 px), за якого заголовок уміщається у дві лінії й у ширину. */
async function fitCaption(page) {
  return page.evaluate(() => {
    const el = document.getElementById('t');
    for (let size = 78; size >= 52; size -= 2) {
      el.style.fontSize = `${size}px`;
      const lh = size * 1.08;
      const lines = Math.round(el.getBoundingClientRect().height / lh);
      const fits = el.scrollWidth <= 920 && lines <= 2 && el.getBoundingClientRect().height <= 200;
      if (fits) return { size, lines };
    }
    return null;
  });
}

/* ---------- контактний лист ---------- */

function sheetHtml(files) {
  const imgs = files.map((f) => `<img src="${dataUrl(f, 'image/png')}">`).join('');
  return `<!DOCTYPE html><html><head><style>
html,body{margin:0;background:#e9e4d8}
.row{display:flex;gap:24px;padding:24px}
img{width:360px;height:640px;display:block;border-radius:12px;box-shadow:0 4px 14px rgba(0,0,0,.18)}
</style></head><body><div class="row">${imgs}</div></body></html>`;
}

/* ---------- головне ---------- */

function startServer() {
  if (!existsSync(join(ROOT, 'dist', 'index.html'))) throw new Error('Немає dist/: спершу виконайте npm run build');
  const child = spawn(process.execPath, [join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--port', String(PORT), '--strictPort'], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return new Promise((ok, fail) => {
    const t = setTimeout(() => fail(new Error('vite preview не запустився')), 20000);
    child.stdout.on('data', (d) => {
      if (String(d).includes(String(PORT))) {
        clearTimeout(t);
        ok(child);
      }
    });
    child.on('exit', (c) => fail(new Error(`vite preview завершився з кодом ${c}`)));
  });
}

async function main() {
  const wanted = process.argv.slice(2);
  const codes = wanted.length ? wanted : Object.keys(LOCALES);
  for (const c of codes) if (!LOCALES[c]) throw new Error(`Невідома мова: ${c}`);

  const server = await startServer();
  const browser = await chromium.launch();
  const report = [];
  try {
    for (const code of codes) {
      const cfg = LOCALES[code];
      const dir = join(OUT, code);
      mkdirSync(dir, { recursive: true });
      const files = [];
      for (let i = 0; i < SCENES.length; i++) {
        const scene = SCENES[i];
        const { ctx, page } = await freshPage(browser, cfg, scene.dark);
        await scene.run(page);
        await settle(page);
        await checkClean(page, cfg.ui, `${code} сцена ${i + 1}`);
        const raw = join(dir, `.raw-${i + 1}.png`);
        await page.screenshot({ path: raw });
        await ctx.close();

        const fctx = await browser.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
        const fpage = await fctx.newPage();
        await fpage.setContent(frameHtml(cfg.captions[i], dataUrl(raw, 'image/png'), scene.dark), { waitUntil: 'load' });
        await fpage.evaluate(() => document.fonts.ready);
        const fit = await fitCaption(fpage);
        if (!fit) throw new Error(`${code} сцена ${i + 1}: заголовок не вміщається`);
        const file = join(dir, `screenshot-0${i + 1}.png`);
        await fpage.screenshot({ path: file });
        await fctx.close();
        rmSync(raw);
        files.push(file);
        report.push(`${code} ${i + 1}: шрифт ${fit.size}px, рядків ${fit.lines} — ${cfg.captions[i]}`);
      }
      const sctx = await browser.newContext({ viewport: { width: 5 * 360 + 6 * 24, height: 640 + 48 } });
      const spage = await sctx.newPage();
      await spage.setContent(sheetHtml(files), { waitUntil: 'load' });
      await spage.screenshot({ path: join(dir, 'contact-sheet.png') });
      await sctx.close();
    }
  } finally {
    await browser.close();
    server.kill();
  }
  console.log(report.join('\n'));
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
