/**
 * Тимчасові файли для «Відкрити» і «Поділитися» (PDF, резервна копія) лежать у кеші застосунку,
 * в окремій папці share/. Лише її FileProvider відкриває іншим програмам (res/xml/file_paths.xml).
 * Тут чиста логіка: які файли вже можна видалити (аудит, PDF-08).
 */

/** Папка в кеші застосунку (Directory.Cache) для файлів, якими ділимося. */
export const SHARE_DIR = 'share';

/** Файли, старші за це, видаляємо: інша програма (пошта, переглядач) уже давно прочитала файл. */
export const SHARE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** Шлях файлу в кеші: share/<назва>. */
export function shareCachePath(fileName: string): string {
  return `${SHARE_DIR}/${fileName}`;
}

/** Файли наших попередніх версій (до 1.0.5 писалися просто в корінь кешу): CV_….pdf, CV.pdf, cv-maker-kopia-….json. */
export function isLegacyShareFile(name: string): boolean {
  return /^CV(_[^/\\]*)?\.pdf$/i.test(name) || /^cv-maker-kopia-[^/\\]*\.json$/i.test(name);
}

export interface CacheEntry {
  name: string;
  type: 'file' | 'directory';
  /** Час зміни, мс від 1970 */
  mtime: number;
}

/**
 * Які файли видалити: лише файли (не папки), старші за maxAgeMs, крім keep (щойно записаного).
 * Невідомий чи «майбутній» час зміни (годинник телефона переводили) — не видаляємо.
 */
export function staleFiles(entries: CacheEntry[], now: number, maxAgeMs: number = SHARE_MAX_AGE_MS, keep?: string): string[] {
  return entries
    .filter((e) => e.type === 'file' && e.name !== keep && Number.isFinite(e.mtime) && e.mtime > 0 && now - e.mtime > maxAgeMs)
    .map((e) => e.name);
}
