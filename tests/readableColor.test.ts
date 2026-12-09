import test from 'node:test';
import assert from 'node:assert/strict';
import { readable } from '../src/domain/pdf.ts';
import { ACCENTS } from '../src/domain/constants.ts';
import { contrastRatio } from '../src/domain/color.ts';

test('readable: колір тексту на акценті має контраст ≥ 4,5 і не змінюється, якщо вже достатній (PDF-05/06)', () => {
  for (const fg of ['#E9EEF3', '#D5DDE6', '#EEF2F7', '#E6EAF0'])
    for (const [id, bg] of Object.entries(ACCENTS)) {
      const c = readable(fg, bg);
      assert.ok(contrastRatio(c, bg) >= 4.5, `${fg} на ${id}`);
      if (contrastRatio(fg, bg) >= 4.7) assert.equal(c, fg, `${fg} на ${id}: без змін`);
    }
  // сірий номер сторінки темнішає на білому і кремовому тлі
  assert.ok(contrastRatio(readable('#999999', '#FFFFFF', '#000000'), '#FFFFFF') >= 4.5);
  assert.ok(contrastRatio(readable('#999999', '#F7F2E8', '#000000'), '#F7F2E8') >= 4.5);
  assert.equal(readable('#FFFFFF', '#1F3A5F'), '#FFFFFF');
});
