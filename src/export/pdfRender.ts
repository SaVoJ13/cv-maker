/**
 * Обгортка над pdf.js для екрана «CV готове». Модуль імпортується ЛИШЕ динамічно
 * (import('../export/pdfRender')), тож pdf.js і його воркер не потрапляють в основний бандл.
 *
 * Збірка legacy: ширша сумісність зі старішими WebView на Android 7–9.
 * Воркер підключено через «?url»: Vite кладе файл у dist/assets, а в Capacitor він відкривається
 * з того самого https://localhost, тож модульний Worker завантажується без мережі.
 */
import { AnnotationMode, GlobalWorkerOptions, getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import type { CanvasPlan } from '../domain/pdfPreview';

GlobalWorkerOptions.workerSrc = workerUrl;

export interface PageSize {
  width: number;
  height: number;
}

export interface RenderTask {
  /** true — намальовано; false — малювання скасовано (закрили екран або змінили масштаб) */
  promise: Promise<boolean>;
  cancel: () => void;
}

export interface PdfDoc {
  pages: number;
  /** Розмір сторінки в пунктах PDF (масштаб 1) */
  pageSize: (n: number) => Promise<PageSize>;
  /** Малює сторінку n (від 1) у полотно за планом canvasPlan */
  render: (n: number, canvas: HTMLCanvasElement, plan: CanvasPlan) => Promise<RenderTask>;
  /** Звільняє документ, кеш сторінок і воркер */
  destroy: () => Promise<void>;
}

/** Скасоване малювання — не помилка. */
function isCancelled(e: unknown): boolean {
  return Boolean(e && typeof e === 'object' && (e as { name?: unknown }).name === 'RenderingCancelledException');
}

export async function openPdfDoc(bytes: Uint8Array): Promise<PdfDoc> {
  // pdf.js ПЕРЕДАЄ буфер воркеру (оригінал стає порожнім), тому даємо копію:
  // ті самі байти потрібні далі для «Поділитися» і «Відкрити».
  const task = getDocument({
    data: bytes.slice(),
    // жодних мережевих запитів: шрифти вбудовані в наш PDF, wasm-декодери (JPX, ICC) не потрібні
    useWorkerFetch: false,
    useWasm: false,
    useSystemFonts: false,
    enableXfa: false,
    disableWorkerRendering: true,
  });
  let doc: PDFDocumentProxy;
  try {
    doc = await task.promise;
  } catch (e) {
    void task.destroy();
    throw e;
  }
  const cache = new Map<number, PDFPageProxy>();
  const page = async (n: number) => {
    let p = cache.get(n);
    if (!p) {
      p = await doc.getPage(n);
      cache.set(n, p);
    }
    return p;
  };
  return {
    pages: doc.numPages,
    pageSize: async (n) => {
      const vp = (await page(n)).getViewport({ scale: 1 });
      return { width: vp.width, height: vp.height };
    },
    render: async (n, canvas, plan) => {
      const p = await page(n);
      canvas.width = plan.pxWidth;
      canvas.height = plan.pxHeight;
      const viewport = p.getViewport({ scale: plan.scale });
      const job = p.render({ canvas, viewport, annotationMode: AnnotationMode.DISABLE });
      return {
        promise: job.promise.then(
          () => {
            // звільняємо проміжні дані сторінки
            p.cleanup();
            return true;
          },
          (e: unknown) => {
            if (isCancelled(e)) return false;
            throw e;
          },
        ),
        cancel: () => job.cancel(),
      };
    },
    destroy: async () => {
      cache.clear();
      await task.destroy();
    },
  };
}
