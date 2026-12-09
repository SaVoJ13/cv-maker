import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_PHRASES,
  BASE_PHRASES,
  findPhrase,
  missingCoverage,
  missingTranslations,
  phrasesFor,
  validatePhrases,
  withTranslations,
} from '../src/domain/phrases/index.ts';
import type { Phrase } from '../src/domain/phrases/types.ts';
import { DOC_LANGS } from '../src/domain/lang.ts';

const T = { pl: 'a', uk: 'б', en: 'c', es: 'd', it: 'e', de: 'f', ru: 'г' };
const X = { pl: 'tekst', en: 'text', es: 'texto', it: 'testo', de: 'Text', ru: 'текст' };
const mk = (over: Partial<Phrase> = {}): Phrase => ({
  id: 'x1',
  industry: 'it',
  section: 'summary',
  title: { ...T },
  text: { ...X },
  ...over,
});

test('phrasesFor і findPhrase фільтрують за галуззю, розділом та id', () => {
  const list = [mk({ id: 'a' }), mk({ id: 'b', section: 'skills' }), mk({ id: 'c', industry: 'office' })];
  assert.deepEqual(phrasesFor('it', 'summary', list).map((p) => p.id), ['a']);
  assert.equal(findPhrase('b', list)?.section, 'skills');
  assert.equal(findPhrase('zzz', list), undefined);
});

test('validatePhrases ловить дублі, порожні переклади й переноси в summary/skills', () => {
  assert.deepEqual(validatePhrases([mk({ id: 'a' }), mk({ id: 'b' })]), []);
  assert.ok(validatePhrases([mk({ id: 'a' }), mk({ id: 'a' })]).some((s) => s.includes('дубль')));
  assert.ok(validatePhrases([mk({ title: { ...T, uk: '' } })]).some((s) => s.includes('title.uk')));
  assert.ok(validatePhrases([mk({ title: { ...T, de: ' ' } })]).some((s) => s.includes('title.de')));
  assert.ok(validatePhrases([mk({ text: { ...X, ru: '' } })]).some((s) => s.includes('text.ru')));
  assert.ok(validatePhrases([mk({ text: { ...X, pl: 'a\nb' } })]).some((s) => s.includes('перенос')));
  assert.ok(validatePhrases([mk({ text: { ...X, es: 'a\nb' } })]).some((s) => s.includes('text.es')));
  assert.deepEqual(validatePhrases([mk({ section: 'experience', text: { ...X, pl: 'a\nb', en: 'c\nd' } })]), []);
});

test('missingCoverage показує розділи, де фраз менше мінімуму', () => {
  const r = missingCoverage([mk()], 1);
  assert.ok(!r.some((s) => s.startsWith('it/summary')));
  assert.ok(r.some((s) => s.startsWith('it/skills')));
});

test('набір фраз: валідний, у кожній галузі й розділі не менше 4, разом близько 100', () => {
  assert.deepEqual(validatePhrases(ALL_PHRASES), []);
  assert.deepEqual(missingCoverage(ALL_PHRASES, 4), []);
  assert.ok(ALL_PHRASES.length >= 96, String(ALL_PHRASES.length));
});

test('фрази нейтральні: без цифр і тверджень про сертифікати, права, допуски (усі мови документа)', () => {
  const common = /\d|\bADR\b|\bUDT\b|\bSEP\b|\bCAP\b|\bCQC\b/i;
  const banned = {
    pl: /certyfikat|uprawnieni|licencj|prawo jazdy/i,
    en: /certificate|licen[cs]e|permit|qualified|certified/i,
    es: /certificad|licencia|permiso|carn[eé]t|titulaci[oó]n oficial/i,
    it: /certificat|patente|abilitat|abilitazion|licenza/i,
    de: /zertifi|führerschein|lizenz|berechtigung|schein\b/i,
    // «допускам» у значенні технічних допусків (tolerances) дозволено; заборонено «допуск к/на» (дозвіл)
    ru: /сертифик|лиценз|удостоверен|допуск (к|на)|(?<![а-яё])права(?![а-яё])/i,
  };
  for (const p of ALL_PHRASES)
    for (const l of DOC_LANGS) {
      assert.ok(!common.test(p.text[l]), `${p.id} [${l}]: ${p.text[l]}`);
      assert.ok(!banned[l].test(p.text[l]), `${p.id} [${l}]: ${p.text[l]}`);
    }
});

test('фрази experience: один пункт на фразу, без переносів рядка', () => {
  for (const p of ALL_PHRASES.filter((x) => x.section === 'experience'))
    for (const l of DOC_LANGS) assert.ok(!p.text[l].includes('\n'), p.id);
});

test('переклади фраз es/it/de/ru: є для кожної базової фрази, без зайвих id і порожніх текстів', () => {
  assert.deepEqual(missingTranslations(), []);
  assert.equal(ALL_PHRASES.length, BASE_PHRASES.length);
});

test('missingTranslations ловить пропуски й зайві id; без перекладу фраза бере англійський текст', () => {
  const base = BASE_PHRASES.slice(0, 1);
  assert.ok(missingTranslations([...base, { ...base[0]!, id: 'nowa.fraza.1' }]).some((s) => s.includes('немає nowa.fraza.1')));
  assert.ok(missingTranslations(base).some((s) => s.includes('зайвий id')));
  const empty = { es: {}, it: {}, de: {}, ru: {} };
  const p = withTranslations(base[0]!, empty);
  assert.equal(p.text.de, base[0]!.text.en);
  assert.equal(p.title.ru, base[0]!.title.en);
});

test('фрази нових мов не збігаються з англійськими (окрім технічних назв)', () => {
  const same = ALL_PHRASES.flatMap((p) =>
    (['es', 'it', 'de', 'ru'] as const).filter((l) => p.text[l] === p.text.en && !/^[A-Z][\w ,.]*$/.test(p.text.en)).map((l) => `${p.id} [${l}]`),
  );
  assert.deepEqual(same, []);
});

test('summary у першій особі гендерно нейтральні: ru без переліку «Ответственный, пунктуальный…», it без «sono …o»', () => {
  for (const p of ALL_PHRASES.filter((x) => x.section === 'summary')) {
    assert.ok(!/(^|\. )(Ответственный|Пунктуальный|Гибкий|Любознательный|Добросовестный|Внимательный|Доброжелательный)(,| и )/.test(p.text.ru), `${p.id}: ${p.text.ru}`);
    assert.ok(!/\bSono [a-zà-ù]+o\b/.test(p.text.it), `${p.id}: ${p.text.it}`);
  }
});

test('польські summary гендерно нейтральні: без слова «Jestem»', () => {
  for (const p of ALL_PHRASES.filter((x) => x.section === 'summary'))
    assert.ok(!/\bjestem\b/i.test(p.text.pl), `${p.id}: ${p.text.pl}`);
});

import { insertPhrase, insertText, isInserted } from '../src/domain/phrases/insert.ts';

test('вставка summary: порожнє поле, новий абзац у кінці, повтор не дублюється', () => {
  assert.equal(insertText('summary', '', 'Abc.'), 'Abc.');
  assert.equal(insertText('summary', 'Pierwszy.\n', 'Drugi.'), 'Pierwszy.\n\nDrugi.');
  assert.equal(insertText('summary', 'Pierwszy.\n\nDrugi.', 'drugi.'), 'Pierwszy.\n\nDrugi.');
});

test('вставка experience: один пункт на рядок, повтор не дублюється', () => {
  assert.equal(insertText('experience', '', 'A'), 'A');
  assert.equal(insertText('experience', 'A\n', 'B'), 'A\nB');
  assert.equal(insertText('experience', 'A\nB', ' b '), 'A\nB');
});

test('вставка skills: через кому, без дублікатів, зберігає наявні', () => {
  assert.equal(insertText('skills', '', 'a, b'), 'a, b');
  assert.equal(insertText('skills', 'Excel; Word', 'excel, Outlook'), 'Excel, Word, Outlook');
  assert.equal(insertText('skills', 'a, b', 'B, A'), 'a, b');
  assert.equal(insertText('skills', 'a\nb', 'c, c'), 'a, b, c');
});

test('insertPhrase бере текст мовою документа, isInserted визначає повтор', () => {
  const p = mk({ section: 'skills', text: { ...X, pl: 'x, y', en: 'p, q', de: 'm, n' } });
  assert.equal(insertPhrase('', p, 'pl'), 'x, y');
  assert.equal(insertPhrase('', p, 'en'), 'p, q');
  assert.equal(insertPhrase('', p, 'de'), 'm, n');
  assert.equal(isInserted('x, y, z', p, 'pl'), true);
  assert.equal(isInserted('x', p, 'pl'), false);
});
