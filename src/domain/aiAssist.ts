/** Чиста логіка ШІ-помічника: перевірка тексту перед відправкою й відповідність кодів помилок сервера повідомленням. */

import type { Cv } from './types';

export type AiField = 'summary' | 'bullets' | 'letter';

export type AiErrorCode = 'too_short' | 'too_long' | 'limit_user' | 'limit_final' | 'limit_ip' | 'busy' | 'network' | 'upstream' | 'auth';

export interface AiLimits {
  minChars: number;
  maxChars: number;
}

/** Перевіряє текст до відправки на сервер. Повертає код помилки або null, якщо все гаразд. */
export function checkAiInput(text: string, limits: AiLimits): AiErrorCode | null {
  const len = text.trim().length;
  if (len < limits.minChars) return 'too_short';
  if (len > limits.maxChars) return 'too_long';
  return null;
}

/** Переводить відповідь сервера (HTTP-статус і поле error) у внутрішній код помилки. */
export function aiErrorFromResponse(status: number, error: unknown): AiErrorCode {
  const e = typeof error === 'string' ? error : '';
  if (e === 'too_short' || e === 'too_long' || e === 'limit_user' || e === 'limit_final' || e === 'limit_ip' || e === 'busy') return e;
  if (status === 401 || status === 403) return 'auth';
  if (status === 429) return 'limit_final';
  return 'upstream';
}

/** Ключ тексту помилки в словнику інтерфейсу. */
export function aiErrorMessageKey(code: AiErrorCode) {
  switch (code) {
    case 'too_short':
      return 'ai_err_short' as const;
    case 'too_long':
      return 'ai_err_long' as const;
    case 'limit_user':
      return 'ai_err_limit_ad' as const;
    case 'limit_final':
    case 'limit_ip':
      return 'ai_err_limit' as const;
    case 'busy':
      return 'ai_err_busy' as const;
    default:
      return 'ai_err_net' as const;
  }
}

/** Знак «- » на початку рядків списку: нормалізує відповідь моделі до формату поля «Обов'язки» (рядок = пункт). */
export function bulletsToLines(text: string): string {
  return text
    .split('\n')
    .map((l) => l.replace(/^\s*[-•*]\s+/, '').trim())
    .filter(Boolean)
    .join('\n');
}

/** Граматичний рід автора листа: чоловічий, жіночий або нейтральний (формулювання без родових форм, де це можливо). */
export type LetterGender = 'm' | 'f' | 'n';
export const LETTER_GENDERS: readonly LetterGender[] = ['n', 'm', 'f'];

export function isLetterGender(v: unknown): v is LetterGender {
  return v === 'm' || v === 'f' || v === 'n';
}

/** Мови документа, де рід помітний у листі (в англійській вибір не потрібен). */
const GENDERED_LANGS = ['pl', 'es', 'it', 'de', 'ru'];
export function letterNeedsGender(lang: string): boolean {
  return GENDERED_LANGS.includes(lang);
}

/** Межі для супровідного листа (дзеркало серверних: `functions/limits.js`). */
export const LETTER_LIMITS = { minCv: 30, maxCv: 3500, maxJob: 3000, maxCompany: 100 } as const;

/**
 * Короткий конспект CV для листа. Ім'я, телефон, пошта, адреса, місто, посилання й фото НЕ входять:
 * вони в листі не потрібні, а підпис додає сам додаток (`appendSignature`).
 */
export function buildCvDigest(cv: Cv): string {
  const d = cv.data;
  const lines: string[] = [];
  if (d.basics.title.trim()) lines.push(`Target role: ${d.basics.title.trim()}`);
  if (d.summary.trim()) lines.push(`Summary: ${d.summary.trim()}`);
  for (const e of d.experience) {
    const head = [e.role.trim(), e.company.trim()].filter(Boolean).join(' @ ');
    const period = [e.from.trim(), e.current ? 'present' : e.to.trim()].filter(Boolean).join(' - ');
    const bullets = e.bullets
      .split('\n')
      .map((b) => b.trim())
      .filter(Boolean)
      .map((b) => `  - ${b}`);
    if (head || bullets.length) lines.push(`Experience: ${head}${period ? ` (${period})` : ''}`, ...bullets);
  }
  for (const e of d.education) {
    const head = [e.degree.trim(), e.field.trim(), e.school.trim()].filter(Boolean).join(', ');
    if (head) lines.push(`Education: ${head}`);
  }
  if (d.skillsHard.trim()) lines.push(`Skills: ${d.skillsHard.trim()}`);
  if (d.skillsSoft.trim()) lines.push(`Soft skills: ${d.skillsSoft.trim()}`);
  const langs = d.languages.map((l) => [l.name.trim(), l.level].filter(Boolean).join(' ')).filter(Boolean);
  if (langs.length) lines.push(`Languages: ${langs.join(', ')}`);
  return lines.join('\n').slice(0, LETTER_LIMITS.maxCv);
}

/** Чи достатньо даних у CV, щоб писати лист (дзеркало серверного мінімуму). */
export function canWriteLetter(cv: Cv): boolean {
  return buildCvDigest(cv).length >= LETTER_LIMITS.minCv;
}

/** Додає підпис (ім'я з CV) під листом. Модель імені не знає й не вигадує. */
export function appendSignature(letter: string, name: string): string {
  const n = name.trim();
  return n ? `${letter.trimEnd()}\n\n${n}` : letter.trimEnd();
}
