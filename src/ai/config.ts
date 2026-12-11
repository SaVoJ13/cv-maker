/**
 * Налаштування ШІ-помічника (хмарна функція Firebase, регіон ЄС).
 * Веб-ключ Firebase не є секретом: він лише ідентифікує проєкт, а доступ захищає вхід + ліміти на сервері.
 * Обмеження ключа за походженням і API задаються в Google Cloud Console (див. docs/ai-assist.md).
 */
export const AI_CONFIG = {
  /** false = кнопки ШІ у додатку не показуються */
  enabled: true,
  apiKey: 'AIzaSyA180CmEYR45GWEjvOMTD-osUGKj2JbZTI',
  functionUrl: 'https://europe-west1-freecv-ai-savoj13.cloudfunctions.net/improveText',
  signUpUrl: 'https://identitytoolkit.googleapis.com/v1/accounts:signUp',
  refreshUrl: 'https://securetoken.googleapis.com/v1/token',
  /** Скільки символів можна надіслати (дзеркало ліміту сервера) */
  minChars: 10,
  maxChars: 1500,
  /** Скільки чекаємо на відповідь, мс */
  timeoutMs: 35000,
} as const;
