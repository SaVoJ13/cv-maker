/**
 * Аудит PDF: спільний код. PDF створюється тим самим planPdfDocument/buildPdfDocument, що й у застосунку,
 * і тим самим рушієм pdfmake 0.2.7 (збірка pdfmake.js + vfs_fonts.js з Roboto). Відмінність від застосунку
 * лише в обгортці: у браузері — getBlob, тут — getBuffer (ті самі байти документа).
 * Фото в застосунку готує shapedPng (canvas браузера); тут те саме робить photoPng через @napi-rs/canvas
 * з тією самою геометрією squareCrop (src/domain/photo.ts).
 */
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { planPdfDocument } from '../../src/export/pdfPlan.ts';
import { showsPhoto } from '../../src/domain/cvOps.ts';
import { squareCrop, type PhotoCrop } from '../../src/domain/photo.ts';
import type { Cv } from '../../src/domain/types.ts';

const require = createRequire(import.meta.url);
const pdfMake = require('pdfmake/build/pdfmake.js') as {
  vfs: unknown;
  createPdf: (doc: unknown) => { getBuffer: (cb: (b: Uint8Array) => void) => void };
};
const vfsMod = require('pdfmake/build/vfs_fonts.js') as { pdfMake?: { vfs: Record<string, string> } } & Record<string, string>;
export const VFS: Record<string, string> = vfsMod.pdfMake ? vfsMod.pdfMake.vfs : vfsMod;
pdfMake.vfs = VFS;

type Canvas = {
  width: number;
  height: number;
  getContext: (k: '2d') => CanvasCtx;
  toBuffer: (mime: 'image/png') => Buffer;
};
type CanvasCtx = {
  fillStyle: string;
  fillRect: (x: number, y: number, w: number, h: number) => void;
  drawImage: (...a: unknown[]) => void;
  getImageData: (x: number, y: number, w: number, h: number) => { data: Uint8ClampedArray };
};
export const napi = require('@napi-rs/canvas') as {
  createCanvas: (w: number, h: number) => Canvas;
  loadImage: (src: Buffer | string) => Promise<unknown>;
};

export const sha256 = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex');

/** PDF байтами: як createPdfBlob у застосунку (фото лише коли шаблон його показує). */
export async function pdfBytes(cv: Cv, photoPng?: string): Promise<Uint8Array> {
  // той самий план документа, що й у createPdfBlob (з 1.0.5: перенесення бічної колонки)
  const doc = await planPdfDocument(cv, showsPhoto(cv) ? photoPng : undefined, pdfMake);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('pdfmake timeout')), 60_000);
    try {
      pdfMake.createPdf(doc).getBuffer((b) => {
        clearTimeout(timer);
        resolve(new Uint8Array(b));
      });
    } catch (e) {
      clearTimeout(timer);
      reject(e);
    }
  });
}

/* ---------- розбір PDF через pdf.js ---------- */

export interface TextItem {
  page: number;
  /** порядок у потоці вмісту (так текст читають копіювання й ATS) */
  idx: number;
  str: string;
  eol: boolean;
  /** від лівого верхнього кута сторінки, у пунктах */
  left: number;
  right: number;
  top: number;
  bottom: number;
  size: number;
}

export interface ImageBox {
  page: number;
  left: number;
  top: number;
  w: number;
  h: number;
}

export interface PdfInfo {
  pages: number;
  pageW: number;
  pageH: number;
  items: TextItem[];
  images: ImageBox[];
  /** текст сторінки так, як його дає копіювання (pdf.js getTextContent) */
  pageText: string[];
}

type Mat = [number, number, number, number, number, number];
const mul = (m: Mat, n: Mat): Mat => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];

const OPEN = { useWorkerFetch: false, useWasm: false, useSystemFonts: false, verbosity: 0 } as const;

export async function analyze(bytes: Uint8Array): Promise<PdfInfo> {
  const task = getDocument({ data: bytes.slice(), ...OPEN });
  const doc = await task.promise;
  try {
    const items: TextItem[] = [];
    const images: ImageBox[] = [];
    const pageText: string[] = [];
    let pageW = 0;
    let pageH = 0;
    let idx = 0;
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const vp = page.getViewport({ scale: 1 });
      pageW = vp.width;
      pageH = vp.height;
      const tc = await page.getTextContent();
      let txt = '';
      for (const raw of tc.items) {
        if (!('str' in raw)) continue;
        const t = raw.transform as number[];
        const size = Math.hypot(t[2]!, t[3]!) || raw.height;
        const baseline = pageH - t[5]!;
        items.push({
          page: p,
          idx: idx++,
          str: raw.str,
          eol: raw.hasEOL,
          left: t[4]!,
          right: t[4]! + raw.width,
          top: baseline - size * 0.8,
          bottom: baseline + size * 0.22,
          size,
        });
        txt += raw.str + (raw.hasEOL ? '\n' : '');
      }
      pageText.push(txt);
      // зображення: відстежуємо матрицю перетворення (save/restore/transform)
      const ops = await page.getOperatorList();
      let ctm: Mat = [1, 0, 0, 1, 0, 0];
      const stack: Mat[] = [];
      for (let i = 0; i < ops.fnArray.length; i++) {
        const fn = ops.fnArray[i];
        const args = ops.argsArray[i] as unknown[];
        if (fn === OPS.save) stack.push(ctm);
        else if (fn === OPS.restore) ctm = stack.pop() ?? [1, 0, 0, 1, 0, 0];
        else if (fn === OPS.transform) ctm = mul(ctm, args as unknown as Mat);
        else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject) {
          const w = Math.hypot(ctm[0], ctm[1]);
          const h = Math.hypot(ctm[2], ctm[3]);
          images.push({ page: p, left: ctm[4], top: pageH - ctm[5] - h, w, h });
        }
      }
      page.cleanup();
    }
    return { pages: doc.numPages, pageW, pageH, items, images, pageText };
  } finally {
    await task.destroy();
  }
}

/** Рендер сторінки у растр (як екран «CV готове», але в Node через @napi-rs/canvas). */
export async function renderPage(bytes: Uint8Array, pageNo: number, scale: number): Promise<{ w: number; h: number; data: Uint8ClampedArray }> {
  const task = getDocument({ data: bytes.slice(), ...OPEN });
  const doc = await task.promise;
  try {
    const page = await doc.getPage(pageNo);
    const vp = page.getViewport({ scale });
    const canvas = napi.createCanvas(Math.ceil(vp.width), Math.ceil(vp.height));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas: canvas as unknown as HTMLCanvasElement, canvasContext: ctx as unknown as CanvasRenderingContext2D, viewport: vp }).promise;
    return { w: canvas.width, h: canvas.height, data: ctx.getImageData(0, 0, canvas.width, canvas.height).data };
  } finally {
    await task.destroy();
  }
}

/* ---------- текст ---------- */

/** Текст для порівняння «як скопіюється»: рядки через пробіл, пробіли згорнуто. */
export function flat(s: string): string {
  return s.replace(/\s+/g, ' ').trim();
}
/** Без жодних пробілів (для довгих слів, які рушій розриває між рядками). */
export function bare(s: string): string {
  return s.replace(/\s+/g, '');
}

/* ---------- кольори і контраст (WCAG 2.x) ---------- */

export function luminance(r: number, g: number, b: number): number {
  const c = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
}
export function contrast(l1: number, l2: number): number {
  const [a, b] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (a + 0.05) / (b + 0.05);
}

/**
 * Контраст тексту в рамці item на відрендереній сторінці: фон — найчастіший колір у рамці,
 * текст — піксель, найдальший від фону за яскравістю (серцевина штриха літери).
 */
export function itemContrast(img: { w: number; h: number; data: Uint8ClampedArray }, it: TextItem, scale: number): { ratio: number; bg: string; fg: string } | null {
  const x0 = Math.max(0, Math.floor(it.left * scale));
  const x1 = Math.min(img.w - 1, Math.ceil(it.right * scale));
  const midTop = it.top + (it.bottom - it.top) * 0.15;
  const midBot = it.bottom - (it.bottom - it.top) * 0.2;
  const y0 = Math.max(0, Math.floor(midTop * scale));
  const y1 = Math.min(img.h - 1, Math.ceil(midBot * scale));
  if (x1 - x0 < 2 || y1 - y0 < 2) return null;
  const counts = new Map<number, number>();
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const i = (y * img.w + x) * 4;
      const key = ((img.data[i]! >> 3) << 10) | ((img.data[i + 1]! >> 3) << 5) | (img.data[i + 2]! >> 3);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  let bgKey = 0;
  let best = -1;
  for (const [k, n] of counts) if (n > best) [bgKey, best] = [k, n];
  const bgRgb = [((bgKey >> 10) & 31) * 8 + 4, ((bgKey >> 5) & 31) * 8 + 4, (bgKey & 31) * 8 + 4] as const;
  const lbg = luminance(...bgRgb);
  let far = -1;
  let fg: [number, number, number] = [0, 0, 0];
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const i = (y * img.w + x) * 4;
      const l = luminance(img.data[i]!, img.data[i + 1]!, img.data[i + 2]!);
      const dist = Math.abs(l - lbg);
      if (dist > far) {
        far = dist;
        fg = [img.data[i]!, img.data[i + 1]!, img.data[i + 2]!];
      }
    }
  const hex = (c: readonly number[]) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  return { ratio: contrast(lbg, luminance(...fg)), bg: hex(bgRgb), fg: hex(fg) };
}

/* ---------- фото ---------- */

/** Тестове фото w×h із чотирма кольоровими чвертями (ЛВ червона, ПВ синя, ЛН зелена, ПН жовта). */
export function quadrantPhoto(w: number, h: number): Buffer {
  const c = napi.createCanvas(w, h);
  const ctx = c.getContext('2d');
  const q: [string, number, number][] = [
    ['#e00000', 0, 0],
    ['#0030e0', w / 2, 0],
    ['#00a000', 0, h / 2],
    ['#f0d000', w / 2, h / 2],
  ];
  for (const [color, x, y] of q) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w / 2, h / 2);
  }
  return c.toBuffer('image/png');
}

/** Те саме, що shapedPng у застосунку для форми «квадрат»: кадр squareCrop → квадратний PNG px×px. */
export async function photoPng(src: Buffer, srcW: number, srcH: number, crop: PhotoCrop, px = 480): Promise<string> {
  const img = await napi.loadImage(src);
  const { sx, sy, size } = squareCrop(srcW, srcH, crop);
  const c = napi.createCanvas(px, px);
  c.getContext('2d').drawImage(img, sx, sy, size, size, 0, 0, px, px);
  return 'data:image/png;base64,' + c.toBuffer('image/png').toString('base64');
}

export const QUAD = { red: [224, 0, 0], blue: [0, 48, 224], green: [0, 160, 0], yellow: [240, 208, 0] } as const;
export function nearest(rgb: readonly number[]): keyof typeof QUAD | 'other' {
  for (const [k, v] of Object.entries(QUAD)) if (v.every((c, i) => Math.abs(c - rgb[i]!) < 40)) return k as keyof typeof QUAD;
  return 'other';
}
