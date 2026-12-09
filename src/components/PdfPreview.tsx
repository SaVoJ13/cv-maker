import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  PREVIEW_START,
  PREVIEW_ZOOM_MAX,
  PREVIEW_ZOOM_MIN,
  PREVIEW_ZOOM_STEP,
  canvasPlan,
  clampZoom,
  eagerPageCount,
  lowMemory,
  maxDprFor,
  previewReducer,
} from '../domain/pdfPreview';
import type { MsgKey } from '../domain/i18n';
import { errorText } from '../export/errors';
import type { ExportedPdf, PdfDestination } from '../export/exportPdf';
import { openPdf, sharePdf } from '../export/pdfActions';
import type { PdfDoc } from '../export/pdfRender';
import { useStore } from '../store/StoreProvider';
import { Icon, Spinner } from './Icon';
import { useToast } from './Toast';
import { Dialog } from './ui';

/** Скільки чекаємо на pdf.js (завантаження модуля + відкриття документа), перш ніж показати запасний екран. */
const ENGINE_TIMEOUT_MS = 20_000;
/** Пауза після зміни масштабу перед перемальовуванням (під час жесту полотно просто розтягується). */
const REDRAW_DELAY_MS = 200;
/** Максимальна ширина сторінки «за шириною екрана» на великому моніторі. */
const MAX_PAGE_CSS = 820;

const WHERE: Record<PdfDestination, MsgKey> = {
  downloads: 'pv_downloads',
  share: 'pv_share_dest',
  browser: 'pv_browser',
};

function deviceMemory(): number | undefined {
  return (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
}

/** Звільняє растр полотна: WebView повертає пам'ять, лише коли розмір стає нульовим. */
function releaseCanvas(c: HTMLCanvasElement | undefined): void {
  if (!c) return;
  c.width = 0;
  c.height = 0;
  c.remove();
}

/**
 * Екран «CV готове»: справжній збережений PDF, намальований pdf.js сторінка за сторінкою.
 * Показується лише після успішного експорту (ворота пройдено, файл збережено).
 * Закриття: хрестик, Esc, «Назад до редагування» і системна кнопка «Назад» на Android.
 */
export function PdfPreview({ file, onClose }: { file: ExportedPdf; onClose: () => void }) {
  const { t } = useStore();
  const notify = useToast();
  const [state, dispatch] = useReducer(previewReducer, PREVIEW_START);
  const [zoom, setZoom] = useState(1);
  const [drawZoom, setDrawZoom] = useState(1);
  const [width, setWidth] = useState(0);
  const [ratio, setRatio] = useState(Math.SQRT2);
  /** Сторінки, на яких зараз є намальоване полотно (інакше — скелетон) */
  const [drawn, setDrawn] = useState<ReadonlySet<number>>(() => new Set());
  const [busy, setBusy] = useState<null | 'open' | 'share'>(null);

  const openRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const docRef = useRef<PdfDoc | null>(null);
  const slots = useRef(new Map<number, HTMLDivElement>());
  const canvases = useRef(new Map<number, HTMLCanvasElement>());
  /** Ключ «ширина:масштаб», з яким намальовано кожну сторінку */
  const drawnKey = useRef(new Map<number, string>());
  const visible = useRef(new Set<number>());
  const params = useRef({ width: 0, zoom: 1, pages: 0, zoomLive: 1 });
  const pumping = useRef(false);
  const cancelCurrent = useRef<(() => void) | null>(null);
  const alive = useRef(true);
  const failed = useRef(false);
  const live = useRef({ onClose });
  live.current = { onClose };

  const fail = useCallback((reason: 'memory' | 'engine' | 'render') => {
    if (failed.current) return;
    failed.current = true;
    cancelCurrent.current?.();
    for (const c of canvases.current.values()) releaseCanvas(c);
    canvases.current.clear();
    drawnKey.current.clear();
    const doc = docRef.current;
    docRef.current = null;
    void doc?.destroy();
    dispatch({ type: 'failed', reason });
  }, []);

  /** Малює по черзі сторінки, яким потрібне нове полотно: перші EAGER одразу, решту — коли видно. */
  const pump = useCallback(async () => {
    if (pumping.current) return;
    pumping.current = true;
    try {
      for (;;) {
        const doc = docRef.current;
        const { width: w, zoom: z, pages } = params.current;
        if (!alive.current || failed.current || !doc || w <= 0 || pages === 0) return;
        const key = `${w}:${z}`;
        const eager = eagerPageCount(pages);
        const wanted = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n <= eager || visible.current.has(n));
        const next = wanted.find((n) => drawnKey.current.get(n) !== key);
        if (next === undefined) return;

        const size = await doc.pageSize(next);
        const mem = deviceMemory();
        const plan = canvasPlan(w * z, size.width, size.height, window.devicePixelRatio || 1, maxDprFor(mem));
        // малюємо в нове полотно, а старе лишається на екрані до заміни (без блимання)
        const canvas = document.createElement('canvas');
        canvas.className = 'pv-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        if (!canvas.getContext('2d')) throw new Error('canvas 2d unavailable');
        const task = await doc.render(next, canvas, plan);
        cancelCurrent.current = task.cancel;
        let done: boolean;
        try {
          done = await task.promise;
        } catch (e) {
          releaseCanvas(canvas);
          throw e;
        } finally {
          cancelCurrent.current = null;
        }
        if (!done || !alive.current || failed.current) {
          releaseCanvas(canvas);
          return;
        }
        const slot = slots.current.get(next);
        releaseCanvas(canvases.current.get(next));
        canvases.current.set(next, canvas);
        slot?.appendChild(canvas);
        drawnKey.current.set(next, key);
        setDrawn((prev) => (prev.has(next) ? prev : new Set(prev).add(next)));
        dispatch({ type: 'pageRendered' });
      }
    } catch (e) {
      console.warn('PDF preview', e);
      if (alive.current) fail('render');
    } finally {
      pumping.current = false;
    }
  }, [fail]);

  // Відкриваємо документ pdf.js (модуль підвантажується лише тут)
  useEffect(() => {
    alive.current = true;
    failed.current = false;
    if (lowMemory(deviceMemory())) {
      fail('memory');
      return;
    }
    const timer = setTimeout(() => fail('engine'), ENGINE_TIMEOUT_MS);
    void (async () => {
      try {
        const { openPdfDoc } = await import('../export/pdfRender');
        const doc = await openPdfDoc(file.bytes);
        if (!alive.current || failed.current) {
          void doc.destroy();
          return;
        }
        clearTimeout(timer);
        docRef.current = doc;
        const size = await doc.pageSize(1);
        if (!alive.current || failed.current) return;
        setRatio(size.height / size.width);
        params.current.pages = doc.pages;
        dispatch({ type: 'loaded', pages: doc.pages });
      } catch (e) {
        console.warn('PDF preview', errorText(e));
        clearTimeout(timer);
        if (alive.current) fail('engine');
      }
    })();
    const canvasMap = canvases.current;
    const keys = drawnKey.current;
    return () => {
      alive.current = false;
      clearTimeout(timer);
      cancelCurrent.current?.();
      for (const c of canvasMap.values()) releaseCanvas(c);
      canvasMap.clear();
      keys.clear();
      const doc = docRef.current;
      docRef.current = null;
      void doc?.destroy();
    };
  }, [file, fail]);

  // Ширина області прокрутки → ширина сторінки «за шириною екрана»
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || typeof ResizeObserver !== 'function') return;
    const measure = () => {
      const cs = getComputedStyle(el);
      const inner = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      setWidth(Math.max(0, Math.min(MAX_PAGE_CSS, Math.floor(inner))));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [state.view]);

  // Масштаб: CSS-розмір змінюється одразу, перемальовування — після короткої паузи
  useEffect(() => {
    const id = setTimeout(() => setDrawZoom(zoom), REDRAW_DELAY_MS);
    return () => clearTimeout(id);
  }, [zoom]);

  // Нові ширина/масштаб/кількість сторінок: невидимі сторінки поза першими EAGER звільняємо, решту перемальовуємо
  useEffect(() => {
    params.current.width = width;
    params.current.zoom = drawZoom;
    if (state.pages === 0 || width === 0) return;
    const key = `${width}:${drawZoom}`;
    const eager = eagerPageCount(state.pages);
    let freed = false;
    for (const [n, k] of drawnKey.current) {
      if (k !== key && n > eager && !visible.current.has(n)) {
        releaseCanvas(canvases.current.get(n));
        canvases.current.delete(n);
        drawnKey.current.delete(n);
        freed = true;
      }
    }
    if (freed) setDrawn(new Set(canvases.current.keys()));
    void pump();
  }, [width, drawZoom, state.pages, pump]);

  // Ліниве малювання: стежимо, які сторінки біля видимої зони
  useEffect(() => {
    const root = scrollRef.current;
    if (!root || state.pages === 0 || typeof IntersectionObserver !== 'function') return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const n = Number((e.target as HTMLElement).dataset.page);
          if (e.isIntersecting) visible.current.add(n);
          else visible.current.delete(n);
        }
        void pump();
      },
      { root, rootMargin: '600px 0px' },
    );
    for (const el of slots.current.values()) io.observe(el);
    return () => io.disconnect();
  }, [state.pages, pump]);

  // Жест «щипок» двома пальцями: власний масштаб (сторінку застосунку браузер не збільшує)
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    let start: { dist: number; zoom: number } | null = null;
    const dist = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    const onStart = (e: TouchEvent) => {
      if (e.touches.length === 2) start = { dist: dist(e), zoom: params.current.zoomLive };
    };
    const onMove = (e: TouchEvent) => {
      if (!start || e.touches.length !== 2 || start.dist <= 0) return;
      e.preventDefault();
      setZoom(clampZoom((start.zoom * dist(e)) / start.dist));
    };
    const onEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) start = null;
    };
    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd, { passive: true });
    el.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
    };
  }, [state.view]);
  params.current.zoomLive = zoom;

  // Системна кнопка «Назад» на Android закриває екран. Поки слухач є, Capacitor не виходить із застосунку.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let mounted = true;
    let handle: { remove: () => Promise<void> } | null = null;
    void import('@capacitor/app')
      .then(({ App }) => App.addListener('backButton', () => live.current.onClose()))
      .then((h) => {
        if (mounted) handle = h;
        else void h.remove();
      })
      .catch((e: unknown) => console.warn(e));
    return () => {
      mounted = false;
      void handle?.remove();
    };
  }, []);

  const open = async () => {
    if (busy) return;
    setBusy('open');
    try {
      const outcome = await openPdf(file);
      if (outcome === 'no-app') notify(t('pv_no_app'), 7000);
    } catch (e) {
      console.error(e);
      notify(`${t('pv_open_fail')} (${errorText(e).slice(0, 140)})`, 9000, 'error');
    } finally {
      setBusy(null);
    }
  };

  const share = async () => {
    if (busy) return;
    setBusy('share');
    try {
      await sharePdf(file);
    } catch (e) {
      console.error(e);
      notify(`${t('pv_share_fail')} (${errorText(e).slice(0, 140)})`, 9000, 'error');
    } finally {
      setBusy(null);
    }
  };

  const step = (dir: 1 | -1) => setZoom((z) => clampZoom(z + dir * PREVIEW_ZOOM_STEP));
  const pages = Array.from({ length: state.pages }, (_, i) => i + 1);
  const fallback = state.view === 'fallback';
  const pageW = Math.max(1, Math.round(width * zoom));

  return (
    <Dialog
      title={t('pv_title')}
      titleId="pv-h"
      className="pdfview"
      closeLabel={t('close')}
      onClose={onClose}
      initialFocus={openRef}
      actions={
        <>
          <button type="button" id="pvBack" className="btn ghost" onClick={onClose}>
            <Icon name="arrow-left" size={16} />
            {t('pv_back')}
          </button>
          <button type="button" id="pvShare" className="btn" disabled={busy !== null} onClick={() => void share()}>
            {busy === 'share' ? <Spinner /> : <Icon name="upload" size={16} />}
            {t('saved_share')}
          </button>
          <button type="button" id="pvOpen" ref={openRef} className="btn primary" disabled={busy !== null} onClick={() => void open()}>
            {busy === 'open' ? <Spinner /> : <Icon name="file" size={16} />}
            {t('pv_open')}
          </button>
        </>
      }
    >
      <p className="pv-where">
        <Icon name="check" size={16} />
        <span>{t(WHERE[file.destination]).replace('{name}', file.fileName)}</span>
      </p>
      {fallback ? (
        <div className="pv-fallback" role="status">
          <Icon name="file" size={40} />
          <p>{t('pv_fallback')}</p>
        </div>
      ) : (
        <>
          <div className="pv-tools">
            <span className="sr-only" role="status" aria-live="polite">
              {state.view === 'loading' ? t('pv_loading') : ''}
            </span>
            <div className="zoomctl" role="group" aria-label={t('zoom_label')}>
              <button type="button" className="btn sm icon ghost" title={t('zoom_out')} aria-label={t('zoom_out')} disabled={zoom <= PREVIEW_ZOOM_MIN + 0.001} onClick={() => step(-1)}>
                <Icon name="zoom-out" size={16} />
              </button>
              <span className="zoomval" aria-live="polite">
                {Math.round(zoom * 100)}%
              </span>
              <button type="button" className="btn sm icon ghost" title={t('zoom_in')} aria-label={t('zoom_in')} disabled={zoom >= PREVIEW_ZOOM_MAX - 0.001} onClick={() => step(1)}>
                <Icon name="zoom-in" size={16} />
              </button>
              <button type="button" className="btn sm ghost" disabled={zoom === 1} onClick={() => setZoom(1)}>
                <Icon name="maximize" size={15} />
                {t('zoom_fit')}
              </button>
            </div>
          </div>
          <div className="pv-scroll" ref={scrollRef} role="region" aria-label={t('pv_region')} aria-busy={state.view === 'loading'} tabIndex={0}>
            {state.pages === 0 ? (
              <div className="pv-page skel" style={{ width: Math.max(1, width), aspectRatio: `1 / ${ratio}` }} aria-hidden="true" />
            ) : (
              pages.map((n) => (
                <div
                  key={n}
                  data-page={n}
                  ref={(el) => {
                    if (el) slots.current.set(n, el);
                    else slots.current.delete(n);
                  }}
                  className={`pv-page${drawn.has(n) ? '' : ' skel'}`}
                  style={{ width: pageW, aspectRatio: `1 / ${ratio}` }}
                  role="img"
                  aria-label={t('pv_page').replace('{n}', String(n)).replace('{total}', String(state.pages))}
                />
              ))
            )}
          </div>
        </>
      )}
    </Dialog>
  );
}
