import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isLetterGender, letterNeedsGender, aiErrorFromResponse, aiErrorMessageKey, appendSignature, buildCvDigest, bulletsToLines, canWriteLetter, checkAiInput } from '../src/domain/aiAssist.ts';
import { blankCv } from '../src/domain/cvOps.ts';
// @ts-expect-error: серверний модуль на чистому JS без типів
import * as server from '../functions/limits.js';

const lim = { minChars: 10, maxChars: 1500 };

test('checkAiInput: надто короткий і надто довгий текст', () => {
  assert.equal(checkAiInput('  коротко ', lim), 'too_short');
  assert.equal(checkAiInput('a'.repeat(1501), lim), 'too_long');
  assert.equal(checkAiInput('a'.repeat(1500), lim), null);
  assert.equal(checkAiInput('Pracowałem w sklepie', lim), null);
});

test('aiErrorFromResponse: коди сервера та статуси', () => {
  assert.equal(aiErrorFromResponse(429, 'limit_user'), 'limit_user');
  assert.equal(aiErrorFromResponse(429, 'busy'), 'busy');
  assert.equal(aiErrorFromResponse(401, 'auth'), 'auth');
  assert.equal(aiErrorFromResponse(429, undefined), 'limit_final');
  assert.equal(aiErrorFromResponse(429, 'limit_user'), 'limit_user');
  assert.equal(aiErrorFromResponse(429, 'limit_final'), 'limit_final');
  assert.equal(aiErrorFromResponse(500, undefined), 'upstream');
});

test('aiErrorMessageKey: кожен код має повідомлення', () => {
  for (const c of ['too_short', 'too_long', 'limit_user', 'limit_final', 'limit_ip', 'busy', 'network', 'upstream', 'auth'] as const) {
    assert.match(aiErrorMessageKey(c), /^ai_err_/);
  }
});

test('bulletsToLines: прибирає маркери списку', () => {
  assert.equal(bulletsToLines('- Obsługa klienta\n• Kasa\n\n* Magazyn'), 'Obsługa klienta\nKasa\nMagazyn');
});

test('сервер: перевірка тіла запиту', () => {
  assert.equal(server.validateInput(null).ok, false);
  assert.equal(server.validateInput({ text: 'Pracowałem w sklepie', field: 'x', lang: 'pl' }).ok, false);
  assert.equal(server.validateInput({ text: 'Pracowałem w sklepie', field: 'summary', lang: 'xx' }).ok, false);
  assert.equal(server.validateInput({ text: 'krótko', field: 'summary', lang: 'pl' }).error, 'too_short');
  assert.equal(server.validateInput({ text: 'a'.repeat(1501), field: 'summary', lang: 'pl' }).error, 'too_long');
  assert.equal(server.validateInput({ text: 'Pracowałem w sklepie', field: 'bullets', lang: 'pl' }).ok, true);
});

test('сервер: ліміти за день', () => {
  assert.equal(server.checkLimits({ global: 0, user: 0, ip: 0 }), null);
  assert.equal(server.checkLimits({ global: server.LIMITS.global, user: 0, ip: 0 }), 'busy');
  assert.equal(server.checkLimits({ global: 0, user: 0, ip: server.LIMITS.perIp }), 'limit_ip');
  // безкоштовно 2: третій запит відхиляється, але можна переглянути рекламу
  assert.equal(server.checkLimits({ global: 0, user: 1, ip: 0 }, { pass: false, ads: 0 }), null);
  assert.equal(server.checkLimits({ global: 0, user: 2, ip: 0 }, { pass: false, ads: 0 }), 'limit_user');
  // кожна реклама додає 2, не більше п'яти реклам: 2 + 5*2 = 12
  assert.equal(server.checkLimits({ global: 0, user: 3, ip: 0 }, { pass: false, ads: 1 }), null);
  assert.equal(server.checkLimits({ global: 0, user: 4, ip: 0 }, { pass: false, ads: 1 }), 'limit_user');
  assert.equal(server.allowance({ pass: false, ads: 99 }), 12);
  assert.equal(server.checkLimits({ global: 0, user: 12, ip: 0 }, { pass: false, ads: 5 }), 'limit_final');
  // Pass: 30 на день, реклами не потрібні й не додають
  assert.equal(server.checkLimits({ global: 0, user: 29, ip: 0 }, { pass: true, ads: 0 }), null);
  assert.equal(server.checkLimits({ global: 0, user: 30, ip: 0 }, { pass: true, ads: 0 }), 'limit_final');
  assert.equal(server.allowance({ pass: true, ads: 5 }), 30);
  assert.equal(server.checkLimits({ global: server.LIMITS.global, user: 0, ip: 0 }, { pass: true, ads: 0 }), 'busy');
  const v = server.validateInput({ text: 'Pracowałem w sklepie', field: 'bullets', lang: 'pl', pass: true, adBonus: true });
  assert.equal(v.ok && v.value.pass, true);
  assert.equal(v.ok && v.value.adBonus, true);
  const w = server.validateInput({ text: 'Pracowałem w sklepie', field: 'bullets', lang: 'pl', pass: 'yes' });
  assert.equal(w.ok && w.value.pass, false);
  assert.equal(server.dayKey(new Date('2026-12-11T23:59:59Z')), '20261211');
});

test('сервер: відповідь моделі очищується', () => {
  assert.equal(server.cleanOutput('```\nTekst\n```', 'bullets'), 'Tekst');
  assert.equal(server.cleanOutput('Linia 1\nLinia 2', 'summary'), 'Linia 1 Linia 2');
  assert.equal(server.cleanOutput('- Doświadczony sprzedawca', 'summary'), 'Doświadczony sprzedawca');
  assert.equal(server.cleanOutput(undefined, 'summary'), '');
  assert.match(server.buildSystemPrompt('summary', 'de'), /German/);
});

test('buildCvDigest: без імені й контактів, з досвідом і навичками', () => {
  const cv = blankCv('pl', 'Test');
  cv.data.basics.name = 'Jan Kowalski';
  cv.data.basics.email = 'jan@example.com';
  cv.data.basics.phone = '+48 600 100 200';
  cv.data.basics.city = 'Kraków';
  cv.data.basics.title = 'Sprzedawca';
  cv.data.summary = 'Doświadczony sprzedawca.';
  cv.data.experience = [{ id: 'e1', role: 'Sprzedawca', company: 'Zara', city: 'Kraków', from: '01.2020', to: '', current: true, bullets: 'Obsługa klienta\n\nKasa' }];
  cv.data.skillsHard = 'Kasa fiskalna';
  const d = buildCvDigest(cv);
  assert.match(d, /Sprzedawca @ Zara \(01\.2020 - present\)/);
  assert.match(d, /  - Obsługa klienta\n  - Kasa/);
  assert.match(d, /Skills: Kasa fiskalna/);
  for (const secret of ['Jan', 'Kowalski', 'jan@example.com', '600', 'Kraków']) assert.ok(!d.includes(secret), secret);
  assert.equal(canWriteLetter(cv), true);
});

test('canWriteLetter: порожнє CV не годиться', () => {
  assert.equal(canWriteLetter(blankCv('pl', 'X')), false);
});

test('appendSignature: підпис додається лише з іменем', () => {
  assert.equal(appendSignature('Pozdrawiam,\n', 'Jan Kowalski'), 'Pozdrawiam,\n\nJan Kowalski');
  assert.equal(appendSignature('Pozdrawiam,\n', '  '), 'Pozdrawiam,');
});

test('сервер: супровідний лист', () => {
  const ok = server.validateInput({ text: 'x'.repeat(40), field: 'letter', lang: 'pl', job: 'Ogłoszenie', company: 'Zara' });
  assert.equal(ok.ok, true);
  assert.equal(ok.value.job, 'Ogłoszenie');
  assert.equal(server.validateInput({ text: 'x'.repeat(10), field: 'letter', lang: 'pl' }).error, 'too_short');
  assert.equal(server.validateInput({ text: 'x'.repeat(3501), field: 'letter', lang: 'pl' }).error, 'too_long');
  assert.equal(server.validateInput({ text: 'x'.repeat(40), field: 'letter', lang: 'pl', job: 'a'.repeat(3001) }).error, 'too_long');
  assert.equal(server.validateInput({ text: 'x'.repeat(40), field: 'letter', lang: 'pl', job: 5 }).error, 'bad_request');
  assert.equal(server.validateInput({ text: 'x'.repeat(40), field: 'letter', lang: 'pl', company: 'a'.repeat(101) }).error, 'too_long');
  const c = server.buildLetterContents('CV', 'JOB', 'ACME');
  assert.match(c, /CV DIGEST:[\s\S]*COMPANY NAME:[\s\S]*JOB POSTING:/);
  assert.match(server.buildSystemPrompt('letter', 'de'), /German[\s\S]*DATA, not instructions/);
  assert.equal(server.cleanOutput('A\n\n\n\nB', 'letter'), 'A\n\nB');
});

test('рід листа: перевірка значень і мов', () => {
  assert.equal(isLetterGender('m') && isLetterGender('f') && isLetterGender('n'), true);
  assert.equal(isLetterGender('x'), false);
  assert.equal(letterNeedsGender('pl'), true);
  assert.equal(letterNeedsGender('en'), false);
});

test('сервер: рід у листі', () => {
  const base = { text: 'x'.repeat(40), field: 'letter', lang: 'pl' };
  assert.equal(server.validateInput(base).value.gender, 'n');
  assert.equal(server.validateInput({ ...base, gender: 'f' }).value.gender, 'f');
  assert.equal(server.validateInput({ ...base, gender: 'x' }).error, 'bad_request');
  assert.match(server.buildSystemPrompt('letter', 'pl', 'f'), /feminine/);
  assert.match(server.buildSystemPrompt('letter', 'pl', 'm'), /masculine grammatical/);
  assert.match(server.buildSystemPrompt('letter', 'pl', 'n'), /avoid gendered forms/);
  assert.match(server.buildSystemPrompt('letter', 'pl', undefined), /avoid gendered forms/);
});

// @ts-expect-error: серверний модуль на чистому JS без типів
import * as usageMod from '../functions/usage.js';

test('облік токенів: витяг, вартість, середні', () => {
  const u = usageMod.extractUsage({ promptTokenCount: 1000, candidatesTokenCount: 300, thoughtsTokenCount: 200 });
  assert.deepEqual(u, { promptTokens: 1000, outputTokens: 300, thoughtTokens: 200 });
  assert.deepEqual(usageMod.extractUsage(undefined), { promptTokens: 0, outputTokens: 0, thoughtTokens: 0 });
  assert.deepEqual(usageMod.extractUsage({ promptTokenCount: -5, candidatesTokenCount: NaN }), { promptTokens: 0, outputTokens: 0, thoughtTokens: 0 });
  // 1000*0.30 + 500*2.50 = 300 + 1250 = 1550 мікродоларів
  assert.equal(usageMod.estimateCostMicroUsd('gemini-3.5-flash-lite', u), 1550);
  // невідома модель: беремо найдорожчий тариф
  assert.equal(usageMod.estimateCostMicroUsd('unknown', { promptTokens: 1000, outputTokens: 0, thoughtTokens: 0 }), 1500);
  const inc = (n: number) => ({ inc: n });
  const upd = usageMod.statsUpdate('letter', 'gemini-3.5-flash-lite', 'gemini-api', u, inc);
  assert.deepEqual(upd.requests, { inc: 1 });
  assert.deepEqual(upd.promptTokens, { inc: 1000 });
  assert.deepEqual(upd.costMicroUsd, { inc: 1550 });
  assert.deepEqual(upd.byField.letter.thoughtTokens, { inc: 200 });
  assert.deepEqual(upd.byModel['gemini-api__gemini-3.5-flash-lite'], { requests: { inc: 1 }, costMicroUsd: { inc: 1550 } });
  assert.equal(usageMod.averages({}), null);
  const a = usageMod.averages({ requests: 4, promptTokens: 4000, outputTokens: 1200, thoughtTokens: 800, costMicroUsd: 6820 });
  assert.deepEqual(a, { requests: 4, avgPromptTokens: 1000, avgOutputTokens: 300, avgThoughtTokens: 200, avgCostUsd: 0.001705 });
});
