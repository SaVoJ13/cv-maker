import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPdfDocument } from '../src/domain/pdf.ts';
import { sampleCv } from '../src/domain/cvOps.ts';
import { TEMPLATES } from '../src/domain/templates.ts';

test('клаузула з лінією — один неподільний блок у кінці документа (PDF-12), без клаузули — нічого', () => {
  for (const tpl of TEMPLATES) {
    const cv = { ...sampleCv('pl'), tpl };
    const content = buildPdfDocument(cv).content as Array<Record<string, unknown>>;
    const last = content.at(-1)!;
    assert.equal(last.unbreakable, true, tpl);
    const stack = last.stack as Array<Record<string, unknown>>;
    assert.equal(stack.length, 2, tpl);
    assert.ok('canvas' in stack[0]!, `${tpl}: спершу лінія`);
    assert.match(String(stack[1]!.text), /RODO/, `${tpl}: потім клаузула`);
    const none = buildPdfDocument({ ...cv, rodo: 'none' }).content as Array<Record<string, unknown>>;
    assert.ok(!JSON.stringify(none).includes('RODO'), `${tpl}: без клаузули`);
  }
});
