import { safeNamePart } from './fileName';
import { printableCv } from './glyphs';
import type { Cv, TemplateId } from './types';
import { ACCENTS, DENSITY } from './constants';
import { SIDEBAR } from './templates';
import { contrastRatio, mixHex, tint } from './color';
import { DOC } from './docText';
import { extrasView } from './extrasView';
import { qrView } from './qrView';
import { QR_OVERLAP_PT, darkRuns, qrGeometry } from './qrLayout';
import {
  dateRange,
  documentClause,
  extraDetails,
  filledEducation,
  filledExperience,
  filledLanguages,
  levelLabel,
  lines,
  list,
  mainHas,
  showsPhoto,
  sideBlocks,
} from './cvOps';

/**
 * Definicja dokumentu dla pdfmake. Zwracamy zwykły obiekt, żeby warstwa domenowa
 * nie zależała od biblioteki; eksport (src/export/exportPdf.ts) rzutuje go na typ pdfmake.
 * PDF zawiera prawdziwy tekst (nie obraz), więc systemy ATS potrafią go odczytać.
 * Nagłówek, nazwisko i treść są zwykłym tekstem w kolejności czytania; w warstwie tła
 * (`background`) są tylko kolorowe prostokąty i dekoracje oraz zawartość pasków bocznych.
 */
export interface PdfDocDefinition {
  pageSize: 'A4';
  pageMargins: [number, number, number, number];
  content: unknown[];
  defaultStyle: Record<string, unknown>;
  info: Record<string, string>;
  footer: (currentPage: number, pageCount: number) => unknown;
  pageBreakBefore: (node: LaidOutNode, followingNodesOnPage: LaidOutNode[]) => boolean;
  background?: (currentPage: number) => unknown;
  /** Службове (не для pdfmake): «тримати з наступним» для вузлів бічної колонки */
  sideKeep?: boolean[];
}

const INK = '#1b1f24';
const GREY = '#555555';
const GOLD = '#C9A24B';
const GOLD_LIGHT = '#E8C97A';
const GOLD_LINE = '#B79B5B';
const CREAM = '#F7F2E8';
const NIGHT = '#15181E';
const STEEL = '#2B2F36';
const CREATIVE_SIDE = '#1E2430';
const PAGE_W = 595.28;
const PAGE_H = 841.89;

/** Paski boczne: szerokość, wewnętrzny margines i odstęp od treści głównej */
const SIDE_W: Partial<Record<TemplateId, number>> = { panel: 176, creative: 168, nordic: 176 };
const SIDE_PAD = 18;
/** Нижня межа бічної колонки від краю сторінки, pt (див. sidebarMeasureDoc) */
const SIDE_BOTTOM = 0;
const SIDE_GAP = 26;
const OUTER = 34;

type Node = Record<string, unknown>;

/** Абзац довший за це не склеюється із заголовком цілим (див. `section`). */
const GLUE_MAX_CHARS = 1200;

/** Кількість символів тексту вузла (рядок або масив фрагментів). */
function plainLength(n: unknown): number {
  const t = (n as { text?: unknown }).text;
  if (typeof t === 'string') return t.length;
  if (Array.isArray(t)) return t.reduce((sum: number, p) => sum + (typeof p === 'string' ? p.length : typeof (p as { text?: unknown }).text === 'string' ? ((p as { text: string }).text.length) : 0), 0);
  return 0;
}

/** Мінімальний вигляд вузла pdfmake для `pageBreakBefore`. */
interface LaidOutNode {
  headlineLevel?: number;
}

/**
 * Заголовок розділу (headlineLevel 1) не лишається сам унизу сторінки: якщо на цій сторінці
 * після нього не починається перший елемент розділу (headlineLevel 2), заголовок переходить
 * на наступну сторінку. Параметр `followingNodesOnPage` потрібен, щоб pdfmake його заповнив.
 */
export function keepHeadingWithContent(node: LaidOutNode, followingNodesOnPage: LaidOutNode[]): boolean {
  return node.headlineLevel === 1 && !followingNodesOnPage.some((n) => n.headlineLevel === 2);
}

/**
 * Розкладка, яку не можна обчислити без вимірювання шрифтом (її підбирає src/export/pdfPlan.ts).
 * - sidePages: скільки вузлів бічної колонки на кожній сторінці (за замовчуванням — усі на 1-й, як раніше);
 * - extraPages: скільки порожніх сторінок додати в кінці, щоб продовженню бічної колонки було де стати.
 */
export interface PdfLayoutOptions {
  sidePages?: number[];
  extraPages?: number;
  /**
   * Для сторінки продовження (індекс = номер сторінки − 1): після якого вузла верхнього рівня content вставити
   * продовження бічної колонки. Вставляємо в потік (абсолютне положення, місця не займає), а не у фон:
   * фон нової сторінки pdfmake розкладає посеред списку, і маркер «•» пункту перескакує на рядок фону.
   */
  sideAnchors?: (number | undefined)[];
}

/** Діапазон вузлів бічної колонки для сторінки page (1, 2…), або null, якщо на ній бічної колонки немає. */
export function sideRange(total: number, page: number, sidePages?: number[]): [number, number] | null {
  if (!sidePages || !sidePages.length) return page === 1 && total > 0 ? [0, total] : null;
  let from = 0;
  for (let i = 0; i < sidePages.length; i++) {
    const to = i === sidePages.length - 1 ? total : Math.min(total, from + sidePages[i]!);
    if (i + 1 === page) return to > from ? [from, to] : null;
    from = to;
  }
  return null;
}

/**
 * Скільки вузлів бічної колонки (починаючи з from) вміщається на сторінку, за сторінками, на які pdfmake
 * поклав кожен вузол у документі для вимірювання (sidebarMeasureDoc). Заголовок не лишається сам унизу:
 * вузли з keepWithNext переходять разом із наступним. Щонайменше один вузол, щоб не зациклитись.
 */
export function sideFit(pagesOfNode: (number[] | undefined)[], keepWithNext: boolean[], from: number): number {
  let n = 0;
  while (from + n < pagesOfNode.length && (pagesOfNode[from + n] ?? [1]).every((p) => p === 1)) n++;
  if (from + n >= pagesOfNode.length) return n;
  while (n > 0 && keepWithNext[from + n - 1]) n--;
  return Math.max(1, n);
}

/**
 * Розрядка (characterSpacing) не більша за 6 % розміру шрифту: інакше pdf.js (Firefox, переглядачі),
 * pdfminer (частина ATS) і pdftotext копіюють заголовок як «P O D S U M…». Межу знайдено
 * експериментом tests/audit/spacing-experiment.ts (ламається з ~6,5 %; PDF-10).
 */
export const TRACK_MAX = 0.06;
export function track(spacing: number, fontSize: number): number {
  return Math.min(spacing, Math.round(fontSize * TRACK_MAX * 100) / 100);
}

/**
 * Мінімально змінений колір тексту fg на тлі bg: якщо контраст уже ≥ 4,7:1 (WCAG 4,5 + запас на згладжування й рендер),
 * колір той самий; інакше крок за кроком (1 %) змішуємо його з toward (білим для світлого тексту, чорним для сірого).
 */
export function readable(fg: string, bg: string, toward = '#FFFFFF', min = 4.7): string {
  let c = fg;
  for (let t = 0.01; contrastRatio(c, bg) < min && t <= 1; t += 0.01) c = mixHex(fg, toward, t);
  return c;
}

export function buildPdfDocument(cv: Cv, photoPng?: string, opts: PdfLayoutOptions = {}): PdfDocDefinition {
  // символи, яких немає у шрифті (емодзі), прибираємо: інакше в PDF порожні прямокутники (PDF-04)
  cv = printableCv(cv);
  const L = DOC[cv.lang];
  const d = cv.data;
  const b = d.basics;
  const ac = ACCENTS[cv.accent];
  const k = DENSITY[cv.density];
  const tpl = cv.tpl;
  const side = SIDEBAR[tpl];
  const sideW = SIDE_W[tpl] ?? 0;
  const has = mainHas(tpl);
  const photo = showsPhoto(cv) ? photoPng : undefined;
  const scale = b.photoSize / 100;
  const headD = Math.round(84 * scale);
  /** Średnica w panelu nie może przekroczyć szerokości paska */
  const panelD = Math.min(Math.round(108 * scale), sideW - 2 * SIDE_PAD);

  const margins: [number, number, number, number] =
    side === 'left' ? [sideW + SIDE_GAP, 40, OUTER, 44] : side === 'right' ? [40, 40, sideW + SIDE_GAP, 44] : [40, 40, 40, 44];
  const contentW = PAGE_W - margins[0] - margins[2];
  const content: Node[] = [];

  const contactParts = [b.email, b.phone, b.city, b.link].filter(Boolean);
  const contact = contactParts.join('   •   ');
  const extraRows = extraDetails(b, L).map((r) => `${r.label}: ${r.value}`);
  const extra = extraRows.join('   •   ');

  const rule = (width: number, color: string, margin: number[], w = contentW): Node => ({
    canvas: [{ type: 'line', x1: 0, y1: 0, x2: w, y2: 0, lineWidth: width, lineColor: color }],
    margin,
  });

  const photoNode = (diam: number): Node => ({ width: diam, image: photo, fit: [diam, diam] });

  /** Nagłówek na całą szerokość arkusza (ujemne marginesy równoważą marginesy strony). */
  const bleed = (bg: string, stack: Node[], stripe?: { h: number; color: string; top?: boolean }): Node => {
    const cell: Node = photo
      ? { columns: [{ width: '*', stack }, photoNode(headD)], columnGap: 16 }
      : { stack };
    const body: Node[][] = [[cell]];
    // смуга акценту: знизу (за замовчуванням) або зверху (top)
    const top = Boolean(stripe?.top);
    if (stripe) {
      if (top) body.unshift([{ text: '', fontSize: 1 }]);
      else body.push([{ text: '', fontSize: 1 }]);
    }
    const half = stripe ? (stripe.h - 1.25) / 2 : 0;
    const isMain = (i: number): boolean => i === (top ? 1 : 0);
    return {
      table: { widths: ['*'], body },
      margin: [-margins[0], -margins[1], -margins[2], 0],
      layout: {
        hLineWidth: () => 0,
        vLineWidth: () => 0,
        paddingLeft: () => margins[0],
        paddingRight: () => margins[2],
        paddingTop: (i: number) => (isMain(i) ? (top ? 22 : 34) : half),
        paddingBottom: (i: number) => (isMain(i) ? 18 : half),
        fillColor: (i: number) => (isMain(i) ? bg : stripe?.color ?? bg),
      },
    };
  };

  /* ---------- nagłówek ---------- */
  const stackOf = (name: Node, title: string, titleStyle: Node, contactColor: string, extraColor: string): Node[] => {
    const st: Node[] = [name];
    if (title) st.push({ text: title, margin: [0, 3, 0, 0], ...titleStyle });
    if (contact) st.push({ text: contact, fontSize: 9.5, color: contactColor, margin: [0, 8, 0, 0] });
    if (extra) st.push({ text: extra, fontSize: 8.5, color: extraColor, margin: [0, 4, 0, 0] });
    return st;
  };

  if (tpl === 'modern') {
    const stack = stackOf({ text: b.name, fontSize: 24, bold: true, color: '#ffffff' }, b.title, { fontSize: 12.5, color: '#ffffff' }, readable('#E9EEF3', ac), readable('#D5DDE6', ac));
    const cell: Node = photo ? { columns: [{ width: '*', stack }, photoNode(headD)], columnGap: 16 } : { stack };
    content.push({
      table: { widths: ['*'], body: [[cell]] },
      layout: {
        hLineWidth: () => 0,
        vLineWidth: () => 0,
        paddingLeft: () => 18,
        paddingRight: () => 18,
        paddingTop: () => 16,
        paddingBottom: () => 16,
        fillColor: () => ac,
      },
    });
  } else if (tpl === 'executive') {
    content.push(
      bleed(ac, stackOf({ text: b.name, fontSize: 25, bold: true, color: GOLD_LIGHT }, b.title, { fontSize: 12.5, color: '#ffffff' }, readable('#EEF2F7', ac), readable('#D5DDE6', ac))),
    );
  } else if (tpl === 'bold') {
    content.push(
      bleed(
        NIGHT,
        stackOf(
          { text: b.name.toUpperCase(), fontSize: 25, bold: true, color: '#ffffff', characterSpacing: track(1.2, 25) },
          b.title.toUpperCase(),
          { fontSize: 11.5, color: '#D9DEE5', characterSpacing: track(1.2, 11.5) },
          '#C9CED6',
          '#B4BAC3',
        ),
        { h: 6, color: ac },
      ),
    );
  } else if (tpl === 'industrial') {
    content.push(
      bleed(
        STEEL,
        stackOf(
          { text: b.name, fontSize: 26, bold: true, color: '#ffffff' },
          b.title.toUpperCase(),
          { fontSize: 11.5, color: '#E3E7EC', characterSpacing: track(1.2, 11.5) },
          '#D3D8DF',
          '#BFC6CF',
        ),
        { h: 9, color: ac },
      ),
    );
  } else if (tpl === 'driver') {
    const stack = stackOf({ text: b.name, fontSize: 25, bold: true, color: INK }, b.title, { fontSize: 12.5, color: ac }, '#444444', GREY);
    content.push(photo ? { columns: [{ width: '*', stack }, photoNode(headD)], columnGap: 16 } : { stack });
    content.push(rule(3, ac, [0, 10, 0, 0]));
  } else if (tpl === 'trades') {
    content.push(
      bleed(
        tint(ac),
        stackOf({ text: b.name, fontSize: 26, bold: true, color: INK }, b.title.toUpperCase(), { fontSize: 11.5, bold: true, color: ac, characterSpacing: track(1.1, 11.5) }, '#444444', GREY),
        { h: 14, color: ac, top: true },
      ),
    );
  } else if (tpl === 'student') {
    const stack = stackOf({ text: b.name, fontSize: 24, bold: true, color: INK }, b.title, { fontSize: 12, bold: true, color: ac }, '#444444', GREY);
    content.push(photo ? { columns: [{ width: '*', stack }, photoNode(headD)], columnGap: 16 } : { stack });
    content.push(rule(0.8, '#D5D9DF', [0, 8, 0, 0]));
  } else if (tpl === 'elegant') {
    const mid = contentW / 2;
    content.push({ text: b.name.toUpperCase(), fontSize: 22, characterSpacing: track(3.5, 22), alignment: 'center', color: INK });
    if (b.title) content.push({ text: b.title, fontSize: 12.5, italics: true, color: ac, alignment: 'center', margin: [0, 4, 0, 0] });
    content.push({
      canvas: [
        { type: 'line', x1: mid - 65, y1: 5, x2: mid + 65, y2: 5, lineWidth: 0.8, lineColor: GOLD_LINE },
        {
          type: 'polyline',
          closePath: true,
          lineWidth: 0.5,
          lineColor: GOLD_LINE,
          color: GOLD_LINE,
          points: [
            { x: mid, y: 1.5 },
            { x: mid + 3.5, y: 5 },
            { x: mid, y: 8.5 },
            { x: mid - 3.5, y: 5 },
          ],
        },
      ],
      margin: [0, 9, 0, 0],
    });
    if (contact) content.push({ text: contact, fontSize: 9.5, color: '#444444', alignment: 'center', margin: [0, 8, 0, 0] });
    if (extra) content.push({ text: extra, fontSize: 8.5, color: GREY, alignment: 'center', margin: [0, 3, 0, 0] });
  } else if (tpl === 'technical') {
    const right: Node[] = contactParts.map((c) => ({ text: c, fontSize: 9.5, color: '#444444', alignment: 'right' }));
    for (const r of extraRows) right.push({ text: r, fontSize: 8.5, color: GREY, alignment: 'right' });
    const left: Node[] = [{ text: b.name, fontSize: 25, bold: true, color: INK }];
    if (b.title) left.push({ text: b.title, fontSize: 12.5, color: ac, margin: [0, 3, 0, 0] });
    content.push({ columns: [{ width: '*', stack: left }, { width: 'auto', stack: right }], columnGap: 20 });
    content.push(rule(2.5, ac, [0, 10, 0, 0]));
  } else if (tpl === 'ats') {
    content.push({ text: b.name, fontSize: 22, bold: true, color: '#000000' });
    if (b.title) content.push({ text: b.title, fontSize: 12, color: '#333333', margin: [0, 3, 0, 0] });
    if (contact) content.push({ text: contact, fontSize: 10, color: '#222222', margin: [0, 7, 0, 0] });
    if (extra) content.push({ text: extra, fontSize: 9, color: '#444444', margin: [0, 3, 0, 0] });
  } else if (tpl === 'panel') {
    content.push({ text: b.name, fontSize: 24, bold: true, color: INK });
    if (b.title) content.push({ text: b.title, fontSize: 12, color: GREY, margin: [0, 3, 0, 0] });
    content.push(rule(0.8, '#D5D9DF', [0, 10, 0, 0]));
  } else if (tpl === 'creative') {
    content.push({ text: b.name, fontSize: 28, bold: true, color: ac });
    if (b.title) content.push({ text: b.title, fontSize: 12.5, color: GREY, margin: [0, 3, 0, 0] });
    content.push(rule(2, ac, [0, 10, 0, 0], 44));
  } else if (tpl === 'nordic') {
    const text: Node[] = [{ text: b.name, fontSize: 24, bold: true, color: INK }];
    if (b.title) text.push({ text: b.title, fontSize: 12.5, color: ac, margin: [0, 3, 0, 0] });
    const pad = Math.max(0, (headD - 42) / 2);
    content.push({
      columns: [
        photo ? photoNode(headD) : { width: 0, text: '' },
        { width: '*', stack: text, margin: [0, photo ? pad : 0, 0, 0] },
      ],
      columnGap: photo ? 18 : 0,
    });
    content.push(rule(0.8, '#D5D9DF', [0, 10, 0, 0]));
  } else {
    const minimal = tpl === 'minimal';
    const alignment = minimal ? 'center' : 'left';
    content.push({
      text: minimal ? b.name.toUpperCase() : b.name,
      fontSize: minimal ? 21 : 25,
      bold: !minimal,
      characterSpacing: minimal ? track(2.5, 21) : 0,
      alignment,
      color: INK,
    });
    if (b.title) {
      content.push({ text: b.title, fontSize: 12.5, color: minimal ? GREY : ac, alignment, margin: [0, 3, 0, 0] });
    }
    if (contact) content.push({ text: contact, fontSize: 9.5, color: '#444444', alignment, margin: [0, 7, 0, 0] });
    if (extra) content.push({ text: extra, fontSize: 8.5, color: GREY, alignment, margin: [0, 3, 0, 0] });
  }

  /* ---------- nagłówki sekcji ---------- */
  const heading = (text: string): Node[] => {
    const up = text.toUpperCase();
    const top = (tpl === 'industrial' ? 12 : 16) * k;
    switch (tpl) {
      case 'classic':
        return [
          { text: up, fontSize: 10.5, bold: true, color: ac, characterSpacing: track(1.1, 10.5), margin: [0, top, 0, 2] },
          rule(1, ac, [0, 0, 0, 6]),
        ];
      case 'modern':
        return [{ text: up, fontSize: 11, bold: true, color: ac, characterSpacing: track(1.2, 11), margin: [0, top, 0, 5] }];
      case 'panel':
        return [
          { text, fontSize: 12.5, bold: true, color: INK, margin: [0, top, 0, 3] },
          rule(0.8, '#D5D9DF', [0, 0, 0, 7]),
        ];
      case 'creative':
        return [
          { text: up, fontSize: 10.5, bold: true, color: ac, characterSpacing: track(1.2, 10.5), margin: [0, top, 0, 2] },
          rule(1.6, ac, [0, 0, 0, 6]),
        ];
      case 'nordic':
        return [
          { text: up, fontSize: 10, bold: true, color: ac, characterSpacing: track(1.3, 10), margin: [0, top, 0, 2] },
          rule(0.7, '#D5D9DF', [0, 0, 0, 6]),
        ];
      case 'technical':
        return [
          { text: up, fontSize: 10.5, bold: true, color: INK, characterSpacing: track(1.2, 10.5), margin: [0, top, 0, 2] },
          rule(2.5, ac, [0, 2, 0, 6], 28),
        ];
      case 'ats':
        return [
          { text: up, fontSize: 10.5, bold: true, color: '#000000', characterSpacing: track(1, 10.5), margin: [0, top, 0, 2] },
          rule(0.6, '#8A8F96', [0, 0, 0, 6]),
        ];
      case 'executive':
        return [
          { text: up, fontSize: 10.5, bold: true, color: ac, characterSpacing: track(1.2, 10.5), margin: [0, top, 0, 2] },
          rule(2.5, GOLD, [0, 2, 0, 6], 36),
        ];
      case 'bold':
        return [
          {
            columns: [
              { width: 12, canvas: [{ type: 'rect', x: 0, y: 2.5, w: 7, h: 7, color: ac }] },
              { width: '*', text: up, fontSize: 11, bold: true, color: NIGHT, characterSpacing: track(1.2, 11) },
            ],
            margin: [0, top, 0, 6],
          },
        ];
      case 'driver':
        return [
          {
            columns: [
              { width: 9, canvas: [{ type: 'rect', x: 0, y: 0, w: 4, h: 13, color: ac }] },
              { width: '*', text: up, fontSize: 10.5, bold: true, color: INK, characterSpacing: track(1.2, 10.5) },
            ],
            margin: [0, top, 0, 6],
          },
        ];
      case 'student':
        return [
          {
            table: { widths: ['*'], body: [[{ text: up, fontSize: 10.5, bold: true, color: ac, characterSpacing: track(1.1, 10.5) }]] },
            layout: {
              hLineWidth: () => 0,
              vLineWidth: () => 0,
              paddingLeft: () => 8,
              paddingRight: () => 8,
              paddingTop: () => 3,
              paddingBottom: () => 3,
              fillColor: () => tint(ac),
            },
            margin: [0, top, 0, 7],
          },
        ];
      case 'trades':
        return [
          {
            table: { widths: ['auto'], body: [[{ text: up, fontSize: 10.5, bold: true, color: ac, characterSpacing: track(1.1, 10.5) }]] },
            layout: {
              hLineWidth: () => 1.2,
              vLineWidth: () => 1.2,
              hLineColor: () => ac,
              vLineColor: () => ac,
              paddingLeft: () => 7,
              paddingRight: () => 7,
              paddingTop: () => 2,
              paddingBottom: () => 2,
            },
            margin: [0, top, 0, 7],
          },
        ];
      case 'industrial':
        return [
          {
            table: { widths: ['*'], body: [[{ text: up, fontSize: 10.5, bold: true, color: '#ffffff', characterSpacing: track(1.2, 10.5) }]] },
            layout: {
              hLineWidth: () => 0,
              vLineWidth: () => 0,
              paddingLeft: () => 8,
              paddingRight: () => 8,
              paddingTop: () => 3,
              paddingBottom: () => 3,
              fillColor: () => ac,
            },
            margin: [0, top, 0, 7],
          },
        ];
      case 'elegant': {
        const mid = contentW / 2;
        return [
          { text: up, fontSize: 10.5, color: ac, characterSpacing: track(2.4, 10.5), alignment: 'center', margin: [0, top, 0, 3] },
          {
            canvas: [{ type: 'line', x1: mid - 22, y1: 0, x2: mid + 22, y2: 0, lineWidth: 0.8, lineColor: GOLD_LINE }],
            margin: [0, 0, 0, 7],
          },
        ];
      }
      default:
        return [
          { text: up, fontSize: 9, color: GREY, characterSpacing: track(1.8, 9), margin: [0, top, 0, 2] },
          rule(0.5, '#BFC5CC', [0, 0, 0, 6]),
        ];
    }
  };

  /**
   * Розділ: заголовок не лишається сам унизу сторінки, а великий перший елемент не склеюється
   * цілим, тож не створює порожнини й не обрізається. Неподільною є лише пара «заголовок + перший
   * рядок/пункт першого елемента»:
   *  - запис (досвід, освіта): заголовок + перший рядок запису (посада й дати), решта запису вільно;
   *  - список (курси): заголовок + перший пункт;
   *  - короткий неподільний блок (Minimalist): заголовок + цей блок;
   *  - короткий абзац (до 1200 символів, це кілька рядків): заголовок + абзац;
   *  - дуже довгий абзац не склеюємо (неподільний блок вищий за сторінку обрізався б): заголовок
   *    позначено headlineLevel 1, абзац — 2, і `pageBreakBefore` переносить заголовок, якщо перший
   *    рядок абзацу вже не вміщується на цій сторінці.
   */
  const section = (title: string, nodes: Node[]): void => {
    const [first, ...rest] = nodes;
    if (first === undefined) {
      content.push(...heading(title));
      return;
    }
    const f = first as { unbreakable?: boolean; stack?: Node[]; ul?: unknown[]; margin?: number[] };
    if (f.unbreakable === true) {
      content.push({ stack: [...heading(title), first], unbreakable: true }, ...rest);
    } else if (Array.isArray(f.stack) && f.stack.length > 0) {
      const tail = f.stack.slice(1);
      content.push({ stack: [...heading(title), f.stack[0]], unbreakable: true, ...(tail.length ? {} : { margin: f.margin }) });
      if (tail.length) content.push({ ...f, stack: tail }, ...rest);
      else content.push(...rest);
    } else if (Array.isArray(f.ul) && f.ul.length > 0) {
      const more = f.ul.slice(1);
      const lead = { ...f, ul: [f.ul[0]], ...(more.length && f.margin ? { margin: [f.margin[0], f.margin[1], f.margin[2], 0] } : {}) };
      content.push({ stack: [...heading(title), lead], unbreakable: true });
      if (more.length) content.push({ ...f, ul: more }, ...rest);
      else content.push(...rest);
    } else if (plainLength(first) <= GLUE_MAX_CHARS) {
      content.push({ stack: [...heading(title), first], unbreakable: true }, ...rest);
    } else {
      content.push({ stack: heading(title), unbreakable: true, headlineLevel: 1 }, { ...first, headlineLevel: 2 }, ...rest);
    }
  };

  const markerColor = tpl === 'ats' ? '#111111' : tpl === 'executive' ? GOLD : tpl === 'elegant' ? GOLD_LINE : ac;
  const orgColor = tpl === 'technical' ? ac : '#444444';
  const dateStyle: Node = tpl === 'bold' ? { color: ac, bold: true } : { color: GREY };

  const entry = (role: string, org: string, dates: string, bullets: string[]): Node => {
    const roleStack: Node[] = [{ text: role, bold: true, fontSize: 10.5 }];
    if (org) roleStack.push({ text: org, color: orgColor, fontSize: 10, italics: tpl === 'panel' });
    if (tpl === 'minimal') {
      const head = (inner: Node[]): Node => ({
        columns: [
          { width: 82, text: dates, fontSize: 9, color: GREY, margin: [0, 1, 0, 0] },
          { width: '*', stack: inner },
        ],
        columnGap: 10,
      });
      // короткий запис (до 4 пунктів) не розривається між сторінками
      if (bullets.length <= 4) {
        const inner: Node[] = roleStack.slice();
        if (bullets.length) inner.push({ ul: bullets, markerColor, margin: [0, 3, 0, 0] });
        return { ...head(inner), margin: [0, 0, 0, 8 * k], unbreakable: true };
      }
      // великий запис: рядок із датою й посадою окремо, пункти нижче (з тим самим відступом), тож пункти переносяться вільно
      return {
        stack: [{ ...head(roleStack), unbreakable: true }, { ul: bullets, markerColor, margin: [92, 3, 0, 0] }],
        margin: [0, 0, 0, 8 * k],
      };
    }
    const stack: Node[] = [
      {
        columns: [
          { width: '*', stack: roleStack },
          { width: 'auto', text: dates, fontSize: 9.5, ...dateStyle },
        ],
        columnGap: 10,
      },
    ];
    if (bullets.length) stack.push({ ul: bullets, markerColor, margin: [8, 3, 0, 0] });
    return { stack, margin: [0, 0, 0, 8 * k] };
  };

  /* ---------- treść ---------- */
  if (d.summary.trim()) section(L.summary, [{ text: d.summary.trim() }]);

  // блоки з додаткових даних: що саме друкується, вирішує extrasView (так само, як у прев'ю)
  const ex = extrasView(cv);
  for (const blk of [ex.driver, ex.tech]) {
    if (!blk) continue;
    section(
      blk.title,
      blk.rows.map((r) => ({ text: [{ text: `${r.label}: `, bold: true }, r.value], margin: [0, 0, 0, 3] })),
    );
  }

  const exp = filledExperience(d);
  const addExp = (): void => {
    if (!exp.length) return;
    section(
      L.exp,
      exp.map((e) => entry(e.role, [e.company, e.city].filter(Boolean).join(', '), dateRange(e, L), lines(e.bullets))),
    );
  };

  const edu = filledEducation(d);
  const addEdu = (): void => {
    if (!edu.length) return;
    section(
      L.edu,
      edu.map((e) => {
        const title = [e.degree, e.field].filter(Boolean).join(', ') || e.school;
        const org = e.degree || e.field ? e.school : '';
        return entry(title, org, dateRange({ from: e.from, to: e.to }, L), []);
      }),
    );
  };

  // Student: освіта, потім курси й проєкти, потім досвід; в інших шаблонах досвід, потім освіта
  if (tpl === 'student') {
    addEdu();
    if (ex.courses) section(ex.courses.title, [{ ul: ex.courses.lines, markerColor, margin: [8, 0, 0, 3] }]);
    addExp();
  } else {
    addExp();
    addEdu();
  }

  const hard = list(d.skillsHard);
  const soft = list(d.skillsSoft);
  const skills: Node[] = [];
  if (hard.length) skills.push({ text: [{ text: `${L.hard}: `, bold: true }, hard.join(', ')], margin: [0, 0, 0, 3] });
  if (soft.length) skills.push({ text: [{ text: `${L.soft}: `, bold: true }, soft.join(', ')], margin: [0, 0, 0, 3] });
  if (has.skills && skills.length) section(L.skills, skills);

  const langs = filledLanguages(d);
  if (has.langs && langs.length) {
    section(L.lang, [{ text: langs.map((l) => `${l.name} – ${levelLabel(l.level, L)}`).join('   •   ') }]);
  }
  if (has.interests && d.interests.trim()) section(L.interests, [{ text: d.interests.trim() }]);

  // QR: в кінці основної колонки, однаково в усіх шаблонах; векторний, із суцільними горизонтальними серіями
  const qr = qrView(cv);
  if (qr) {
    const g = qrGeometry(qr.matrix.size);
    const rects: Node[] = [{ type: 'rect', x: 0, y: 0, w: g.total, h: g.total, color: '#FFFFFF' }];
    for (const r of darkRuns(qr.matrix)) {
      rects.push({ type: 'rect', x: g.quiet + r.col * g.module, y: g.quiet + r.row * g.module, w: r.len * g.module, h: g.module + QR_OVERLAP_PT, color: '#000000' });
    }
    const caption: Node[] = [];
    if (qr.label) caption.push({ text: qr.label, bold: true, margin: [0, 0, 0, 2] });
    caption.push({ text: qr.display, link: qr.url, color: ac, decoration: 'underline', fontSize: 9.5 });
    content.push({
      columns: [
        { width: g.total, canvas: rects },
        { width: '*', stack: caption, margin: [0, g.quiet, 0, 0] },
      ],
      columnGap: 10,
      unbreakable: true,
      margin: [0, 12 * k, 0, 0],
    });
  }

  // режим «без клаузули»: ні лінії, ні тексту
  const clause = documentClause(cv);
  if (clause) {
    // лінія й клаузула — одним неподільним блоком: клаузула не розривається між сторінками (аудит PDF-12)
    content.push({
      stack: [rule(0.5, tpl === 'elegant' ? '#D9CFB8' : '#D5D9DF', [0, 0, 0, 6]), { text: clause, fontSize: 8, italics: true, color: '#666666' }],
      // відступ — на блоці, як раніше на лінії: на початку сторінки pdfmake його не додає
      margin: [0, 18 * k, 0, 0],
      unbreakable: true,
    });
  }

  /* ---------- вміст бічної колонки: окремі вузли, щоб залишок можна було перенести на наступну сторінку ---------- */
  const sideInnerW = sideW - 2 * SIDE_PAD;
  const sideY0 = tpl === 'creative' ? 44 : 34;
  const sideX = (side === 'left' ? 0 : PAGE_W - sideW) + SIDE_PAD;
  /** Новий набір вузлів на кожен виклик (pdfmake змінює вузли під час розкладки); keep — «тримати з наступним». */
  const sideNodes = (): { nodes: Node[]; keep: boolean[] } => {
    const nodes: Node[] = [];
    const keep: boolean[] = [];
    const add = (node: Node, withNext = false) => {
      nodes.push(node);
      keep.push(withNext);
    };
    const light = tpl !== 'nordic';
    const textColor = light ? '#ffffff' : INK;
    const subColor = light ? readable('#E6EAF0', tpl === 'creative' ? CREATIVE_SIDE : ac) : '#444444';
    const sideHeading = (text: string, top: number) => {
      if (light) {
        add({ text, fontSize: 11, bold: true, color: '#ffffff', margin: [0, top, 0, 3] }, true);
        add(rule(tpl === 'creative' ? 1.6 : 0.8, tpl === 'creative' ? ac : '#ffffff', [0, 0, 0, 7], sideInnerW), true);
      } else {
        add({ text: text.toUpperCase(), fontSize: 9.5, bold: true, color: ac, characterSpacing: track(1.2, 9.5), margin: [0, top, 0, 3] }, true);
        add(rule(0.8, ac, [0, 0, 0, 7], sideInnerW), true);
      }
    };
    if (photo && tpl === 'panel') add({ image: photo, width: panelD, height: panelD, alignment: 'center', margin: [0, 0, 0, 18] });
    sideBlocks(cv, L).forEach((blk, i) => {
      sideHeading(blk.title, i === 0 ? 0 : 18);
      if (blk.kind === 'rows') {
        for (const r of blk.rows) {
          add({ text: r.label, fontSize: 8.5, bold: true, color: textColor, margin: [0, 5, 0, 0] }, true);
          add({ text: r.value, fontSize: 8.5, color: subColor });
        }
      } else if (blk.kind === 'langs') {
        for (const l of blk.langs) {
          add({
            columns: [
              { width: '*', text: l.name, fontSize: 8.5, bold: true, color: textColor },
              { width: 'auto', text: l.level, fontSize: 8.5, color: subColor },
            ],
            columnGap: 6,
            margin: [0, 3, 0, 0],
          });
        }
      } else {
        for (const item of blk.items) add({ text: item, fontSize: 8.5, bold: tpl === 'panel', color: textColor, margin: [0, 3, 0, 0] });
      }
    });
    return { nodes, keep };
  };
  const sideKeep = side ? sideNodes().keep : [];
  /** Блок бічної колонки для сторінки page (абсолютне положення) або null. */
  const sideBlock = (page: number): Node | null => {
    const range = side ? sideRange(sideKeep.length, page, opts.sidePages) : null;
    if (!range) return null;
    return { absolutePosition: { x: sideX, y: sideY0 }, columns: [{ width: sideInnerW, stack: sideNodes().nodes.slice(range[0], range[1]) }] };
  };

  // порожні сторінки в кінці: лише коли продовженню бічної колонки бракує сторінок (див. src/export/pdfPlan.ts)
  for (let i = 0; i < (opts.extraPages ?? 0); i++) content.push({ text: '', pageBreak: 'before' });

  // продовження бічної колонки в потоці: після вузла-якоря (з кінця, щоб індекси не зсувались)
  const anchored = (opts.sideAnchors ?? [])
    .map((at, i) => ({ at, page: i + 1 }))
    .filter((a): a is { at: number; page: number } => a.page > 1 && a.at !== undefined)
    .sort((x, y) => y.at - x.at);
  for (const a of anchored) {
    const block = sideBlock(a.page);
    if (block) content.splice(a.at + 1, 0, block);
  }

  /* ---------- tło: kolorowe prostokąty i paski boczne (zawartość paska tylko na pierwszej stronie) ---------- */
  const layers = (currentPage: number): Node[] => {
    const out: Node[] = [];
    if (tpl === 'elegant') {
      out.push({ canvas: [{ type: 'rect', x: 0, y: 0, w: PAGE_W, h: PAGE_H, color: CREAM }], absolutePosition: { x: 0, y: 0 } });
    }
    if (side) {
      const bg = tpl === 'creative' ? CREATIVE_SIDE : tpl === 'nordic' ? tint(ac) : ac;
      const x0 = side === 'left' ? 0 : PAGE_W - sideW;
      out.push({ canvas: [{ type: 'rect', x: 0, y: 0, w: sideW, h: PAGE_H, color: bg }], absolutePosition: { x: x0, y: 0 } });
      if (tpl === 'creative') {
        out.push({ canvas: [{ type: 'rect', x: 0, y: 0, w: PAGE_W, h: 8, color: ac }], absolutePosition: { x: 0, y: 0 } });
      }
      // 1-ша сторінка (і продовження без якоря) — у фоні; продовження з якорем вставлене в content
      const block = currentPage === 1 || opts.sideAnchors?.[currentPage - 1] === undefined ? sideBlock(currentPage) : null;
      if (block) out.push(block);
    }
    return out;
  };
  const needsBackground = tpl === 'elegant' || side !== undefined;

  return {
    pageSize: 'A4',
    pageMargins: margins,
    content,
    defaultStyle: { font: 'Roboto', fontSize: tpl === 'ats' ? 10.5 : 10, lineHeight: 1.25, color: INK },
    pageBreakBefore: keepHeadingWithContent,
    info: { title: `CV ${b.name}`.trim(), author: b.name, subject: 'CV' },
    footer: (currentPage, pageCount) =>
      pageCount > 1
        ? { text: `${currentPage} / ${pageCount}`, alignment: 'center', fontSize: 8, color: readable('#999999', tpl === 'elegant' ? CREAM : '#FFFFFF', '#000000'), margin: [0, 14, 0, 0] }
        : { text: '', fontSize: 1 },
    ...(needsBackground ? { background: (currentPage: number) => ({ stack: layers(currentPage) }) } : {}),
    ...(side ? { sideKeep } : {}),
  };
}

/**
 * Документ для вимірювання бічної колонки: її вузли (з from) у сторінці завширшки як колонка й заввишки як
 * доступне місце (на 1-й сторінці і на наступних). pdfmake розкладає їх так само, як у фоні справжнього документа,
 * а `id` вузла (side:<номер>) дозволяє дізнатися, на яку сторінку він потрапив. Для шаблонів без бічної колонки — null.
 */
export function sidebarMeasureDoc(cv: Cv, photoPng: string | undefined, from: number, page: number): { doc: Record<string, unknown>; keep: boolean[] } | null {
  const real = buildPdfDocument(cv, photoPng);
  const side = SIDEBAR[cv.tpl];
  const sideW = SIDE_W[cv.tpl];
  if (!side || !sideW || !real.background) return null;
  // вузли беремо з фону 1-ї сторінки справжнього документа (той самий код, ті самі стилі)
  const layer = (real.background(1) as { stack: Array<{ columns?: Array<{ stack: Record<string, unknown>[] }> }> }).stack.find((n) => n.columns);
  const all = layer?.columns?.[0]?.stack ?? [];
  const keep = sideKeepOf(cv, photoPng);
  const y0 = cv.tpl === 'creative' ? 44 : 34;
  const height = page === 1 ? PAGE_H - y0 - SIDE_BOTTOM : PAGE_H - y0 - SIDE_BOTTOM;
  return {
    doc: {
      pageSize: { width: sideW - 2 * SIDE_PAD, height },
      pageMargins: [0, 0, 0, 0],
      content: all.slice(from).map((n, i) => ({ ...n, id: `side:${from + i}` })),
      defaultStyle: real.defaultStyle,
    },
    keep,
  };
}

/** Прапорці «тримати з наступним» для вузлів бічної колонки (заголовок, лінія під ним, підпис рядка). */
function sideKeepOf(cv: Cv, photoPng: string | undefined): boolean[] {
  return buildPdfDocument(cv, photoPng).sideKeep ?? [];
}

/**
 * Безпечна назва файлу: «CV_Imie_Nazwisko.pdf» лише з A–Z, 0–9 і «_» (кирилиця транслітерується,
 * ß → ss, ł → l…), не довша за 60 символів імені; якщо імені немає — «CV.pdf».
 */
export function pdfFileName(cv: Pick<Cv, 'name' | 'data'>): string {
  const part = safeNamePart(cv.data.basics.name) || safeNamePart(cv.name);
  return part ? `CV_${part}.pdf` : 'CV.pdf';
}
