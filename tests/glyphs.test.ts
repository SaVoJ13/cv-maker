import test from 'node:test';
import assert from 'node:assert/strict';
import { hasMissingGlyphs, printable, printableCv } from '../src/domain/glyphs.ts';
import { sampleCv } from '../src/domain/cvOps.ts';
import { buildPdfDocument } from '../src/domain/pdf.ts';

test('printable: емодзі прибираються акуратно (без зайвих пробілів перед комою)', () => {
  assert.equal(printable('Bieganie 🏃, Fotografia 📷, Kawa ☕'), 'Bieganie, Fotografia, Kawa');
  assert.equal(printable('🚀 Start'), 'Start');
  assert.equal(printable('Team 👩‍💻 lead'), 'Team lead');
  assert.equal(printable('a🙂b'), 'ab');
  assert.equal(printable('Linia 1 ✅\nLinia 2'), 'Linia 1\nLinia 2');
  assert.equal(printable('(🙂 test)'), '(test)');
  assert.equal(printable('GROẞ'), 'GROSS');
});

test('printable: текст, що є у шрифті, не змінюється (той самий рядок)', () => {
  const samples = [
    'Żaneta Gęślą-Müller Ñúñez, Łódź',
    'ąćęłńóśźż äöüß ¿Qué? ¡Sí! àèéìòù ёыэъ їєіґ ЇЄІҐ',
    '„cytat” “quote” «цитата» ’apostrof’ 2020–2024 — так. 100 € № 5 • ½',
    '  два  пробіли\tі таб\nі перенос  ',
  ];
  for (const s of samples) {
    assert.equal(hasMissingGlyphs(s), false, s);
    assert.equal(printable(s), s);
  }
});

test('printable: розкладений текст (NFD) зводиться в NFC, літери не губляться', () => {
  const nfd = 'Łódź Gęślą'.normalize('NFD');
  assert.equal(printable(nfd + ' 🙂'), 'Łódź Gęślą');
});

test('printableCv: без емодзі — той самий об\'єкт; з емодзі — копія, оригінал не змінюється; фото не чіпаємо', () => {
  const cv = sampleCv('pl');
  assert.equal(printableCv(cv), cv);
  const withEmoji = sampleCv('pl');
  withEmoji.data.interests = 'Kawa ☕';
  withEmoji.data.basics.photo = 'data:image/png;base64,AAAA';
  const clean = printableCv(withEmoji);
  assert.notEqual(clean, withEmoji);
  assert.equal(clean.data.interests, 'Kawa');
  assert.equal(withEmoji.data.interests, 'Kawa ☕');
  assert.equal(clean.data.basics.photo, withEmoji.data.basics.photo);
  assert.equal(clean.data.experience, withEmoji.data.experience, 'незмінені частини — ті самі об\'єкти');
});

test('buildPdfDocument: емодзі не потрапляють у документ', () => {
  const cv = sampleCv('pl');
  cv.data.interests = 'Bieganie 🏃, Kawa ☕';
  cv.data.summary = '🚀 ' + cv.data.summary;
  const json = JSON.stringify(buildPdfDocument(cv).content);
  assert.doesNotMatch(json, /🏃|☕|🚀/u);
  assert.match(json, /Bieganie, Kawa/);
});
