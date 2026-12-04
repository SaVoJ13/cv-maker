/**
 * Аудит C1 і D1 (частина, яку можна перевірити в Node):
 * - «Відкрити» і «Поділитися» (веб-гілка pdfActions) віддають рівно ті байти, що показує перегляд (SHA-256);
 * - нативна гілка передає байти через base64 (bytesToBase64): перевіряємо, що декодування дає той самий SHA-256;
 * - pdf.js отримує копію і не псує оригінальний буфер;
 * - назви файлів pdfFileName для різних імен.
 * Нативний код Android (SaveFile.save/open) у Node не запускається: див. ручний чек-лист у docs/audit-pdf-1.0.4.md.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { openPdf, sharePdf } from '../../src/export/pdfActions.ts';
import { bytesToBase64 } from '../../src/export/base64.ts';
import { pdfFileName } from '../../src/domain/pdf.ts';
import { fixture } from './fixtures.ts';
import { analyze, pdfBytes, sha256 } from './lib.ts';

const g = globalThis as unknown as Record<string, unknown>;

test('C1 ті самі байти: перегляд = «Відкрити» = «Поділитися» (веб) = base64 для Android', async () => {
  for (const fx of ['minimal', 'large'] as const) {
    const bytes = await pdfBytes(fixture(fx, 'pl', 'classic'));
    const want = sha256(bytes);
    const file = { fileName: pdfFileName(fixture(fx, 'pl', 'classic')), bytes, destination: 'browser' as const };

    // перегляд: pdf.js отримує копію; оригінал після відкриття не змінюється
    await analyze(bytes.slice());
    assert.equal(sha256(file.bytes), want, `${fx}: оригінальні байти змінились після pdf.js`);

    // «Відкрити» (веб): blob у новій вкладці
    const blobs: Blob[] = [];
    const origCreate = URL.createObjectURL;
    URL.createObjectURL = ((b: Blob) => (blobs.push(b), 'blob:audit')) as typeof URL.createObjectURL;
    g.window = { open: () => ({ opener: 1 }) };
    // openPdf відкладає revokeObjectURL на 60 с; підміняємо таймер, щоб тест не чекав хвилину
    const origTimeout = globalThis.setTimeout;
    globalThis.setTimeout = ((fn: () => void) => (fn(), 0)) as unknown as typeof setTimeout;
    URL.revokeObjectURL = () => {};
    try {
      assert.equal(await openPdf(file), 'opened');
    } finally {
      URL.createObjectURL = origCreate;
      globalThis.setTimeout = origTimeout;
    }
    assert.equal(blobs.length, 1);
    assert.equal(blobs[0]!.type, 'application/pdf', 'MIME для «Відкрити»');
    assert.equal(sha256(new Uint8Array(await blobs[0]!.arrayBuffer())), want, `${fx}: «Відкрити» віддає інші байти`);

    // «Поділитися» (веб): navigator.share з файлом
    const shared: File[] = [];
    const nav = { canShare: () => true, share: async (d: { files: File[] }) => void shared.push(...d.files) };
    Object.defineProperty(globalThis, 'navigator', { value: nav, configurable: true });
    await sharePdf(file);
    assert.equal(shared.length, 1);
    assert.equal(shared[0]!.type, 'application/pdf', 'MIME для «Поділитися»');
    assert.equal(shared[0]!.name, file.fileName);
    assert.equal(sha256(new Uint8Array(await shared[0]!.arrayBuffer())), want, `${fx}: «Поділитися» віддає інші байти`);

    // Android: SaveFile.save / Filesystem.writeFile отримують base64 тих самих байтів
    const back = new Uint8Array(Buffer.from(bytesToBase64(bytes), 'base64'));
    assert.equal(sha256(back), want, `${fx}: base64 для Android псує байти`);
  }
});

test('D1 назви файлів pdfFileName: що отримає користувач', () => {
  const name = (n: string) => pdfFileName({ name: '', data: { basics: { name: n } } } as never);
  const cases: [string, string][] = [
    ['Anna Kowalska', 'CV_Anna_Kowalska.pdf'],
    ['Żaneta Gęślą-Łuczak', 'CV_Zaneta_Gesla_Luczak.pdf'],
    ['Jürgen Weiß', name('Jürgen Weiß')],
    ['Анна Смирнова', name('Анна Смирнова')],
    ['Олена Їжакевич', name('Олена Їжакевич')],
    ['a/b\c:d*e?f"g<h>i|j', name('a/b\c:d*e?f"g<h>i|j')],
    ['x'.repeat(120), name('x'.repeat(120))],
  ];
  const rows = cases.map(([n, got]) => {
    const out = name(n);
    assert.equal(out, got);
    assert.match(out, /^CV_[A-Za-z0-9_]+\.pdf$/, `«${n}»: недозволені символи в назві ${out}`);
    return `${n.slice(0, 30)} → ${out} (${out.length} симв.)`;
  });
  console.log(rows.join('\n'));
  // фіксуємо поточну поведінку (див. звіт, дефект про кирилицю й довжину)
  assert.equal(name('Анна Смирнова'), 'CV_cv.pdf');
  assert.equal(name('Jürgen Weiß'), 'CV_Jurgen_Wei.pdf');
  assert.equal(name('x'.repeat(120)).length, 127);
});
