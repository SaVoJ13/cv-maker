/**
 * Безпечна частина назви файлу з імені людини: лише A–Z, a–z, 0–9 і «_».
 * Кирилицю транслітеруємо (українські правила, якщо в тексті є і/ї/є/ґ, інакше російські),
 * латинські літери з діакритикою спрощуємо (ą→a, ł→l, ß→ss, æ→ae…). Довжину обмежуємо.
 */

/** Максимальна довжина частини з іменем (без «CV_» і «.pdf»). */
export const FILE_NAME_MAX = 60;

const COMMON: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', д: 'd', е: 'e', ж: 'zh', з: 'z', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p',
  р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ъ: '',
  ю: 'iu', я: 'ia', ё: 'e', ы: 'y', э: 'e', ў: 'u',
};
/** Українська (спрощено за правилами КМУ 2010). */
const UK: Record<string, string> = { ...COMMON, г: 'h', ґ: 'g', и: 'y', і: 'i', ї: 'i', є: 'ie', й: 'i', щ: 'shch' };
/** Російська (спрощено). */
const RU: Record<string, string> = { ...COMMON, г: 'g', и: 'i', й: 'i', і: 'i', ї: 'i', є: 'e', ґ: 'g' };
/** Латинські літери, яких не розкладає NFD. */
const LATIN: Record<string, string> = {
  ß: 'ss', ẞ: 'SS', ł: 'l', Ł: 'L', đ: 'd', Đ: 'D', ø: 'o', Ø: 'O', æ: 'ae', Æ: 'AE', œ: 'oe', Œ: 'OE',
  þ: 'th', Þ: 'Th', ð: 'd', Ð: 'D', ı: 'i',
};

export function transliterate(text: string): string {
  const table = /[іїєґІЇЄҐ]/.test(text) ? UK : RU;
  let out = '';
  for (const ch of text) {
    const lower = ch.toLowerCase();
    const t = LATIN[ch] ?? table[lower];
    if (t === undefined) out += ch;
    else if (ch !== lower && t) out += t[0]!.toUpperCase() + t.slice(1);
    else out += t;
  }
  // решта діакритики: á → a, ü → u, ñ → n …
  return out.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** «Анна Смирнова» → «Anna_Smyrnova»; порожньо, якщо з тексту нічого не лишилось. */
export function safeNamePart(text: string, max: number = FILE_NAME_MAX): string {
  let s = transliterate(text)
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (s.length > max) {
    s = s.slice(0, max);
    // різати по межі слова, якщо вона не надто близько до початку
    const cut = s.lastIndexOf('_');
    if (cut >= max / 2) s = s.slice(0, cut);
    s = s.replace(/_+$/g, '');
  }
  return s;
}
