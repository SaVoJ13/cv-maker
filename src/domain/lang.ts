import type { DocLang, RodoMode, UiLang } from './types';

/**
 * Усе про мови в одному місці: які мови є, як вони називаються, яка локаль BCP47 їм відповідає
 * і яку мову обрати при першому запуску. Модуль чистий (без React і API браузера):
 * список мов пристрою передається параметром.
 */

/** Мови інтерфейсу в порядку показу в перемикачі. */
export const UI_LANGS: readonly UiLang[] = ['pl', 'en', 'es', 'it', 'de', 'ru', 'uk'];

/** Мови самого документа CV у порядку показу у вкладці «Wygląd». Української для документа немає. */
export const DOC_LANGS: readonly DocLang[] = ['pl', 'en', 'es', 'it', 'de', 'ru'];

/** Назви мов їхньою ж мовою: так людина знайде свою мову, навіть якщо інтерфейс їй незрозумілий. */
export const LANG_NATIVE_NAME: Record<UiLang, string> = {
  pl: 'Polski',
  en: 'English',
  es: 'Español',
  it: 'Italiano',
  de: 'Deutsch',
  ru: 'Русский',
  uk: 'Українська',
};

const LOCALE: Record<UiLang, string> = {
  pl: 'pl-PL',
  en: 'en-GB',
  es: 'es-ES',
  it: 'it-IT',
  de: 'de-DE',
  ru: 'ru-RU',
  uk: 'uk-UA',
};

/** Локаль BCP47 для дат і сортування. Єдине місце, де мова перетворюється на локаль. */
export function localeOf(lang: UiLang | DocLang): string {
  return LOCALE[lang];
}

export function isUiLang(v: unknown): v is UiLang {
  return typeof v === 'string' && (UI_LANGS as readonly string[]).includes(v);
}

export function isDocLang(v: unknown): v is DocLang {
  return typeof v === 'string' && (DOC_LANGS as readonly string[]).includes(v);
}

/**
 * Мова інтерфейсу при першому запуску: перша мова пристрою, яку ми підтримуємо (за префіксом:
 * «de-AT» → de). Українську впізнаємо і за кодом «ua», який іноді трапляється в налаштуваннях.
 * Якщо жодна не підходить, англійська.
 */
export function detectUiLang(deviceLangs: readonly (string | null | undefined)[]): UiLang {
  for (const raw of deviceLangs) {
    if (typeof raw !== 'string') continue;
    const prefix = raw.trim().toLowerCase().split(/[-_]/)[0] ?? '';
    const code = prefix === 'ua' ? 'uk' : prefix;
    if (isUiLang(code)) return code;
  }
  return 'en';
}

/** Мова документа для нового CV: така сама, як інтерфейс; для українського інтерфейсу польська (CV для ринку Польщі). */
export function defaultDocLang(ui: UiLang): DocLang {
  return isDocLang(ui) ? ui : 'pl';
}

/**
 * Клаузула про згоду на обробку даних за замовчуванням.
 * - pl, en, it: увімкнено (у Польщі та Італії таку клаузулу в CV зазвичай додають; англійське CV
 *   здебільшого йде польським роботодавцям, тому поводиться як раніше);
 * - es, de, ru: вимкнено (там вона не прийнята), але її можна ввімкнути вручну.
 */
export function defaultRodo(lang: DocLang): RodoMode {
  return lang === 'es' || lang === 'de' || lang === 'ru' ? 'none' : 'current';
}

/**
 * Режим клаузули після зміни мови документа: якщо користувач лишав значення за замовчуванням
 * старої мови, беремо значення за замовчуванням нової; власний вибір («future» або ручне
 * ввімкнення/вимкнення) не чіпаємо.
 */
export function rodoAfterLangChange(rodo: RodoMode, from: DocLang, to: DocLang): RodoMode {
  return rodo === defaultRodo(from) ? defaultRodo(to) : rodo;
}
