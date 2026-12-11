// Облік витрат токенів ШІ-помічника. Чиста логіка (без Firebase), щоб її можна було тестувати.
// Зберігаються лише ЛІЧИЛЬНИКИ токенів і оцінка вартості; тексти користувачів не зберігаються.

/**
 * Орієнтовні ціни, USD за 1 млн токенів. ОЦІНКА: джерело — публічні огляди тарифів Vertex AI на 11.12.2026
 * (gemini-3.5-flash-lite: $0.30 вхід / $2.50 вихід для global; для не-global регіонів вхід $0.33, вихід вважаємо +10%).
 * Остаточна правда — рахунок у Google Cloud Billing. Оновлюйте ці числа, коли Google змінює тарифи.
 */
const PRICES_USD_PER_M = {
  'gemini-3.5-flash-lite': { input: 0.33, output: 2.75 },
  'gemini-3.5-flash': { input: 1.65, output: 13.75 },
  'gemini-3.8-flash': { input: 1.65, output: 13.75 },
};
/** Якщо модель невідома, беремо найдорожчий тариф зі списку (краще переоцінити, ніж недооцінити). */
const FALLBACK_PRICE = { input: 1.65, output: 13.75 };

function num(v) {
  return Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
}

/** Витягує кількість токенів із usageMetadata відповіді моделі. Вихід = текст + «думки» (їх теж оплачують). */
function extractUsage(meta) {
  const m = meta || {};
  return {
    promptTokens: num(m.promptTokenCount),
    outputTokens: num(m.candidatesTokenCount),
    thoughtTokens: num(m.thoughtsTokenCount),
  };
}

/** Вартість запиту в мікродоларах (цілі числа без похибок додавання). */
function estimateCostMicroUsd(model, usage) {
  const p = PRICES_USD_PER_M[model] || FALLBACK_PRICE;
  // USD за 1 млн токенів = мікродолар за 1 токен
  return Math.round(usage.promptTokens * p.input + (usage.outputTokens + usage.thoughtTokens) * p.output);
}

/** Поля лічильника для однієї групи (загалом, за типом запиту). `inc` = FieldValue.increment. */
function counters(usage, costMicroUsd, inc) {
  return {
    requests: inc(1),
    promptTokens: inc(usage.promptTokens),
    outputTokens: inc(usage.outputTokens),
    thoughtTokens: inc(usage.thoughtTokens),
    costMicroUsd: inc(costMicroUsd),
  };
}

/** Документ добової статистики: загалом, за типом запиту (summary/bullets/letter) і за моделлю. */
function statsUpdate(field, model, location, usage, inc) {
  const cost = estimateCostMicroUsd(model, usage);
  const c = counters(usage, cost, inc);
  return {
    ...c,
    byField: { [field]: counters(usage, cost, inc) },
    byModel: { [`${location}__${model}`]: { requests: inc(1), costMicroUsd: inc(cost) } },
  };
}

/** Середні значення з накопичених лічильників (для розрахунку «скільки коштує один запит»). */
function averages(stats) {
  const n = stats && stats.requests ? stats.requests : 0;
  if (!n) return null;
  return {
    requests: n,
    avgPromptTokens: Math.round(stats.promptTokens / n),
    avgOutputTokens: Math.round(stats.outputTokens / n),
    avgThoughtTokens: Math.round(stats.thoughtTokens / n),
    avgCostUsd: stats.costMicroUsd / n / 1e6,
  };
}

module.exports = { PRICES_USD_PER_M, FALLBACK_PRICE, extractUsage, estimateCostMicroUsd, statsUpdate, averages };
