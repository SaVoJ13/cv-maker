import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SHARE_DIR, SHARE_MAX_AGE_MS, isLegacyShareFile, shareCachePath, staleFiles } from '../src/domain/shareCache.ts';

const H = 60 * 60 * 1000;

test('staleFiles: лише файли, старші за 24 год, крім щойно записаного', () => {
  const now = 1_800_000_000_000;
  const entries = [
    { name: 'CV_Anna.pdf', type: 'file' as const, mtime: now - 25 * H },
    { name: 'CV_Jan.pdf', type: 'file' as const, mtime: now - 2 * H },
    { name: 'CV_Old.pdf', type: 'file' as const, mtime: now - 48 * H },
    { name: 'sub', type: 'directory' as const, mtime: now - 99 * H },
    { name: 'bad.pdf', type: 'file' as const, mtime: Number.NaN },
    { name: 'future.pdf', type: 'file' as const, mtime: now + 5 * H },
  ];
  assert.deepEqual(staleFiles(entries, now), ['CV_Anna.pdf', 'CV_Old.pdf']);
  assert.deepEqual(staleFiles(entries, now, SHARE_MAX_AGE_MS, 'CV_Old.pdf'), ['CV_Anna.pdf']);
  assert.deepEqual(staleFiles(entries, now, H), ['CV_Anna.pdf', 'CV_Jan.pdf', 'CV_Old.pdf']);
});

test('isLegacyShareFile: лише наші старі файли в корені кешу', () => {
  for (const n of ['CV_Anna_Kowalska.pdf', 'CV.pdf', 'CV_cv.pdf', 'cv-maker-kopia-2026-12-01.json']) assert.ok(isLegacyShareFile(n), n);
  for (const n of ['WebView', 'org.chromium.android_webview', 'image_manager_disk_cache', 'other.pdf', 'CVX.pdf', 'backup.json']) assert.ok(!isLegacyShareFile(n), n);
});

test('шлях у кеші: share/<назва>, і саме цю папку відкриває FileProvider', () => {
  assert.equal(shareCachePath('CV_Anna.pdf'), 'share/CV_Anna.pdf');
  const xml = readFileSync('android/app/src/main/res/xml/file_paths.xml', 'utf8');
  assert.match(xml, new RegExp(`<cache-path name="share" path="${SHARE_DIR}/" />`));
  assert.doesNotMatch(xml, /external-path|files-path|root-path/);
});

test('«Відкрити» відкриває файл з тієї самої папки, куди його записано', () => {
  const actions = readFileSync('src/export/pdfActions.ts', 'utf8');
  assert.match(actions, /openCacheFile\(shareCachePath\(file\.fileName\)/);
  const share = readFileSync('src/export/nativeShare.ts', 'utf8');
  assert.match(share, /path: shareCachePath\(fileName\)/);
  assert.equal(share.match(/path: shareCachePath\(fileName\)/g)?.length, 2, 'і PDF, і текстова копія');
});
