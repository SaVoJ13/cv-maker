/**
 * Символи, яких немає у вбудованому шрифті PDF (емодзі тощо), pdfmake малює порожнім прямокутником,
 * а при копіюванні з PDF дає «U+0000» (аудит, PDF-04). Перед створенням PDF прибираємо лише такі символи;
 * рядки, де всі символи є у шрифті, не змінюються взагалі.
 */
import { FONT_COVERAGE } from './fontCoverage';
import type { Cv } from './types';

const hex = (c: number) => `\\u{${c.toString(16)}}`;
const CLASS = FONT_COVERAGE.map((r) => (typeof r === 'number' ? hex(r) : `${hex(r[0])}-${hex(r[1])}`)).join('');
/** Символ, якого немає у шрифті (пробіли й переноси рядків лишаємо завжди). */
const MISSING = new RegExp(`[^\\s${CLASS}]`, 'u');
/** Послідовність таких символів разом із пробілами навколо неї (у межах рядка). */
const MISSING_RUN = new RegExp(`[ \\t]*(?:[^\\s${CLASS}])+[ \\t]*`, 'gu');

/** Замість прибирання: велика «ẞ» (U+1E9E) — як «SS» (так пишуть, коли її немає у шрифті). */
const REPLACE: Record<string, string> = { 'ẞ': 'SS' };

export function hasMissingGlyphs(text: string): boolean {
  return MISSING.test(text);
}

/**
 * «Kawa ☕, sport 🏃‍♀️» → «Kawa, sport». Розкладений текст (NFD, напр. «a» + «̨») спершу зводимо в NFC,
 * щоб не загубити літеру з діакритикою, гліф якої у шрифті є.
 */
export function printable(text: string): string {
  if (!MISSING.test(text)) return text;
  let s = text.normalize('NFC');
  for (const [from, to] of Object.entries(REPLACE)) s = s.split(from).join(to);
  if (!MISSING.test(s)) return s;
  return s.replace(MISSING_RUN, (m: string, offset: number, all: string) => {
    // без пробілів навколо («a🙂b») — просто прибрати; на початку/кінці рядка чи біля розділового знака — теж
    if (!/[ \t]/.test(m)) return '';
    const before = all[offset - 1];
    const after = all[offset + m.length];
    if (before === undefined || after === undefined || before === '\n' || after === '\n') return '';
    if (/[,.;:!?)\]»”]/.test(after) || /[(\[«„“]/.test(before)) return '';
    return ' ';
  });
}

function deep<T>(value: T, key?: string): T {
  if (typeof value === 'string') return (key === 'photo' ? value : printable(value)) as T;
  if (Array.isArray(value)) {
    const out = value.map((v) => deep(v));
    return (out.every((v, i) => v === value[i]) ? value : out) as T;
  }
  if (value && typeof value === 'object') {
    let changed = false;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = deep(v, k);
      if (out[k] !== v) changed = true;
    }
    return (changed ? out : value) as T;
  }
  return value;
}

/** CV з даними без символів поза шрифтом; якщо прибирати нічого — той самий об'єкт. Фото не чіпаємо. */
export function printableCv(cv: Cv): Cv {
  const data = deep(cv.data);
  const name = printable(cv.name);
  return data === cv.data && name === cv.name ? cv : { ...cv, data, name };
}
