/**
 * Допоміжний скрипт аудиту: зберігає зразкові PDF у tmp/audit-out/pdf/ для ручного перегляду
 * та перевірки іншими програмами (pdftotext, телефон). Запуск: `npx tsx tests/audit/dump.ts`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { TEMPLATES } from '../../src/domain/templates.ts';
import { DOC_LANGS } from '../../src/domain/lang.ts';
import { fixture, type FixtureId } from './fixtures.ts';
import { pdfBytes, photoPng, quadrantPhoto } from './lib.ts';

const dir = new URL('../../tmp/audit-out/pdf/', import.meta.url);
mkdirSync(dir, { recursive: true });
const photo = await photoPng(quadrantPhoto(800, 600), 800, 600, { x: 50, y: 30, zoom: 1 });
const jobs: [FixtureId, string][] = [];
for (const tpl of TEMPLATES) for (const fx of ['minimal', 'medium', 'large', 'long', 'special', 'emoji'] as FixtureId[]) jobs.push([fx, tpl]);
for (const [fx, tpl] of jobs) writeFileSync(new URL(`${tpl}-pl-${fx}.pdf`, dir), await pdfBytes(fixture(fx, 'pl', tpl as never), photo));
for (const lang of DOC_LANGS) writeFileSync(new URL(`classic-${lang}-medium.pdf`, dir), await pdfBytes(fixture('medium', lang, 'classic'), photo));
console.log('saved', jobs.length + DOC_LANGS.length);
