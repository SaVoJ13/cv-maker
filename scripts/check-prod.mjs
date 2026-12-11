// Перевірка виробничих збірок: у профілях closed і production не має бути інструментів розробника.
// Збирає кожен профіль у тимчасову папку, шукає знаки в усіх файлах і завершується з кодом 1 при збігу.
// Додатково перевіряє конфігурацію монетизації для профілю: production провалюється при testAds:true,
// closed дозволяє testAds:true. Код 1 = для публікації збірка НЕ готова.
// Запуск: `check-prod.mjs` (обидва профілі), `check-prod.mjs closed`, `check-prod.mjs production`;
// прапорець `--android` додатково перевіряє те, що справді піде в застосунок: android/app/src/main/assets/public
// (його створює `npm run android:sync:closed` / `android:sync`).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { MONETIZATION } from '../src/monetization/config.ts';
import { configProblems } from '../src/monetization/profile.ts';

/** Знаки, яких немає у closed і production (кнопка скидання, заглушки billing і реклам). */
export const FORBIDDEN = [
  ['CVMAKER_DEV_RESET_BUTTON_DEV_ONLY', 'кнопка розробника «Resetuj Pass i reklamy»'],
  ['Resetuj Pass i reklamy', 'підпис кнопки розробника'],
  ['CVMAKER_STUB_BILLING_DEV_ONLY', 'заглушка billing'],
  ['CVMAKER_STUB_ADS_DEV_ONLY', 'симулятор реклам'],
];

export function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

export function findForbidden(files, read = (p) => readFileSync(p, 'utf8')) {
  const hits = [];
  for (const f of files) {
    const text = read(f);
    for (const [mark, what] of FORBIDDEN) if (text.includes(mark)) hits.push({ file: f, mark, what });
  }
  return hits;
}

/** Прапорці монетизації, які зібрані у JS (мініфікований код пише true/false як !0/!1). */
export const FLAG_KEYS = ['gatingEnabled', 'adsEnabled', 'testAds'];

export function parseFlag(v) {
  return v === '!0' || v === 'true';
}

/** Знаходить значення прапорців у тексті зібраного JS; ключ без збігу не потрапляє в результат. */
export function findFlags(text) {
  const out = {};
  for (const key of FLAG_KEYS) {
    const m = new RegExp(`${key}:(!0|!1|true|false)`).exec(text);
    if (m) out[key] = parseFlag(m[1]);
  }
  return out;
}

/**
 * Порівнює прапорці, зібрані у файлах Android, із src/monetization/config.ts.
 * Так видно застарілі файли: наприклад, після `android:sync` (testAds:false) зібрали тестову збірку без `android:sync:closed`.
 * Повертає список проблем українською; порожній список = усе збігається.
 */
export function flagProblems(files, expected, read = (p) => readFileSync(p, 'utf8')) {
  const seen = {};
  for (const f of files) {
    if (!f.endsWith('.js')) continue;
    Object.assign(seen, findFlags(read(f)));
  }
  const problems = [];
  for (const key of FLAG_KEYS) {
    if (!(key in seen)) problems.push(`у файлах Android не знайдено прапорець ${key}`);
    else if (seen[key] !== expected[key]) problems.push(`у файлах Android ${key}: ${seen[key]}, а в конфігурації ${expected[key]}. Файли застарілі: виконайте npm run android:sync:closed (або android:sync для магазину) і зберіть .aab знову`);
  }
  return problems;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const vite = join('node_modules', 'vite', 'bin', 'vite.js');
  const args = process.argv.slice(2);
  const modes = args.filter((a) => a === 'closed' || a === 'production');
  const profiles = modes.length ? modes : ['closed', 'production'];
  let failed = false;
  console.log(`testAds зараз: ${MONETIZATION.testAds}; adsEnabled: ${MONETIZATION.adsEnabled}; gatingEnabled: ${MONETIZATION.gatingEnabled}`);
  for (const mode of profiles) {
    const out = mkdtempSync(join(tmpdir(), `cvmaker-${mode}-`));
    try {
      const r = spawnSync(process.execPath, [vite, 'build', '--mode', mode, '--outDir', out, '--emptyOutDir'], { stdio: 'pipe' });
      if (r.status !== 0) {
        console.error(`✗ збірка ${mode} не вдалась\n${r.stderr}${r.stdout}`);
        failed = true;
        continue;
      }
      const hits = findForbidden(walk(out));
      const cfg = configProblems(mode, MONETIZATION);
      for (const p of cfg) console.error(`✗ ${mode}: конфігурація: ${p}`);
      if (cfg.length) failed = true;
      for (const h of hits) console.error(`✗ ${mode}: знайдено «${h.mark}» (${h.what}) у ${h.file}`);
      if (hits.length) failed = true;
      else console.log(`✓ ${mode}: інструментів розробника і заглушок у збірці немає`);
      if (!cfg.length) console.log(`✓ ${mode}: конфігурація монетизації відповідає профілю`);
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  }
  if (args.includes('--android')) {
    const dir = join('android', 'app', 'src', 'main', 'assets', 'public');
    if (!existsSync(dir)) {
      console.error('✗ android: немає ' + dir + ' — спершу виконайте npm run android:sync:closed');
      failed = true;
    } else {
      const hits = findForbidden(walk(dir));
      for (const h of hits) console.error('✗ android: знайдено «' + h.mark + '» (' + h.what + ') у ' + h.file);
      if (hits.length) failed = true;
      else console.log('✓ android: у файлах застосунку (assets/public) заглушок і кнопки розробника немає');
      const flags = flagProblems(walk(dir), MONETIZATION);
      for (const p of flags) console.error('✗ android: ' + p);
      if (flags.length) failed = true;
      else console.log('✓ android: прапорці монетизації у файлах застосунку збігаються з конфігурацією');
    }
  }
  process.exit(failed ? 1 : 0);
}
