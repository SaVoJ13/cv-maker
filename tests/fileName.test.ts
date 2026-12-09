import test from 'node:test';
import assert from 'node:assert/strict';
import { FILE_NAME_MAX, safeNamePart, transliterate } from '../src/domain/fileName.ts';

test('transliterate: українська, російська, польська, німецька, іспанська', () => {
  assert.equal(transliterate('Олена Їжакевич'), 'Olena Izhakevych');
  assert.equal(transliterate('Ґанна Гречко-Євтушенко'), 'Ganna Hrechko-Ievtushenko');
  assert.equal(transliterate('Анна Смирнова'), 'Anna Smirnova');
  assert.equal(transliterate('Щукин Юрий'), 'Shchukin Iurii');
  assert.equal(transliterate('Łukasz Żółć'), 'Lukasz Zolc');
  assert.equal(transliterate('Weiß ẞ Ærø'), 'Weiss SS AEro');
  assert.equal(transliterate('Núñez García'), 'Nunez Garcia');
});

test('safeNamePart: лише A–Z, 0–9 і _, без _ на краях, обрізання по межі слова', () => {
  assert.equal(safeNamePart('  Jan  Nowak!! '), 'Jan_Nowak');
  assert.equal(safeNamePart('🙂'), '');
  assert.equal(safeNamePart('???'), '');
  const s = safeNamePart('Maximilian Alexander Bartholomew Konstantynopolitańczykiewicz Wolfeschlegel');
  assert.ok(s.length <= FILE_NAME_MAX);
  assert.equal(s, 'Maximilian_Alexander_Bartholomew');
  assert.equal(safeNamePart('x'.repeat(200)).length, FILE_NAME_MAX);
});
