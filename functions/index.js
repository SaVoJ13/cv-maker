// ШІ-помічник CV Maker: покращення тексту. Регіон ЄС, без збереження тексту користувача.
const { onRequest } = require('firebase-functions/v2/https');
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getAppCheck } = require('firebase-admin/app-check');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { GoogleGenAI } = require('@google/genai');
const crypto = require('node:crypto');
const { extractUsage, statsUpdate } = require('./usage');
const { validateInput, buildLetterContents, dayKey, checkLimits, LIMITS, buildSystemPrompt, cleanOutput } = require('./limits');

initializeApp();
const db = getFirestore();

const REGION = 'europe-west1';
// Моделі за порядком пріоритету: далі йдемо лише якщо модель недоступна (404) у цьому регіоні.
// Регіони обробки: лише ЄС (багаторегіон eu і конкретні регіони), global не використовуємо.
const AI_LOCATIONS = ['eu', 'europe-west4', 'europe-west1'];
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.8-flash'];
// App Check (Play Integrity). false = режим спостереження: запити без токена приймаємо, але пишемо в журнал.
// Коли в журналі стабільно «appcheck ok» від справжніх збірок, ставимо true: тоді запити без дійсного токена відхиляються.
const ENFORCE_APP_CHECK = false;
// Облік токенів потрібен лише на час тестування (внутрішнє тестування), щоб знати середню ціну запиту.
// Перед випуском ШІ в Production поставте false й розгорніть функцію: тоді статистика не збирається й не логується.
const COLLECT_USAGE_STATS = true;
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

/** Атомарно збільшує три лічильники й повертає код відмови, якщо ліміт перевищено. */
async function consume(uid, req) {
  const day = dayKey(new Date());
  const refs = {
    global: db.doc(`usage/${day}_global`),
    user: db.doc(`usage/${day}_u_${uid}`),
    ip: db.doc(`usage/${day}_ip_${ipKey(req, day)}`),
  };
  return db.runTransaction(async (tx) => {
    const [g, u, i] = await Promise.all([tx.get(refs.global), tx.get(refs.user), tx.get(refs.ip)]);
    const counts = { global: g.data()?.n || 0, user: u.data()?.n || 0, ip: i.data()?.n || 0 };
    const denied = checkLimits(counts);
    if (denied) return denied;
    // expireAt: підключіть TTL-політику Firestore на це поле, щоб лічильники самі зникали.
    const expireAt = new Date(Date.now() + 3 * 24 * 3600 * 1000);
    for (const r of Object.values(refs)) tx.set(r, { n: FieldValue.increment(1), expireAt }, { merge: true });
    return null;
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
  { region: REGION, cors: false, maxInstances: 5, timeoutSeconds: 40, memory: '256MiB' },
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
      const denied = await consume(uid, req);
      if (denied) return res.status(429).json({ error: denied });

      const project = process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT;
      const { text, field, lang, job, company, gender } = input.value;
      const contents = field === 'letter' ? buildLetterContents(text, job, company) : text;
      const maxOutputTokens = field === 'letter' ? 1200 : 700;
      let out;
      let used = { location: '', model: '' };
      outer: for (const location of AI_LOCATIONS) {
        const ai = new GoogleGenAI({ vertexai: true, project, location });
        for (const model of MODELS) {
          try {
            out = await ai.models.generateContent({
              model,
              contents,
              config: { systemInstruction: buildSystemPrompt(field, lang, gender), maxOutputTokens, temperature: 0.4 },
            });
            used = { location, model };
            console.log('ai ok:', location, model);
            break outer;
          } catch (e) {
            if (e?.status !== 404) throw e;
            console.warn('model unavailable:', location, model);
          }
        }
      }
      if (!out) throw new Error('no model available');
      await recordUsage(field, used, out.usageMetadata);
      const result = cleanOutput(out.text, field);
      if (!result) return res.status(502).json({ error: 'empty' });
      return res.json({ text: result, limits: LIMITS.perUser });
    } catch (e) {
      // Текст користувача в логи не пишемо, лише тип помилки.
      console.error('improveText failed:', e?.status || e?.code || e?.name || 'error', String(e?.message || '').slice(0, 300));
      return res.status(502).json({ error: 'upstream' });
    }
  },
);
