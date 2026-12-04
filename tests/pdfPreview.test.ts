import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  EAGER_PAGES,
  MAX_CANVAS_PIXELS,
  MAX_DPR,
  PREVIEW_START,
  PREVIEW_ZOOM_MAX,
  PREVIEW_ZOOM_MIN,
  canvasPlan,
  clampZoom,
  eagerPageCount,
  exportStep,
  lowMemory,
  maxDprFor,
  previewReducer,
  type PreviewEvent,
  type PreviewState,
} from '../src/domain/pdfPreview.ts';
import { ADS_PER_EXPORT, canExport, consumeReward, FREE_ACCESS, grantPass, grantReward, recordAd1 } from '../src/domain/access.ts';
import { PdfStageError, isNoAppError } from '../src/export/errors.ts';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const run = (events: PreviewEvent[], from: PreviewState = PREVIEW_START) => events.reduce(previewReducer, from);
const A4 = { w: 595.28, h: 841.89 };

/* ---------- ворота: перегляд лише після проходження ---------- */

test('exportStep: без переглянутих реклам — спершу ворота, PDF не створюється', () => {
  const now = 1_000_000;
  const fresh = canExport(FREE_ACCESS, now, { gatingEnabled: true });
  assert.equal(fresh.adsRequired, ADS_PER_EXPORT);
  assert.deepEqual(exportStep(fresh), { kind: 'gate' });
  const half = canExport(recordAd1(FREE_ACCESS, now), now, { gatingEnabled: true });
  assert.deepEqual(exportStep(half), { kind: 'gate' });
});

test('exportStep: нагорода за рекламу — експорт із витратою нагороди; Pass і вимкнені ворота — без', () => {
  const now = 1_000_000;
  const rewarded = canExport(grantReward(FREE_ACCESS, now), now, { gatingEnabled: true });
  assert.deepEqual(exportStep(rewarded), { kind: 'export', useCredit: true });
  const pass = canExport(grantPass(FREE_ACCESS, now, 30, ['order-1']), now, { gatingEnabled: true });
  assert.deepEqual(exportStep(pass), { kind: 'export', useCredit: false });
  assert.deepEqual(exportStep(canExport(FREE_ACCESS, now, { gatingEnabled: false })), { kind: 'export', useCredit: false });
  // після використання нагороди знову потрібні реклами
  const used = consumeReward(grantReward(FREE_ACCESS, now));
  assert.deepEqual(exportStep(canExport(used, now, { gatingEnabled: true })), { kind: 'gate' });
});

test('Editor: екран перегляду відкривається лише з готовим файлом після downloadPdf, а не з воріт', () => {
  const src = read('src/components/Editor.tsx');
  const setCalls = src.match(/setExported\(/g) ?? [];
  // одне присвоєння файлу (після успішного збереження) + оголошення closePreview
  assert.equal(setCalls.length, 2, 'setExported викликається лише в runExport і при закритті');
  const run = src.slice(src.indexOf('const runExport'), src.indexOf('const exportPdf'));
  assert.ok(run.indexOf('await downloadPdf(cv)') < run.indexOf('setExported(file)'), 'перегляд після збереження');
  assert.ok(run.indexOf('gate.consume()') < run.indexOf('setExported(file)'), 'нагорода витрачається до показу');
  assert.match(src.slice(src.indexOf('const exportPdf')), /exportStep\(decision\)/);
  assert.doesNotMatch(src, /useSavedFile|showSaved/, 'старе вікно «Збережено» для PDF замінено переглядом');
});

/* ---------- стани екрана ---------- */

test('previewReducer: завантаження → сторінки; скелетон до першої намальованої сторінки', () => {
  let s = run([{ type: 'loaded', pages: 3 }]);
  assert.equal(s.view, 'loading');
  assert.equal(s.pages, 3);
  s = run([{ type: 'pageRendered' }], s);
  assert.equal(s.view, 'ready');
  s = run([{ type: 'pageRendered' }, { type: 'pageRendered' }, { type: 'pageRendered' }, { type: 'pageRendered' }], s);
  assert.equal(s.rendered, 3, 'не більше, ніж сторінок');
});

test('previewReducer: pageRendered до loaded нічого не змінює; 0 сторінок — запасний варіант', () => {
  assert.deepEqual(run([{ type: 'pageRendered' }]), PREVIEW_START);
  const s = run([{ type: 'loaded', pages: 0 }]);
  assert.equal(s.view, 'fallback');
  assert.equal(s.reason, 'render');
});

test('previewReducer: запасний варіант остаточний (пізні події його не скасовують)', () => {
  for (const reason of ['memory', 'engine', 'render'] as const) {
    const s = run([{ type: 'loaded', pages: 2 }, { type: 'failed', reason }, { type: 'pageRendered' }, { type: 'loaded', pages: 2 }]);
    assert.equal(s.view, 'fallback');
    assert.equal(s.reason, reason);
  }
  // збій уже після першої сторінки теж веде до запасного екрана
  assert.equal(run([{ type: 'loaded', pages: 2 }, { type: 'pageRendered' }, { type: 'failed', reason: 'render' }]).view, 'fallback');
});

/* ---------- пам'ять ---------- */

test('lowMemory / maxDprFor: < 1 ГБ — без pdf.js, 1 ГБ — DPR 1, невідомо — як звичайний телефон', () => {
  assert.equal(lowMemory(0.5), true);
  assert.equal(lowMemory(0.25), true);
  assert.equal(lowMemory(1), false);
  assert.equal(lowMemory(undefined), false);
  assert.equal(lowMemory(0), false);
  assert.equal(maxDprFor(1), 1);
  assert.equal(maxDprFor(4), MAX_DPR);
  assert.equal(maxDprFor(undefined), MAX_DPR);
});

test('canvasPlan: щільність не більше 2, пропорції A4, масштаб для pdf.js', () => {
  const p = canvasPlan(360, A4.w, A4.h, 3.5);
  assert.equal(p.cssWidth, 360);
  assert.equal(p.cssHeight, Math.round(360 * (A4.h / A4.w)));
  assert.equal(p.pxWidth, 720, 'DPR 3,5 обмежено до 2');
  assert.ok(Math.abs(p.scale - 720 / A4.w) < 1e-9);
  assert.equal(canvasPlan(360, A4.w, A4.h, 1).pxWidth, 360);
  assert.equal(canvasPlan(360, A4.w, A4.h, 3, 1).pxWidth, 360, 'слабкий телефон: DPR 1');
  // некоректний DPR — як 1
  assert.equal(canvasPlan(300, A4.w, A4.h, Number.NaN).pxWidth, 300);
  assert.equal(canvasPlan(300, A4.w, A4.h, 0).pxWidth, 300);
});

test('canvasPlan: великий масштаб не перевищує ліміт пікселів одного полотна', () => {
  const p = canvasPlan(2400, A4.w, A4.h, 2);
  assert.ok(p.pxWidth * p.pxHeight <= MAX_CANVAS_PIXELS, `${p.pxWidth}×${p.pxHeight}`);
  assert.equal(p.cssWidth, 2400, 'на екрані розмір той самий, лише растр менший');
  const tiny = canvasPlan(0, A4.w, A4.h, 2);
  assert.ok(tiny.pxWidth >= 1 && tiny.pxHeight >= 1);
});

test('eagerPageCount і clampZoom: 1–4 сторінки одразу, решта ліниво; масштаб у межах', () => {
  assert.equal(eagerPageCount(1), 1);
  assert.equal(eagerPageCount(3), 3);
  assert.equal(eagerPageCount(9), EAGER_PAGES);
  assert.equal(eagerPageCount(0), 0);
  assert.equal(clampZoom(0.2), PREVIEW_ZOOM_MIN);
  assert.equal(clampZoom(9), PREVIEW_ZOOM_MAX);
  assert.equal(clampZoom(1.234), 1.23);
  assert.equal(clampZoom(Number.NaN), PREVIEW_ZOOM_MIN);
});

/* ---------- «Відкрити в PDF-програмі» ---------- */

test('isNoAppError: код NO_APP із нативного плагіна, також усередині PdfStageError', () => {
  assert.equal(isNoAppError({ code: 'NO_APP', message: 'No app can open this file' }), true);
  assert.equal(isNoAppError(new PdfStageError('save', { code: 'NO_APP' })), true);
  assert.equal(isNoAppError({ code: 'UNIMPLEMENTED' }), false);
  assert.equal(isNoAppError(new Error('x')), false);
  assert.equal(isNoAppError(null), false);
});

test('SaveFilePlugin.open: FileProvider, лише кеш, ACTION_VIEW; маніфест без нових дозволів і <queries>', () => {
  const java = read('native/SaveFilePlugin.java.tpl');
  assert.match(java, /public void open\(PluginCall call\)/);
  assert.match(java, /FileProvider\.getUriForFile/);
  assert.match(java, /\.fileprovider"/);
  assert.match(java, /getCacheDir\(\)/);
  assert.match(java, /FLAG_GRANT_READ_URI_PERMISSION/);
  assert.match(java, /"NO_APP"/);
  const paths = read('android/app/src/main/res/xml/file_paths.xml');
  // з 1.0.5 FileProvider відкриває лише папку share/ у кеші (аудит PDF-09)
  assert.deepEqual([...paths.matchAll(/<([a-z-]+-path) name="[^"]+" path="([^"]*)"/g)].map((m) => `${m[1]} ${m[2]}`), ['cache-path share/']);
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  assert.match(manifest, /android:authorities="\$\{applicationId\}\.fileprovider"/);
  assert.doesNotMatch(manifest, /<queries/);
  const perms = [...manifest.matchAll(/<uses-permission android:name="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(perms, ['android.permission.INTERNET']);
});

test('pdf.js підвантажується лише динамічно (не в основному бандлі)', () => {
  const preview = read('src/components/PdfPreview.tsx');
  // лише «import type» (стирається при збірці), без звичайного статичного імпорту
  assert.doesNotMatch(preview, /^import \{[^}]*\} from '\.\.\/export\/pdfRender'/m);
  assert.match(preview, /^import type \{ PdfDoc \} from '\.\.\/export\/pdfRender'/m);
  assert.match(preview, /import\('\.\.\/export\/pdfRender'\)/);
  for (const f of ['src/components/Editor.tsx', 'src/App.tsx', 'src/main.tsx', 'src/export/exportPdf.ts', 'src/export/pdfActions.ts'])
    assert.doesNotMatch(read(f), /pdfjs-dist/, f);
  const render = read('src/export/pdfRender.ts');
  assert.match(render, /pdf\.worker\.min\.mjs\?url/);
  assert.match(render, /data: bytes\.slice\(\)/, 'pdf.js отримує копію байтів (оригінал потрібен для «Поділитися»)');
});
