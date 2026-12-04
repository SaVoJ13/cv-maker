import { Capacitor } from '@capacitor/core';
import { openCacheFile } from './deviceFile';
import { isNoAppError, isUnimplementedError } from './errors';
import type { ExportedPdf } from './exportPdf';
import { downloadBlob, shareCacheFile, writeCacheFile } from './nativeShare';
import { cleanupShareCache } from './cacheCleanup';
import { shareCachePath } from '../domain/shareCache';

/**
 * Дії екрана «CV готове»: «Відкрити в PDF-програмі» і «Поділитися».
 * Працюють з тими самими байтами, що вже збережені, без повторної генерації.
 */

/** Чим закінчилось «Відкрити»: відкрито; немає програми для PDF; відкрито вікно «Поділитися» (стара збірка); завантажено (браузер блокує вкладки). */
export type OpenOutcome = 'opened' | 'no-app' | 'shared' | 'downloaded';

const MIME = 'application/pdf';

function pdfBlob(file: ExportedPdf): Blob {
  // копія байтів: Blob не повинен залежати від буфера, який ще використовує перегляд
  return new Blob([file.bytes.slice()], { type: MIME });
}

export async function openPdf(file: ExportedPdf): Promise<OpenOutcome> {
  if (Capacitor.isNativePlatform()) {
    await writeCacheFile(file.fileName, { kind: 'bytes', bytes: file.bytes });
    try {
      await openCacheFile(shareCachePath(file.fileName), MIME);
      void cleanupShareCache(file.fileName);
      return 'opened';
    } catch (e) {
      if (isNoAppError(e)) return 'no-app';
      // збірка без методу open (старий нативний код): пропонуємо «Поділитися», там теж є переглядачі
      if (isUnimplementedError(e)) {
        await shareCacheFile(file.fileName, { kind: 'bytes', bytes: file.bytes });
        return 'shared';
      }
      throw e;
    }
  }
  // Веб: відкриваємо blob у новій вкладці (вбудований переглядач PDF браузера)
  const blob = pdfBlob(file);
  const url = URL.createObjectURL(blob);
  const tab = window.open(url, '_blank');
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  if (!tab) {
    // браузер заблокував нову вкладку: завантажуємо файл
    downloadBlob(blob, file.fileName);
    return 'downloaded';
  }
  tab.opener = null;
  return 'opened';
}

export async function sharePdf(file: ExportedPdf): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await shareCacheFile(file.fileName, { kind: 'bytes', bytes: file.bytes });
    return;
  }
  const blob = pdfBlob(file);
  const asFile = typeof File === 'function' ? new File([blob], file.fileName, { type: MIME }) : null;
  if (asFile && typeof navigator.canShare === 'function' && navigator.canShare({ files: [asFile] })) {
    try {
      await navigator.share({ files: [asFile], title: file.fileName });
    } catch (e) {
      // закриття вікна без вибору — не помилка
      if (e instanceof DOMException && e.name === 'AbortError') return;
      throw e;
    }
    return;
  }
  // браузер не вміє ділитися файлами: просто завантажуємо ще раз
  downloadBlob(blob, file.fileName);
}
