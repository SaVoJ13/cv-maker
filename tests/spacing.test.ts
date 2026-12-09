import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACK_MAX, buildPdfDocument, track } from '../src/domain/pdf.ts';
import { sampleCv } from '../src/domain/cvOps.ts';
import { TEMPLATES } from '../src/domain/templates.ts';
import { DOC_LANGS } from '../src/domain/lang.ts';

/** Усі вузли документа з розрядкою. */
function spaced(node: unknown, out: Array<{ cs: number; fs: number }> = []): Array<{ cs: number; fs: number }> {
  if (Array.isArray(node)) node.forEach((n) => spaced(n, out));
  else if (node && typeof node === 'object') {
    const o = node as Record<string, unknown>;
    if (typeof o.characterSpacing === 'number' && o.characterSpacing > 0) out.push({ cs: o.characterSpacing, fs: Number(o.fontSize) });
    Object.values(o).forEach((v) => spaced(v, out));
  }
  return out;
}

test('track: розрядка не більша за 6 % кегля, менша — без змін (PDF-10)', () => {
  assert.equal(track(1.2, 10.5), 0.63);
  assert.equal(track(3.5, 22), 1.32);
  assert.equal(track(0.3, 10), 0.3);
  assert.equal(track(0, 25), 0);
});

test('PDF-10: у жодному шаблоні розрядка не перевищує 6 % кегля (інакше заголовки копіюються як «P O D S U M…»)', () => {
  for (const tpl of TEMPLATES)
    for (const lang of DOC_LANGS) {
      const nodes = spaced(buildPdfDocument({ ...sampleCv(lang), tpl }).content);
      for (const n of nodes) {
        assert.ok(Number.isFinite(n.fs), `${tpl}/${lang}: кегль поруч із розрядкою`);
        assert.ok(n.cs <= n.fs * TRACK_MAX + 1e-9, `${tpl}/${lang}: ${n.cs} при ${n.fs} pt`);
      }
    }
});
