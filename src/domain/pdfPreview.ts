/**
 * Перегляд готового PDF після експорту: чиста логіка без React і API браузера.
 * - exportStep: чи треба спершу пройти ворота (реклама/Pass), чи можна одразу створювати PDF;
 * - previewReducer: стани екрана «CV готове» (завантаження → сторінки або запасний варіант);
 * - canvasPlan / maxDprFor / eagerPageCount: скільки пікселів малювати, щоб не з'їсти пам'ять слабкого телефона.
 */
import type { ExportDecision } from './access';

/* ---------- експорт: ворота перед створенням PDF ---------- */

export type ExportStep = { kind: 'gate' } | { kind: 'export'; useCredit: boolean };

/**
 * Що робити після натискання «Завантажити PDF». Перегляд з'являється лише після УСПІШНОГО експорту,
 * а експорт починається тільки тоді, коли ворота пройдено (реклами не потрібні).
 * useCredit: нагорода за рекламу витрачається після вдалого збереження (з Pass і без воріт — ні).
 */
export function exportStep(decision: ExportDecision): ExportStep {
  if (decision.mode === 'ads' && decision.adsRequired > 0) return { kind: 'gate' };
  return { kind: 'export', useCredit: decision.mode === 'ads' };
}

/* ---------- стани екрана перегляду ---------- */

/** Чому показуємо простий екран «CV збережено» замість сторінок. */
export type FallbackReason = 'memory' | 'engine' | 'render';

export type PreviewView = 'loading' | 'ready' | 'fallback';

export interface PreviewState {
  view: PreviewView;
  /** Кількість сторінок PDF (0, поки документ не відкрито) */
  pages: number;
  /** Скільки сторінок уже намальовано хоча б раз */
  rendered: number;
  reason: FallbackReason | null;
}

export type PreviewEvent =
  | { type: 'loaded'; pages: number }
  | { type: 'pageRendered' }
  | { type: 'failed'; reason: FallbackReason };

export const PREVIEW_START: PreviewState = { view: 'loading', pages: 0, rendered: 0, reason: null };

/**
 * Перехід станів. Запасний варіант остаточний: якщо pdf.js упав, екран не «оживає» від пізніх подій.
 * Скелетон видно, доки не намальовано першу сторінку.
 */
export function previewReducer(state: PreviewState, ev: PreviewEvent): PreviewState {
  if (state.view === 'fallback') return state;
  switch (ev.type) {
    case 'loaded':
      if (!Number.isInteger(ev.pages) || ev.pages < 1) return { ...state, view: 'fallback', reason: 'render' };
      return { ...state, pages: ev.pages };
    case 'pageRendered': {
      if (state.pages === 0) return state;
      const rendered = Math.min(state.pages, state.rendered + 1);
      return { ...state, rendered, view: 'ready' };
    }
    case 'failed':
      return { ...state, view: 'fallback', reason: ev.reason };
  }
}

/* ---------- пам'ять і розмір полотна ---------- */

/** Верхня межа щільності пікселів: більше 2 на телефоні не видно, а пам'ять росте квадратично. */
export const MAX_DPR = 2;
/** Межа пікселів одного полотна (≈32 МБ RGBA): захист від збоїв WebView при великому масштабі. */
export const MAX_CANVAS_PIXELS = 8_000_000;
/** Скільки сторінок малюємо одразу; решту — коли їх прокрутили до видимої зони. */
export const EAGER_PAGES = 4;

/**
 * navigator.deviceMemory (ГБ, Chrome/WebView): менше 1 ГБ — не запускаємо pdf.js взагалі,
 * рівно 1 ГБ — малюємо без «ретини» (DPR 1). Невідомо — вважаємо, що пам'яті досить.
 */
export function lowMemory(deviceMemoryGb: number | undefined): boolean {
  return typeof deviceMemoryGb === 'number' && deviceMemoryGb > 0 && deviceMemoryGb < 1;
}

export function maxDprFor(deviceMemoryGb: number | undefined): number {
  return typeof deviceMemoryGb === 'number' && deviceMemoryGb > 0 && deviceMemoryGb <= 1 ? 1 : MAX_DPR;
}

export interface CanvasPlan {
  /** Розмір на екрані, CSS-пікселі */
  cssWidth: number;
  cssHeight: number;
  /** Розмір растра полотна */
  pxWidth: number;
  pxHeight: number;
  /** Масштаб для pdf.js getViewport (1 = 1 pt PDF на 1 піксель растра) */
  scale: number;
}

/**
 * Розмір полотна для сторінки шириною pageWidth × pageHeight (pt), показаної на cssWidth CSS-пікселів.
 * Щільність обмежено maxDpr, а площу растра — maxPixels (тоді растр трохи розмитий, але не падає).
 */
export function canvasPlan(
  cssWidth: number,
  pageWidth: number,
  pageHeight: number,
  dpr: number,
  maxDpr: number = MAX_DPR,
  maxPixels: number = MAX_CANVAS_PIXELS,
): CanvasPlan {
  const w = Math.max(1, Math.round(cssWidth));
  const ratio = pageHeight > 0 && pageWidth > 0 ? pageHeight / pageWidth : Math.SQRT2;
  const h = Math.max(1, Math.round(w * ratio));
  let density = Math.min(Math.max(Number.isFinite(dpr) && dpr > 0 ? dpr : 1, 1), maxDpr);
  if (w * h * density * density > maxPixels) density = Math.sqrt(maxPixels / (w * h));
  const pxWidth = Math.max(1, Math.floor(w * density));
  const pxHeight = Math.max(1, Math.floor(h * density));
  return { cssWidth: w, cssHeight: h, pxWidth, pxHeight, scale: pageWidth > 0 ? pxWidth / pageWidth : 1 };
}

/** Скільки сторінок малювати одразу після відкриття (решта — ліниво). */
export function eagerPageCount(total: number, limit: number = EAGER_PAGES): number {
  return Math.max(0, Math.min(total, limit));
}

/* ---------- масштаб ---------- */

export const PREVIEW_ZOOM_MIN = 1;
export const PREVIEW_ZOOM_MAX = 3;
export const PREVIEW_ZOOM_STEP = 0.25;

/** Масштаб відносно «за шириною екрана» (1 = сторінка на всю ширину), обмежений і округлений до сотих. */
export function clampZoom(z: number): number {
  if (!Number.isFinite(z)) return PREVIEW_ZOOM_MIN;
  return Math.round(Math.min(PREVIEW_ZOOM_MAX, Math.max(PREVIEW_ZOOM_MIN, z)) * 100) / 100;
}
