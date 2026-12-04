import { Capacitor } from '@capacitor/core';
import { SHARE_DIR, SHARE_MAX_AGE_MS, isLegacyShareFile, staleFiles, type CacheEntry } from '../domain/shareCache';

/**
 * Прибирає старі тимчасові файли «Відкрити»/«Поділитися» з кешу застосунку (лише Android):
 * у папці share/ — файли, старші за 24 год; у корені кешу — такі самі старі файли попередніх версій
 * (CV_….pdf, cv-maker-kopia-….json). Інших файлів кешу (WebView тощо) не чіпаємо.
 * Помилки не показуємо користувачу: прибирання — не головна дія.
 */
export async function cleanupShareCache(keep?: string, now: number = Date.now()): Promise<number> {
  if (!Capacitor.isNativePlatform()) return 0;
  let removed = 0;
  try {
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    const list = async (path: string): Promise<CacheEntry[]> => {
      try {
        const { files } = await Filesystem.readdir({ path, directory: Directory.Cache });
        return files.map((f) => ({ name: f.name, type: f.type, mtime: Number(f.mtime) }));
      } catch {
        return []; // папки ще немає
      }
    };
    const targets = [
      ...staleFiles(await list(SHARE_DIR), now, SHARE_MAX_AGE_MS, keep).map((n) => `${SHARE_DIR}/${n}`),
      ...staleFiles((await list('')).filter((e) => isLegacyShareFile(e.name)), now, SHARE_MAX_AGE_MS),
    ];
    for (const path of targets) {
      try {
        await Filesystem.deleteFile({ path, directory: Directory.Cache });
        removed++;
      } catch (e) {
        console.warn('cache cleanup', path, e);
      }
    }
  } catch (e) {
    console.warn('cache cleanup', e);
  }
  return removed;
}
