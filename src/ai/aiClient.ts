import { AI_CONFIG } from './config';
import { aiErrorFromResponse, isLetterGender, type AiErrorCode, type LetterGender } from '../domain/aiAssist';
import type { DocLang } from '../domain/types';
import { isPassActive } from './aiAds';

const TOKEN_KEY = 'cvmaker.aiAuth';
const CONSENT_KEY = 'cvmaker.aiConsent';
const LETTER_CONSENT_KEY = 'cvmaker.aiLetterConsent';
const GENDER_KEY = 'cvmaker.aiLetterGender';

interface Tokens {
  idToken: string;
  refreshToken: string;
  /** Момент закінчення дії idToken, мс */
  expiresAt: number;
}

export class AiError extends Error {
  constructor(public code: AiErrorCode) {
    super(code);
  }
}

export function hasAiConsent(): boolean {
  try {
    return localStorage.getItem(CONSENT_KEY) === '1';
  } catch {
    return false;
  }
}

export function setAiConsent(): void {
  try {
    localStorage.setItem(CONSENT_KEY, '1');
  } catch {
    /* пам'ять недоступна: згоду просто спитаємо ще раз */
  }
}

/** Згода на лист окрема: туди йде більше даних (зміст CV й текст вакансії). */
export function hasLetterConsent(): boolean {
  try {
    return localStorage.getItem(LETTER_CONSENT_KEY) === '1';
  } catch {
    return false;
  }
}

export function setLetterConsent(): void {
  try {
    localStorage.setItem(LETTER_CONSENT_KEY, '1');
  } catch {
    /* згоду просто спитаємо ще раз */
  }
}

function loadTokens(): Tokens | null {
  try {
    const v = JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null') as Tokens | null;
    return v && typeof v.idToken === 'string' && typeof v.refreshToken === 'string' ? v : null;
  } catch {
    return null;
  }
}

function saveTokens(t: Tokens): void {
  try {
    localStorage.setItem(TOKEN_KEY, JSON.stringify(t));
  } catch {
    /* без збереження просто створимо анонімний вхід наново */
  }
}

async function postJson(url: string, body: unknown, signal: AbortSignal, headers: Record<string, string> = {}) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { res, data };
}

/** Анонімний вхід Firebase (без пошти й пароля): потрібен лише для лічильників і захисту від зловживань. */
async function signUp(signal: AbortSignal): Promise<Tokens> {
  const { res, data } = await postJson(`${AI_CONFIG.signUpUrl}?key=${AI_CONFIG.apiKey}`, { returnSecureToken: true }, signal);
  if (!res.ok || typeof data.idToken !== 'string') throw new AiError('auth');
  const t = { idToken: data.idToken, refreshToken: String(data.refreshToken), expiresAt: Date.now() + Number(data.expiresIn || 3600) * 1000 };
  saveTokens(t);
  return t;
}

async function refresh(old: Tokens, signal: AbortSignal): Promise<Tokens> {
  const res = await fetch(`${AI_CONFIG.refreshUrl}?key=${AI_CONFIG.apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(old.refreshToken)}`,
    signal,
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok || typeof data.id_token !== 'string') return signUp(signal);
  const t = { idToken: data.id_token, refreshToken: String(data.refresh_token), expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000 };
  saveTokens(t);
  return t;
}

async function getToken(signal: AbortSignal): Promise<string> {
  const cur = loadTokens();
  if (!cur) return (await signUp(signal)).idToken;
  if (cur.expiresAt - Date.now() > 60_000) return cur.idToken;
  return (await refresh(cur, signal)).idToken;
}

/**
 * Токен App Check (Play Integrity): підтверджує серверу, що запит іде зі справжнього додатка з Google Play.
 * Лише в Android-додатку; у браузері або при збої повертає null (сервер у режимі спостереження це пропустить).
 */
let appCheckReady: Promise<boolean> | null = null;
async function getAppCheckToken(): Promise<string | null> {
  try {
    const { Capacitor } = await import('@capacitor/core');
    if (!Capacitor.isNativePlatform()) return null;
    const { FirebaseAppCheck } = await import('@capacitor-firebase/app-check');
    appCheckReady ??= FirebaseAppCheck.initialize({ isTokenAutoRefreshEnabled: true }).then(
      () => true,
      () => false,
    );
    if (!(await appCheckReady)) return null;
    const { token } = await FirebaseAppCheck.getToken({ forceRefresh: false });
    return token || null;
  } catch {
    return null;
  }
}

async function callAi(payload: Record<string, unknown>, adBonus: boolean): Promise<string> {
  const body = { ...payload, pass: isPassActive(), adBonus };
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), AI_CONFIG.timeoutMs);
  try {
    let token = await getToken(ctl.signal);
    for (let attempt = 0; attempt < 2; attempt++) {
      const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
      const appCheck = await getAppCheckToken();
      if (appCheck) headers['X-Firebase-AppCheck'] = appCheck;
      const { res, data } = await postJson(AI_CONFIG.functionUrl, body, ctl.signal, headers);
      if (res.ok && typeof data.text === 'string' && data.text) return data.text;
      const code = aiErrorFromResponse(res.status, data.error);
      // Токен міг застаріти або бути відкликаним: один раз створюємо вхід наново й повторюємо.
      if (code === 'auth' && attempt === 0) {
        token = (await signUp(ctl.signal)).idToken;
        continue;
      }
      throw new AiError(code);
    }
    throw new AiError('upstream');
  } catch (e) {
    if (e instanceof AiError) throw e;
    throw new AiError('network');
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Надсилає ЛИШЕ текст одного поля (без імені, телефону й пошти) на хмарну функцію й повертає покращений варіант.
 * Кидає AiError з кодом, який `aiErrorMessageKey` переводить у повідомлення.
 */
export function improveText(text: string, field: 'summary' | 'bullets', lang: DocLang, adBonus = false): Promise<string> {
  return callAi({ text, field, lang }, adBonus);
}

/** Супровідний лист: конспект CV (без імені й контактів), необов'язково вакансія й назва компанії. */
export function writeLetter(digest: string, job: string, company: string, lang: DocLang, gender: LetterGender, adBonus = false): Promise<string> {
  return callAi({ text: digest, field: 'letter', lang, job, company, gender }, adBonus);
}

/** Останній обраний рід листа; за замовчуванням нейтральний. */
export function loadLetterGender(): LetterGender {
  try {
    const v = localStorage.getItem(GENDER_KEY);
    return isLetterGender(v) ? v : 'n';
  } catch {
    return 'n';
  }
}

export function saveLetterGender(g: LetterGender): void {
  try {
    localStorage.setItem(GENDER_KEY, g);
  } catch {
    /* не запам'ятовуємо */
  }
}
