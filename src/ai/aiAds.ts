import { passActive } from '../domain/access';
import { loadAccess } from '../store/accessPersist';
import { browserStorage } from '../store/persist';
import { createAdsPort } from '../monetization/ads';

/** Чи є зараз активний Pass (з локального сховища, без мережі). Сервер дає такому користувачеві більший денний ліміт ШІ. */
export function isPassActive(): boolean {
  try {
    return passActive(loadAccess(browserStorage()), Date.now());
  } catch {
    return false;
  }
}

/**
 * Показує одну рекламу з винагородою за додаткові запити до ШІ.
 * 'ok' лише коли нагороду отримано; 'closed' — рекламу закрили раніше; 'fail' — реклама недоступна.
 */
export async function watchAdForAi(): Promise<'ok' | 'closed' | 'fail'> {
  try {
    const port = createAdsPort();
    await port.load();
    return (await port.show()) === 'completed' ? 'ok' : 'closed';
  } catch {
    return 'fail';
  }
}
