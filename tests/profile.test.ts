import test from 'node:test';
import assert from 'node:assert/strict';
import { MONETIZATION } from '../src/monetization/config.ts';
import { assertProductionConfig, configProblems, profileFromMode, type MonetizationConfig } from '../src/monetization/profile.ts';

const GOOD: MonetizationConfig = { gatingEnabled: true, adsEnabled: true, testAds: false, admobAppId: 'ca-app-pub-1~2', rewardedAdUnitId: 'ca-app-pub-1/3' };

test('profileFromMode: dev і closed як є; все інше (у т.ч. production, невідоме) — production', () => {
  assert.equal(profileFromMode('dev'), 'dev');
  assert.equal(profileFromMode('closed'), 'closed');
  assert.equal(profileFromMode('production'), 'production');
  assert.equal(profileFromMode('qwe'), 'production');
});

test('production: testAds:true провалюється, testAds:false проходить', () => {
  assert.deepEqual(configProblems('production', GOOD), []);
  assert.equal(configProblems('production', { ...GOOD, testAds: true }).length, 1);
  assert.throws(() => assertProductionConfig({ ...GOOD, testAds: true }), /testAds/);
  assert.doesNotThrow(() => assertProductionConfig(GOOD));
});

test('closed дозволяє testAds:true; замок і реклами — лише разом; dev без вимог', () => {
  assert.deepEqual(configProblems('closed', { ...GOOD, testAds: true }), []);
  assert.equal(configProblems('closed', { ...GOOD, gatingEnabled: false }).length, 1);
  assert.equal(configProblems('closed', { ...GOOD, adsEnabled: false }).length, 1);
  assert.deepEqual(configProblems('closed', { ...GOOD, gatingEnabled: false, adsEnabled: false }), []);
  assert.deepEqual(configProblems('dev', { ...GOOD, testAds: true, gatingEnabled: false, adsEnabled: false }), []);
});

const NO_ADS: MonetizationConfig = { ...GOOD, gatingEnabled: false, adsEnabled: false };

test('production без реклами: «ні замка, ні реклам» проходить', () => {
  assert.deepEqual(configProblems('production', NO_ADS), []);
  assert.doesNotThrow(() => assertProductionConfig(NO_ADS));
});

test('production: замок без реклам заборонено (PDF лише за Pass)', () => {
  const p = configProblems('production', { ...GOOD, adsEnabled: false });
  assert.equal(p.length, 1);
  assert.match(p[0]!, /gatingEnabled без adsEnabled/);
  assert.throws(() => assertProductionConfig({ ...GOOD, adsEnabled: false }), /Pass/);
});

test('production: реклами без замка заборонено', () => {
  const p = configProblems('production', { ...GOOD, gatingEnabled: false });
  assert.equal(p.length, 1);
  assert.match(p[0]!, /adsEnabled без gatingEnabled/);
});

test('production без реклами: testAds:true і тестові ID Google однаково заборонені', () => {
  assert.equal(configProblems('production', { ...NO_ADS, testAds: true }).length, 1);
  assert.equal(configProblems('production', { ...NO_ADS, admobAppId: 'ca-app-pub-3940256099942544~3347511713' }).length, 1);
  assert.equal(configProblems('production', { ...NO_ADS, rewardedAdUnitId: 'ca-app-pub-3940256099942544/5224354917' }).length, 1);
});

test('production: тестові ідентифікатори Google забороняються', () => {
  const bad = { ...GOOD, rewardedAdUnitId: 'ca-app-pub-3940256099942544/5224354917' };
  assert.equal(configProblems('production', bad).length, 1);
  assert.deepEqual(configProblems('closed', bad), []);
});

test('поточна конфігурація підходить для closed і dev (для production — лише коли testAds: false, крок 5c)', () => {
  assert.deepEqual(configProblems('closed', MONETIZATION), []);
  assert.deepEqual(configProblems('dev', MONETIZATION), []);
  assert.equal(configProblems('production', MONETIZATION).length > 0, MONETIZATION.testAds);
});

test('поточна конфігурація: замок і реклами або обидва ввімкнені, або обидва вимкнені', () => {
  assert.equal(MONETIZATION.gatingEnabled, MONETIZATION.adsEnabled);
});
