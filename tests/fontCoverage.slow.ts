import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { FONT_COVERAGE } from '../src/domain/fontCoverage.ts';

const require = createRequire(import.meta.url);
const fontkit = require('@foliojs-fork/fontkit') as { create: (b: Buffer) => { characterSet: number[] } };
const vfsMod = require('pdfmake/build/vfs_fonts.js') as { pdfMake?: { vfs: Record<string, string> } } & Record<string, string>;
const vfs: Record<string, string> = vfsMod.pdfMake ? vfsMod.pdfMake.vfs : vfsMod;

test('FONT_COVERAGE збігається з гліфами Roboto у vfs_fonts.js (усі 4 накреслення)', () => {
  const table = new Set<number>();
  for (const r of FONT_COVERAGE) {
    if (typeof r === 'number') table.add(r);
    else for (let c = r[0]; c <= r[1]; c++) table.add(c);
  }
  for (const f of ['Roboto-Regular.ttf', 'Roboto-Medium.ttf', 'Roboto-Italic.ttf', 'Roboto-MediumItalic.ttf']) {
    const set = new Set(fontkit.create(Buffer.from(vfs[f]!, 'base64')).characterSet);
    assert.deepEqual([...set].sort((a, b) => a - b), [...table].sort((a, b) => a - b), f);
  }
});
