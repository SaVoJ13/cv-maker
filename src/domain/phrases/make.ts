import type { IndustryId, PhraseSection } from './types';

/** Фраза з базових файлів галузей: назви pl/uk/en і тексти pl/en. Решту мов додають файли `tr/*.ts`. */
export interface BasePhrase {
  id: string;
  industry: IndustryId;
  section: PhraseSection;
  title: { pl: string; uk: string; en: string };
  text: { pl: string; en: string };
}

/** Скорочений конструктор фраз: title = [pl, uk, en], text = [pl, en]. */
export function group(industry: IndustryId, section: PhraseSection) {
  return (n: number, title: [string, string, string], text: [string, string]): BasePhrase => ({
    id: `${industry}.${section}.${n}`,
    industry,
    section,
    title: { pl: title[0], uk: title[1], en: title[2] },
    text: { pl: text[0], en: text[1] },
  });
}

/** Переклад фраз однією мовою: id фрази → [назва для інтерфейсу, текст для документа]. */
export type PhraseTr = Record<string, readonly [title: string, text: string]>;
