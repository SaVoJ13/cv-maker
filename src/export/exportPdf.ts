import type { Cv } from '../domain/types';
import { pdfFileName } from '../domain/pdf';
import { planPdfDocument } from './pdfPlan';
import { showsPhoto } from '../domain/cvOps';
import { pdfPhotoPx } from '../domain/photo';
import { Capacitor } from '@capacitor/core';
import { PdfStageError } from './errors';
import { saveToDevice } from './deviceFile';
import { downloadBlob } from './nativeShare';
import { shapedPng } from './photo';
import { vfsFromScript } from './vfs';

interface PdfMakeLike {
  vfs?: unknown;
  createPdf: (doc: unknown) => { getBlob: (cb: (blob: Blob) => void) => void; getBuffer: (cb: (buffer: Uint8Array) => void) => void };
}

type Loose = Record<string, unknown> & { default?: unknown };

let enginePromise: Promise<PdfMakeLike> | null = null;

/** Biblioteka jest duża, więc ładujemy ją dopiero przy pierwszym eksporcie. */
function loadEngine(): Promise<PdfMakeLike> {
  enginePromise ??= (async () => {
    const [core, fonts] = await Promise.all([
      import('pdfmake/build/pdfmake'),
      import('pdfmake/build/vfs_fonts.js?raw'),
    ]);
    const coreMod = core as unknown as Loose;
    const engine = (coreMod.default ?? coreMod) as PdfMakeLike;
    engine.vfs = vfsFromScript(fonts.default);
    return engine;
  })().catch((e: unknown) => {
    enginePromise = null;
    throw e;
  });
  return enginePromise;
}

async function stage<T>(name: PdfStageError['stage'], run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (e) {
    throw new PdfStageError(name, e);
  }
}

export async function createPdfBlob(cv: Cv): Promise<Blob> {
  const engine = await stage('engine', loadEngine);
  const b = cv.data.basics;
  const photoPng = showsPhoto(cv)
    ? await stage('photo', () => shapedPng(b.photo, { x: b.photoX, y: b.photoY, zoom: b.photoZoom }, b.photoShape, pdfPhotoPx(b.photoSize)))
    : undefined;
  // бічна колонка, що не вміщається на 1-й сторінці, продовжується на наступній (вимірюємо тим самим pdfmake)
  const doc = await stage('build', () => planPdfDocument(cv, photoPng, engine));
  return stage(
    'build',
    () =>
      new Promise<Blob>((resolve, reject) => {
        // pdfmake raportuje błędy renderowania asynchronicznie, więc dodajemy też limit czasu
        const timer = setTimeout(() => reject(new Error('timeout')), 30_000);
        try {
          engine.createPdf(doc).getBlob((blob) => {
            clearTimeout(timer);
            resolve(blob);
          });
        } catch (e) {
          clearTimeout(timer);
          reject(e);
        }
      }),
  );
}

/** Куди потрапив файл: «Завантаження» телефона, вікно «Поділитися» (Android 9 і старші) або завантаження в браузері. */
export type PdfDestination = 'downloads' | 'share' | 'browser';

/**
 * Готовий PDF після експорту. Ті самі байти йдуть у збереження, «Поділитися», «Відкрити» і перегляд:
 * перегляд не генерує документ повторно.
 */
export interface ExportedPdf {
  fileName: string;
  bytes: Uint8Array;
  destination: PdfDestination;
}

/**
 * Створює PDF і зберігає його: завантаження в браузері або запис у «Завантаження» в застосунку Android.
 * Повертає байти й назву файлу для екрана «CV готове».
 */
export async function downloadPdf(cv: Cv): Promise<ExportedPdf> {
  const blob = await createPdfBlob(cv);
  const fileName = pdfFileName(cv);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (Capacitor.isNativePlatform()) {
    const saved = await saveToDevice(fileName, 'application/pdf', { kind: 'bytes', bytes });
    return saved ? { fileName: saved.fileName, bytes, destination: 'downloads' } : { fileName, bytes, destination: 'share' };
  }
  downloadBlob(blob, fileName);
  return { fileName, bytes, destination: 'browser' };
}
