import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DOC_LANGS,
  LANG_NATIVE_NAME,
  UI_LANGS,
  defaultDocLang,
  defaultRodo,
  detectUiLang,
  isDocLang,
  isUiLang,
  localeOf,
  rodoAfterLangChange,
} from '../src/domain/lang.ts';
import { blankCv, docStrings, list, sampleCv } from '../src/domain/cvOps.ts';
import { qualityChecks } from '../src/domain/quality.ts';
import { DOC } from '../src/domain/docText.ts';
import { migrateState, serializeState } from '../src/domain/schema.ts';
import { reducer } from '../src/store/reducer.ts';

test('списки мов: 7 мов інтерфейсу, 6 мов документа (без української), рідні назви', () => {
  assert.deepEqual([...UI_LANGS], ['pl', 'en', 'es', 'it', 'de', 'ru', 'uk']);
  assert.deepEqual([...DOC_LANGS], ['pl', 'en', 'es', 'it', 'de', 'ru']);
  assert.deepEqual(
    UI_LANGS.map((l) => LANG_NATIVE_NAME[l]),
    ['Polski', 'English', 'Español', 'Italiano', 'Deutsch', 'Русский', 'Українська'],
  );
  assert.ok(isUiLang('uk') && !isDocLang('uk'));
  assert.ok(isDocLang('de') && !isDocLang('fr') && !isUiLang(null));
});

test('localeOf: одна відповідність мова → BCP47, яку розуміє Intl', () => {
  assert.deepEqual(
    UI_LANGS.map(localeOf),
    ['pl-PL', 'en-GB', 'es-ES', 'it-IT', 'de-DE', 'ru-RU', 'uk-UA'],
  );
  for (const l of UI_LANGS) assert.equal(Intl.DateTimeFormat.supportedLocalesOf([localeOf(l)]).length, 1, l);
  // сортування за мовою: у німецькій «Ä» стоїть поруч з «A», а не після «Z»
  assert.deepEqual(['Zeta', 'Äpfel', 'Apfel'].sort((a, b) => a.localeCompare(b, localeOf('de'))), ['Apfel', 'Äpfel', 'Zeta']);
});

test('detectUiLang: перша підтримувана мова пристрою за префіксом, інакше англійська', () => {
  assert.equal(detectUiLang(['de-AT', 'en-US']), 'de');
  assert.equal(detectUiLang(['fr-FR', 'it-CH']), 'it');
  assert.equal(detectUiLang(['es_419']), 'es');
  assert.equal(detectUiLang(['RU']), 'ru');
  assert.equal(detectUiLang(['uk-UA']), 'uk');
  assert.equal(detectUiLang(['ua']), 'uk');
  assert.equal(detectUiLang(['pl']), 'pl');
  assert.equal(detectUiLang(['fr-FR', 'ja']), 'en');
  assert.equal(detectUiLang([]), 'en');
  assert.equal(detectUiLang([undefined, null, '']), 'en');
});

test('мова документа нового CV: як інтерфейс; для української — польська', () => {
  assert.equal(defaultDocLang('de'), 'de');
  assert.equal(defaultDocLang('en'), 'en');
  assert.equal(defaultDocLang('uk'), 'pl');
  for (const l of DOC_LANGS) assert.equal(blankCv(l).lang, l);
});

test('клаузула за замовчуванням: pl, en, it увімкнена; es, de, ru вимкнена', () => {
  assert.deepEqual(
    DOC_LANGS.map((l) => [l, defaultRodo(l)]),
    [['pl', 'current'], ['en', 'current'], ['es', 'none'], ['it', 'current'], ['de', 'none'], ['ru', 'none']],
  );
  for (const l of DOC_LANGS) assert.equal(blankCv(l).rodo, defaultRodo(l));
});

test('зміна мови документа: типова клаузула переходить на типову нової мови, власний вибір лишається', () => {
  assert.equal(rodoAfterLangChange('current', 'pl', 'de'), 'none');
  assert.equal(rodoAfterLangChange('none', 'de', 'it'), 'current');
  assert.equal(rodoAfterLangChange('current', 'pl', 'it'), 'current');
  // користувач увімкнув клаузулу в німецькому CV вручну — лишається
  assert.equal(rodoAfterLangChange('current', 'de', 'es'), 'current');
  // користувач вимкнув її в польському — лишається вимкненою
  assert.equal(rodoAfterLangChange('none', 'pl', 'en'), 'none');
  assert.equal(rodoAfterLangChange('future', 'pl', 'ru'), 'future');
});

test('sampleCv(lang): приклад однією мовою, з правильними назвами розділів і всіма правилами якості', () => {
  for (const l of DOC_LANGS) {
    const cv = sampleCv(l);
    assert.equal(cv.lang, l);
    assert.equal(cv.example, true);
    assert.equal(docStrings(cv), DOC[l]);
    assert.equal(cv.rodo, defaultRodo(l));
    assert.ok(cv.data.basics.name && cv.data.summary.length >= 150 && cv.data.summary.length <= 600, `${l}: ${cv.data.summary.length}`);
    assert.equal(cv.data.languages[0]?.level, 'native');
    // інтереси діляться за комами: у кожній мові рівно 3 пункти (без ком усередині пункту)
    assert.equal(list(cv.data.interests).length, 3, `${l}: ${cv.data.interests}`);
    assert.deepEqual(qualityChecks(cv, 2).filter((c) => !c.ok).map((c) => c.key), [], l);
  }
  // польський приклад не змінився
  assert.equal(sampleCv().data.basics.name, 'Anna Kowalska');
  assert.equal(sampleCv().lang, 'pl');
  // дані вигадані: пошта лише в зарезервованому домені example.com
  for (const l of DOC_LANGS) assert.match(sampleCv(l).data.basics.email, /@example\.com$/);
});

test('збережений вибір мови не перезаписується; старі записи без мови читаються як польська', () => {
  for (const ui of UI_LANGS) {
    const state = migrateState(JSON.parse(serializeState({ cvs: [], ui, currentId: null })));
    assert.equal(state?.ui, ui);
  }
  assert.equal(migrateState({ cvs: [] })?.ui, 'pl');
  assert.equal(migrateState({ cvs: [], ui: 'fr' })?.ui, 'pl');
  const s = reducer({ cvs: [], ui: 'pl', currentId: null }, { type: 'ui', lang: 'ru' });
  assert.equal(s.ui, 'ru');
});
