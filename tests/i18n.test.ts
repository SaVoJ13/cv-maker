import test from 'node:test';
import assert from 'node:assert/strict';
import { MESSAGES, type MsgKey } from '../src/domain/i18n/index.ts';
import { DOC, EXTRAS_DOC, rodoText } from '../src/domain/docText.ts';
import { DOC_LANGS, UI_LANGS } from '../src/domain/lang.ts';
import type { DocLang, UiLang } from '../src/domain/types.ts';

/**
 * Словники Спринту 7 (es, it, de, ru): ті самі ключі, що в pl/en, непорожні тексти, ті самі плейсхолдери
 * і справжній переклад, а не копія англійського тексту.
 */

const KEYS = Object.keys(MESSAGES.pl) as MsgKey[];
const NEW_UI: UiLang[] = ['es', 'it', 'de', 'ru'];

/**
 * Дозволені збіги з англійським текстом: власні назви, терміни й слова, що в цій мові пишуться так само.
 * Список свідомо короткий: новий збіг має з'явитися тут лише після перевірки, що це не забутий переклад.
 */
const SAME_AS_EN: Record<UiLang, readonly MsgKey[]> = {
  pl: [],
  uk: [],
  en: [],
  es: ['nav_edit', 'tpl_industrial', 'f_dr_adr', 'f_dr_udt', 'ind_it'],
  // в італійських інтерфейсах «Home», «Backup», «Standard», «Link», «Minimal», «Executive» — звичайні слова
  it: ['nav_dash', 'nav_edit', 'backup_title', 'back', 'tpl_minimal', 'tpl_executive', 'f_dr_adr', 'f_dr_udt', 'f_qr_url', 'd_normal', 'ind_it'],
  // німецькі слова, що пишуться так само: Position, Modern, Elegant, EU, Link, Optional, Name, Details, System
  de: ['f_role', 'tpl_modern', 'tpl_elegant', 'f_dr_adr', 'f_dr_udt', 'f_dr_route_eu', 'f_qr_url', 'optional', 'sort_name', 'pick_details', 'theme_system', 'ind_it'],
  ru: ['f_dr_adr', 'f_dr_udt', 'ind_it'],
};

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

test('усі мови інтерфейсу: ті самі ключі й ті самі плейсхолдери {price}, {n}, {s}, {date}', () => {
  for (const lang of UI_LANGS) {
    assert.deepEqual(Object.keys(MESSAGES[lang]).sort(), [...KEYS].sort(), lang);
    for (const k of KEYS) assert.deepEqual(placeholders(MESSAGES[lang][k]), placeholders(MESSAGES.pl[k]), `${lang}.${k}`);
  }
});

test('нові мови: тексти непорожні, без TODO і не скопійовані з англійської (окрім дозволеного списку)', () => {
  for (const lang of NEW_UI) {
    const same: MsgKey[] = [];
    for (const k of KEYS) {
      const v = MESSAGES[lang][k];
      assert.ok(v.trim().length > 0, `${lang}.${k} порожній`);
      assert.ok(!/TODO|FIXME|XXX/.test(v), `${lang}.${k}: ${v}`);
      if (v === MESSAGES.en[k]) same.push(k);
    }
    assert.deepEqual(same.sort(), [...SAME_AS_EN[lang]].sort(), `${lang}: збіги з англійською`);
  }
});

test('ru: кирилиця без українських літер і без латиниці всередині слів; es/it/de: без кирилиці', () => {
  for (const [k, v] of Object.entries(MESSAGES.ru)) {
    assert.ok(!/[іїєґІЇЄҐ]/.test(v), `ru.${k}: ${v}`);
    assert.ok(!/[а-яё][a-z]|[a-z][а-яё]/i.test(v), `ru.${k}: ${v}`);
  }
  for (const lang of ['es', 'it', 'de'] as const)
    for (const [k, v] of Object.entries(MESSAGES[lang])) assert.ok(!/[а-яёіїєґ]/i.test(v), `${lang}.${k}: ${v}`);
});

test('власні назви не перекладаються: CV Maker, PDF, Pass, Google Play, ATS', () => {
  for (const lang of NEW_UI) {
    assert.match(MESSAGES[lang].backup_bad, /CV Maker/, lang);
    assert.match(MESSAGES[lang].pdf, /PDF/, lang);
    assert.match(MESSAGES[lang].pass_title, /Pass/, lang);
    assert.match(MESSAGES[lang].pass_unavailable, /Google[ -]Play/, lang);
    assert.match(MESSAGES[lang].s_ck, /ATS/, lang);
  }
});

/* ---------- тексти документа ---------- */

const SAME_DOC_AS_EN: Record<DocLang, readonly string[]> = {
  pl: ['adr', 'udt', 'cnc'],
  en: [],
  es: ['adr', 'udt', 'cnc'],
  it: ['adr', 'udt', 'cnc'],
  de: ['adr', 'udt', 'cnc', 'routeEU', 'link'],
  ru: ['adr', 'udt'],
};

test('DOC і EXTRAS_DOC: усі мови документа мають усі підписи, перекладені (окрім ADR, UDT, CNC тощо)', () => {
  for (const lang of DOC_LANGS) {
    assert.deepEqual(Object.keys(DOC[lang]).sort(), Object.keys(DOC.en).sort(), lang);
    assert.deepEqual(Object.keys(EXTRAS_DOC[lang]).sort(), Object.keys(EXTRAS_DOC.en).sort(), lang);
    const same: string[] = [];
    for (const [k, v] of [...Object.entries(DOC[lang]), ...Object.entries(EXTRAS_DOC[lang])]) {
      assert.ok(v.trim(), `${lang}.${k}`);
      if (lang !== 'en' && v === (DOC.en as unknown as Record<string, string>)[k]) same.push(k);
      if (lang !== 'en' && v === (EXTRAS_DOC.en as unknown as Record<string, string>)[k]) same.push(k);
    }
    assert.deepEqual(same.sort(), [...SAME_DOC_AS_EN[lang]].sort(), `${lang}: збіги з англійською`);
  }
});

test('назви розділів документа відповідають мові', () => {
  assert.equal(DOC.es.exp, 'Experiencia profesional');
  assert.equal(DOC.it.exp, 'Esperienza professionale');
  assert.equal(DOC.de.exp, 'Berufserfahrung');
  assert.equal(DOC.ru.exp, 'Опыт работы');
  assert.equal(DOC.de.native, 'Muttersprache');
  assert.equal(DOC.ru.present, 'настоящее время');
});

/* ---------- клаузула ---------- */

const REG: Record<DocLang, RegExp> = {
  pl: /RODO/,
  en: /GDPR/,
  es: /RGPD/,
  it: /GDPR/,
  de: /DSGVO/,
  ru: /GDPR/,
};
const IMAGE: Record<DocLang, RegExp> = {
  pl: /wizerunku/,
  en: /image/,
  es: /imagen/,
  it: /immagine/,
  de: /Fotos/,
  ru: /изображение/,
};
const FUTURE: Record<DocLang, RegExp> = {
  pl: /przyszłych rekrutacji/,
  en: /future recruitment/,
  es: /futuros procesos/,
  it: /future selezioni/,
  de: /künftige Bewerbungsverfahren/,
  ru: /будущих процессов/,
};

test('rodoText: кожна мова має свою клаузулу з назвою регламенту, посадою, фото і варіантом «future»', () => {
  for (const lang of DOC_LANGS) {
    const base = { lang, rodo: 'current' as const, rodoTarget: '' };
    const plain = rodoText(base);
    assert.match(plain, REG[lang], lang);
    assert.match(plain, /2016\/679/, lang);
    assert.doesNotMatch(plain, IMAGE[lang], lang);
    assert.doesNotMatch(plain, FUTURE[lang], lang);
    assert.match(rodoText(base, true), IMAGE[lang], lang);
    assert.match(rodoText({ ...base, rodoTarget: '  Magazynier ' }), /Magazynier/, lang);
    assert.match(rodoText({ ...base, rodo: 'future' }), FUTURE[lang], lang);
    assert.equal(rodoText({ ...base, rodo: 'none' }), '', lang);
    // клаузули різних мов різні
    if (lang !== 'en') assert.notEqual(plain, rodoText({ ...base, lang: 'en' }), lang);
  }
});

test('rodoText: польська й англійська клаузули не змінилися (зворотна сумісність)', () => {
  assert.equal(
    rodoText({ lang: 'pl', rodo: 'current', rodoTarget: '' }),
    'Wyrażam zgodę na przetwarzanie moich danych osobowych w celu prowadzenia rekrutacji na aplikowane przeze mnie stanowisko, ' +
      'zgodnie z art. 6 ust. 1 lit. a Rozporządzenia Parlamentu Europejskiego i Rady (UE) 2016/679 (RODO).',
  );
  assert.equal(
    rodoText({ lang: 'en', rodo: 'future', rodoTarget: 'Driver' }, true),
    'I consent to the processing of my personal data (including my image) for the purpose of the recruitment process for the position of Driver, ' +
      'in accordance with Article 6(1)(a) of Regulation (EU) 2016/679 (GDPR). ' +
      'I also consent to the processing of my personal data for the purposes of future recruitment processes.',
  );
});
