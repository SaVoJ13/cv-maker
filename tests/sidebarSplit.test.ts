import test from 'node:test';
import assert from 'node:assert/strict';
import { sideFit, sideRange, buildPdfDocument } from '../src/domain/pdf.ts';
import { anchorFor } from '../src/export/pdfPlan.ts';
import { sampleCv } from '../src/domain/cvOps.ts';

test('sideRange: без плану все на 1-й сторінці; з планом — по сторінках, остання бере залишок', () => {
  assert.deepEqual(sideRange(10, 1), [0, 10]);
  assert.equal(sideRange(10, 2), null);
  assert.equal(sideRange(0, 1), null);
  assert.deepEqual(sideRange(10, 1, [6, 4]), [0, 6]);
  assert.deepEqual(sideRange(10, 2, [6, 4]), [6, 10]);
  assert.equal(sideRange(10, 3, [6, 4]), null);
  assert.deepEqual(sideRange(12, 2, [6, 4]), [6, 12]);
});

test('sideFit: рахує вузли на 1-й сторінці вимірювання; заголовок не лишається сам унизу', () => {
  const pages = [[1], [1], [1], [1], [2], [2]];
  assert.equal(sideFit(pages, [false, false, false, false, false, false], 0), 4);
  // вузол 3 — заголовок (тримати з наступним), 2 — лінія під ним
  assert.equal(sideFit(pages, [false, false, true, true, false, false], 0), 2);
  // усе вміщається
  assert.equal(sideFit([[1], [1]], [false, false], 0), 2);
  // вузол, що переходить на 2-гу сторінку, переноситься цілком
  assert.equal(sideFit([[1], [1, 2], [2]], [false, false, false], 0), 1);
  // щонайменше один вузол (без зациклення)
  assert.equal(sideFit([[1, 2]], [true], 0), 1);
  // з довільного початку
  assert.equal(sideFit([undefined, undefined, [1], [2]], [false, false, false, false], 2), 1);
});

test('anchorFor: перший вузол, що цілком лежить на сторінці', () => {
  const pagesOf = [[1], [1, 2], [2], [2], [2, 3], [3]];
  assert.equal(anchorFor(pagesOf, 2), 2);
  assert.equal(anchorFor(pagesOf, 3), 5);
  assert.equal(anchorFor(pagesOf, 4), undefined);
});

test('buildPdfDocument без плану: бічна колонка лише на 1-й сторінці (як у 1.0.4)', () => {
  for (const tpl of ['creative', 'panel', 'nordic'] as const) {
    const cv = { ...sampleCv('pl'), tpl };
    const doc = buildPdfDocument(cv);
    const bg = (p: number) => JSON.stringify(doc.background?.(p));
    assert.match(bg(1), /absolutePosition/);
    assert.doesNotMatch(bg(2), /"text"/, `${tpl}: на 2-й сторінці фону немає тексту`);
    // з планом [3, …] на 2-й сторінці (без якоря) є продовження
    const split = buildPdfDocument(cv, undefined, { sidePages: [3, 100] });
    assert.match(JSON.stringify(split.background?.(2)), /"text"/);
    // з якорем продовження вставлене в content, а не у фон
    const anchored = buildPdfDocument(cv, undefined, { sidePages: [3, 100], sideAnchors: [undefined, 0] });
    assert.doesNotMatch(JSON.stringify(anchored.background?.(2)), /"text"/);
    assert.equal(anchored.content.length, doc.content.length + 1);
  }
});
