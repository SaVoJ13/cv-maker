import { DOC_LANGS, UI_LANGS } from '../lang';
import type { BasePhrase, PhraseTr } from './make';
import { CONSTRUCTION } from './construction';
import { DRIVERS } from './drivers';
import { IT } from './it';
import { LOGISTICS } from './logistics';
import { OFFICE } from './office';
import { PRODUCTION_CNC } from './production_cnc';
import { RETAIL_FOOD } from './retail_food';
import { STUDENTS } from './students';
import { DE } from './tr/de';
import { ES } from './tr/es';
import { IT_TR } from './tr/it';
import { RU } from './tr/ru';
import { INDUSTRY_IDS, PHRASE_SECTIONS, type IndustryId, type Phrase, type PhraseSection } from './types';

export { INDUSTRY_IDS, PHRASE_SECTIONS };
export type { IndustryId, Phrase, PhraseSection };

/** Базові фрази (pl/uk/en) з файлів галузей. Файли галузей підключаються тут. */
export const BASE_PHRASES: readonly BasePhrase[] = [
  ...LOGISTICS,
  ...DRIVERS,
  ...CONSTRUCTION,
  ...PRODUCTION_CNC,
  ...IT,
  ...OFFICE,
  ...RETAIL_FOOD,
  ...STUDENTS,
];

/** Переклади фраз на мови, додані в Спринті 7. Кожна мова — один файл у `tr/`. */
export const PHRASE_TR = { es: ES, it: IT_TR, de: DE, ru: RU } as const satisfies Record<string, PhraseTr>;

/**
 * Повна фраза всіма мовами. Якщо перекладу немає (не має траплятися: це ловить тест), береться англійський текст,
 * щоб застосунок не ламався.
 */
export function withTranslations(p: BasePhrase, tr: Record<keyof typeof PHRASE_TR, PhraseTr> = PHRASE_TR): Phrase {
  const pick = (l: keyof typeof PHRASE_TR) => tr[l][p.id] ?? [p.title.en, p.text.en];
  const [es, it, de, ru] = (['es', 'it', 'de', 'ru'] as const).map(pick);
  return {
    id: p.id,
    industry: p.industry,
    section: p.section,
    title: { ...p.title, es: es[0], it: it[0], de: de[0], ru: ru[0] },
    text: { ...p.text, es: es[1], it: it[1], de: de[1], ru: ru[1] },
  };
}

/** Усі фрази всіма мовами. */
export const ALL_PHRASES: readonly Phrase[] = BASE_PHRASES.map((p) => withTranslations(p));

export function phrasesFor(
  industry: IndustryId,
  section: PhraseSection,
  list: readonly Phrase[] = ALL_PHRASES,
): Phrase[] {
  return list.filter((p) => p.industry === industry && p.section === section);
}

export function findPhrase(id: string, list: readonly Phrase[] = ALL_PHRASES): Phrase | undefined {
  return list.find((p) => p.id === id);
}

/** Перевірка набору фраз: повертає список проблем (порожній = усе гаразд). */
export function validatePhrases(list: readonly Phrase[]): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const p of list) {
    if (!p.id) problems.push('порожній id');
    if (seen.has(p.id)) problems.push(`дубль id: ${p.id}`);
    seen.add(p.id);
    if (!INDUSTRY_IDS.includes(p.industry)) problems.push(`${p.id}: невідома галузь`);
    if (!PHRASE_SECTIONS.includes(p.section)) problems.push(`${p.id}: невідомий розділ`);
    for (const l of UI_LANGS) if (!p.title?.[l]?.trim()) problems.push(`${p.id}: немає title.${l}`);
    for (const l of DOC_LANGS) if (!p.text?.[l]?.trim()) problems.push(`${p.id}: немає text.${l}`);
    // skills вставляються через кому, тому в тексті не має бути переносів і ком усередині одного пункту — перевіряємо лише переноси
    if (p.section !== 'experience') {
      for (const l of DOC_LANGS) if (/\n/.test(p.text?.[l] ?? '')) problems.push(`${p.id}: перенос рядка в text.${l}`);
    }
  }
  return problems;
}

/** Галузі/розділи, у яких бракує фраз (для тесту повноти набору). */
export function missingCoverage(list: readonly Phrase[] = ALL_PHRASES, min = 3): string[] {
  const out: string[] = [];
  for (const i of INDUSTRY_IDS)
    for (const s of PHRASE_SECTIONS) {
      const n = phrasesFor(i, s, list).length;
      if (n < min) out.push(`${i}/${s}: ${n}`);
    }
  return out;
}

/** Перевірка перекладів: кожна базова фраза має переклад кожною мовою, і немає зайвих id (помилка в ключі). */
export function missingTranslations(base: readonly BasePhrase[] = BASE_PHRASES): string[] {
  const out: string[] = [];
  const ids = new Set(base.map((p) => p.id));
  for (const [lang, tr] of Object.entries(PHRASE_TR) as [string, PhraseTr][]) {
    for (const id of ids) {
      const t = tr[id];
      if (!t) out.push(`${lang}: немає ${id}`);
      else if (!t[0].trim() || !t[1].trim()) out.push(`${lang}: порожній переклад ${id}`);
    }
    for (const id of Object.keys(tr)) if (!ids.has(id)) out.push(`${lang}: зайвий id ${id}`);
  }
  return out;
}
