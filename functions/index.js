// ШІ-помічник CV Maker: покращення тексту й супровідний лист через Gemini API (платний тариф, передоплата в AI Studio).
// Сама функція працює в регіоні ЄС, текст користувача не зберігається.
const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getAppCheck } = require('firebase-admin/app-check');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { GoogleGenAI } = require('@google/genai');
const crypto = require('node:crypto');
const { extractUsage, statsUpdate } = require('./usage');
const { validateInput, buildLetterContents, dayKey, checkLimits, allowance, LIMITS, buildSystemPrompt, cleanOutput } = require('./limits');

initializeApp();
const db = getFirestore();

const REGION = 'europe-west1';
// Ключ Gemini API лежить у Secret Manager, а не в коді: `firebase functions:secrets:set GEMINI_API_KEY`.
const GEMINI_API_KEY = defineSecret('GEMINI_API_KEY');
// Моделі за порядком пріоритету: далі йдемо лише якщо модель недоступна (404).
const BACKEND = 'gemini-api';
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.8-flash'];
// App Check (Play Integrity). false = режим спостереження: запити без токена приймаємо, але пишемо в журнал.
// Коли в журналі стабільно «appcheck ok» від справжніх збірок, ставимо true: тоді запити без дійсного токена відхиляються.
const ENFORCE_APP_CHECK = true;
// Облік токенів потрібен лише на час тестування (внутрішнє тестування), щоб знати середню ціну запиту.
// Перед випуском ШІ в Production поставте false й розгорніть функцію: тоді статистика не збирається й не логується.
const COLLECT_USAGE_STATS = false;
const ALLOWED_ORIGINS = ['https://localhost', 'http://localhost', 'capacitor://localhost'];

function setCors(req, res) {
  const origin = req.get('origin');
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Vary', 'Origin');
  }
  res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Firebase-AppCheck');
  res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.set('Access-Control-Max-Age', '3600');
}

/** Анонімізований (хешований із сіллю дня) ключ IP: сам IP ніде не зберігається. */
function ipKey(req, day) {
  const ip = req.get('x-forwarded-for')?.split(',')[0]?.trim() || req.ip || 'unknown';
  return crypto.createHash('sha256').update(`${day}:${ip}`).digest('hex').slice(0, 32);
}

/**
 * Атомарно збільшує три лічильники й повертає { denied } (код відмови) або { left } (скільки запитів ще лишилось сьогодні).
 * pass і adBonus приходять із додатка; реклами на день обмежені лічильником на сервері (LIMITS.maxAds).
 */
async function consume(uid, req, { pass, adBonus }) {
  const day = dayKey(new Date());
  const refs = {
    global: db.doc(`usage/${day}_global`),
    user: db.doc(`usage/${day}_u_${uid}`),
    ip: db.doc(`usage/${day}_ip_${ipKey(req, day)}`),
  };
  return db.runTransaction(async (tx) => {
    const [g, u, i] = await Promise.all([tx.get(refs.global), tx.get(refs.user), tx.get(refs.ip)]);
    const counts = { global: g.data()?.n || 0, user: u.data()?.n || 0, ip: i.data()?.n || 0 };
    let ads = u.data()?.ads || 0;
    if (adBonus && !pass && ads < LIMITS.maxAds) ads += 1;
    const denied = checkLimits(counts, { pass, ads });
    if (denied) return { denied };
    // expireAt: підключіть TTL-політику Firestore на це поле, щоб лічильники самі зникали.
    const expireAt = new Date(Date.now() + 3 * 24 * 3600 * 1000);
    for (const [k, r] of Object.entries(refs)) tx.set(r, k === 'user' ? { n: FieldValue.increment(1), ads, expireAt } : { n: FieldValue.increment(1), expireAt }, { merge: true });
    return { left: Math.max(allowance({ pass, ads }) - (counts.user + 1), 0) };
  });
}

/**
 * Додає токени запиту до добової статистики (колекція aiStats, документ YYYYMMDD) і пише рядок у журнал.
 * Лише числа: тексти не зберігаються. Збій обліку не повинен ламати відповідь користувачу.
 */
async function recordUsage(field, used, meta) {
  if (!COLLECT_USAGE_STATS) return;
  try {
    const usage = extractUsage(meta);
    await db.doc(`aiStats/${dayKey(new Date())}`).set(statsUpdate(field, used.model, used.location, usage, FieldValue.increment), { merge: true });
    console.log('ai usage', JSON.stringify({ field, model: used.model, location: used.location, ...usage }));
  } catch (e) {
    console.warn('recordUsage failed:', e?.code || e?.name || 'error');
  }
}

exports.improveText = onRequest(
  { region: REGION, cors: false, maxInstances: 5, timeoutSeconds: 40, memory: '256MiB', secrets: [GEMINI_API_KEY] },
  async (req, res) => {
    setCors(req, res);
    if (req.method === 'OPTIONS') return res.status(204).send('');
    if (req.method !== 'POST') return res.status(405).json({ error: 'method' });

    const m = /^Bearer (.+)$/.exec(req.get('authorization') || '');
    if (!m) return res.status(401).json({ error: 'auth' });
    let uid;
    try {
      uid = (await getAuth().verifyIdToken(m[1])).uid;
    } catch {
      return res.status(401).json({ error: 'auth' });
    }

    const acToken = req.get('x-firebase-appcheck');
    let acOk = false;
    if (acToken) {
      try {
        await getAppCheck().verifyToken(acToken);
        acOk = true;
      } catch {
        acOk = false;
      }
    }
    if (!acOk) {
      console.warn('appcheck missing or invalid', acToken ? 'invalid' : 'absent');
      if (ENFORCE_APP_CHECK) return res.status(401).json({ error: 'auth' });
    } else {
      console.log('appcheck ok');
    }

    const input = validateInput(req.body);
    if (!input.ok) return res.status(400).json({ error: input.error });

    try {
      const { text, field, lang, job, company, gender, pass, adBonus } = input.value;
      const { denied, left } = await consume(uid, req, { pass, adBonus });
      if (denied) return res.status(429).json({ error: denied });

      const contents = field === 'letter' ? buildLetterContents(text, job, company) : text;
      const maxOutputTokens = field === 'letter' ? 1200 : 700;
      const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY.value() });
      let out;
      let used = { location: BACKEND, model: '' };
      for (const model of MODELS) {
        try {
          out = await ai.models.generateContent({
            model,
            contents,
            config: { systemInstruction: buildSystemPrompt(field, lang, gender), maxOutputTokens, temperature: 0.4 },
          });
          used = { location: BACKEND, model };
          console.log('ai ok:', model);
          break;
        } catch (e) {
          if (e?.status !== 404) throw e;
          console.warn('model unavailable:', model);
        }
      }
      if (!out) throw new Error('no model available');
      await recordUsage(field, used, out.usageMetadata);
      const result = cleanOutput(out.text, field);
      if (!result) return res.status(502).json({ error: 'empty' });
      return res.json({ text: result, left });
    } catch (e) {
      // Текст користувача в логи не пишемо, лише тип помилки.
      // 402 = передплачений баланс Gemini API закінчився, 429 = перевищено квоту: користувачеві показуємо «сервіс зайнятий».
      if (e?.status === 402 || e?.status === 429) {
        console.error('ai balance or quota exhausted:', e.status);
        return res.status(503).json({ error: 'busy' });
      }
      console.error('improveText failed:', e?.status || e?.code || e?.name || 'error', String(e?.message || '').slice(0, 300));
      return res.status(502).json({ error: 'upstream' });
    }
  },
);
