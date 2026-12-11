import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aiErrorFromResponse, aiErrorMessageKey, bulletsToLines, checkAiInput } from '../src/domain/aiAssist.ts';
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
  assert.equal(aiErrorFromResponse(429, undefined), 'limit_user');
  assert.equal(aiErrorFromResponse(500, undefined), 'upstream');
});

test('aiErrorMessageKey: кожен код має повідомлення', () => {
  for (const c of ['too_short', 'too_long', 'limit_user', 'limit_ip', 'busy', 'network', 'upstream', 'auth'] as const) {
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
  assert.equal(server.checkLimits({ global: 0, user: server.LIMITS.perUser, ip: 0 }), 'limit_user');
  assert.equal(server.checkLimits({ global: 0, user: 0, ip: server.LIMITS.perIp }), 'limit_ip');
  assert.equal(server.dayKey(new Date('2026-12-11T23:59:59Z')), '20261211');
});

test('сервер: відповідь моделі очищується', () => {
  assert.equal(server.cleanOutput('```\nTekst\n```', 'bullets'), 'Tekst');
  assert.equal(server.cleanOutput('Linia 1\nLinia 2', 'summary'), 'Linia 1 Linia 2');
  assert.equal(server.cleanOutput('- Doświadczony sprzedawca', 'summary'), 'Doświadczony sprzedawca');
  assert.equal(server.cleanOutput(undefined, 'summary'), '');
  assert.match(server.buildSystemPrompt('summary', 'de'), /German/);
});
