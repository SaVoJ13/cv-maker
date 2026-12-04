import type { Cv } from '../domain/types';
import { buildPdfDocument, sideFit, sidebarMeasureDoc, type PdfDocDefinition, type PdfLayoutOptions } from '../domain/pdf';

/**
 * Бічна колонка (creative, panel, nordic) малюється у фоні сторінки з абсолютним положенням, тож pdfmake не
 * переносить її сам: що не влізло до низу сторінки, раніше мовчки губилося (аудит, PDF-01).
 * Тут ми вимірюємо колонку тим самим pdfmake і, якщо вона не вміщається, переносимо залишок на 2-гу (3-тю…)
 * сторінку. Якщо все вміщається, документ точно такий самий, як раніше (без жодних змін вигляду).
 * Без API браузера: працює і в застосунку, і в тестах (Node).
 */

export interface PdfMakeEngine {
  createPdf: (doc: unknown) => { getBuffer: (cb: (buffer: Uint8Array) => void) => void };
}

/** Межа вимірювань: більше сторінок бічної колонки не буває навіть у дуже довгому CV. */
const MAX_SIDE_PAGES = 6;

function run(engine: PdfMakeEngine, doc: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), 20_000);
    try {
      engine.createPdf(doc).getBuffer(() => {
        clearTimeout(timer);
        resolve();
      });
    } catch (e) {
      clearTimeout(timer);
      reject(e);
    }
  });
}

interface NodeInfo {
  id?: unknown;
  pageNumbers?: number[];
}

/** Скільки вузлів бічної колонки на кожній сторінці; undefined — усе вміщається на 1-й (як раніше). */
export async function planSidebar(cv: Cv, photoPng: string | undefined, engine: PdfMakeEngine): Promise<number[] | undefined> {
  const first = sidebarMeasureDoc(cv, photoPng, 0, 1);
  if (!first) return undefined;
  const total = first.keep.length;
  const pages: number[] = [];
  let from = 0;
  while (from < total && pages.length < MAX_SIDE_PAGES) {
    const m = sidebarMeasureDoc(cv, photoPng, from, pages.length + 1)!;
    const pagesOf: (number[] | undefined)[] = [];
    await run(engine, {
      ...m.doc,
      pageBreakBefore: (n: NodeInfo) => {
        if (typeof n.id === 'string' && n.id.startsWith('side:')) pagesOf[Number(n.id.slice(5))] = n.pageNumbers;
        return false;
      },
    });
    const n = sideFit(pagesOf, m.keep, from);
    pages.push(n);
    from += n;
  }
  return pages.length > 1 ? pages : undefined;
}

/** Кількість сторінок і сторінки кожного вузла верхнього рівня content (pdfmake повідомляє їх у pageBreakBefore). */
async function measureMain(doc: PdfDocDefinition, engine: PdfMakeEngine): Promise<{ count: number; pagesOf: (number[] | undefined)[] }> {
  let count = 0;
  const pagesOf: (number[] | undefined)[] = [];
  await run(engine, {
    ...doc,
    content: doc.content.map((n, i) => (n && typeof n === 'object' && !Array.isArray(n) ? { ...(n as object), id: `main:${i}` } : n)),
    pageBreakBefore: (n: NodeInfo, following: NodeInfo[]) => {
      if (typeof n.id === 'string' && n.id.startsWith('main:')) pagesOf[Number(n.id.slice(5))] = n.pageNumbers;
      return doc.pageBreakBefore(n as never, following as never);
    },
    footer: (page: number, total: number) => {
      count = Math.max(count, total);
      return doc.footer(page, total);
    },
  });
  return { count, pagesOf };
}

/**
 * Якір для сторінки page: перший вузол верхнього рівня, що цілком лежить на цій сторінці (після нього
 * pdfmake уже на ній, а список не відкритий). Немає такого — undefined (продовження піде у фон).
 */
export function anchorFor(pagesOf: (number[] | undefined)[], page: number): number | undefined {
  const i = pagesOf.findIndex((p) => p !== undefined && p.length > 0 && p.every((x) => x === page));
  return i >= 0 ? i : undefined;
}

/**
 * Готове визначення документа для pdfmake. Звичайний випадок — buildPdfDocument(cv, photo) без змін;
 * для бічної колонки, що не вміщається, — з перенесенням залишку й, за потреби, з порожніми сторінками в кінці.
 */
export async function planPdfDocument(cv: Cv, photoPng: string | undefined, engine: PdfMakeEngine): Promise<PdfDocDefinition> {
  const sidePages = await planSidebar(cv, photoPng, engine);
  if (!sidePages) return buildPdfDocument(cv, photoPng);
  // pdfmake змінює переданий об'єкт (напр. підміняє дані фото), тому кожен прохід — зі свіжим екземпляром
  let opts: PdfLayoutOptions = { sidePages };
  let main = await measureMain(buildPdfDocument(cv, photoPng, opts), engine);
  if (main.count < sidePages.length) {
    opts = { ...opts, extraPages: sidePages.length - main.count };
    main = await measureMain(buildPdfDocument(cv, photoPng, opts), engine);
  }
  const sideAnchors = sidePages.map((_, i) => (i === 0 ? undefined : anchorFor(main.pagesOf, i + 1)));
  return buildPdfDocument(cv, photoPng, { ...opts, sideAnchors });
}
