/** Чиста логіка ШІ-помічника: перевірка тексту перед відправкою й відповідність кодів помилок сервера повідомленням. */

export type AiField = 'summary' | 'bullets';

export type AiErrorCode = 'too_short' | 'too_long' | 'limit_user' | 'limit_ip' | 'busy' | 'network' | 'upstream' | 'auth';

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
  if (e === 'too_short' || e === 'too_long' || e === 'limit_user' || e === 'limit_ip' || e === 'busy') return e;
  if (status === 401 || status === 403) return 'auth';
  if (status === 429) return 'limit_user';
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
