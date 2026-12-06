// Reads Atom's settings from environment variables (Node: process.env, Cloudflare: env).
// Every setting has a safe default, so `npm start` works with no .env file (mock mode).

const num = (v, fallback) => {
  const n = Number(v);
  return v === undefined || v === '' || Number.isNaN(n) ? fallback : n;
};

export const DEFAULTS = Object.freeze({
  region: 'ap-south-1', // Mumbai: closest to Kerala, served through the Global profile
  modelId: 'global.amazon.ergo-1.0',
  reasoningEffort: 'low', // low | medium | high | xhigh | max ("none" is rejected by Bedrock)
  maxTokens: 8192, // AWS recommends >= 8192 because reasoning uses part of it
  rateLimitPerMin: 10,
  maxHistory: 20,
  maxInputChars: 24000,
  timeoutMs: 120000,
  // Bedrock on-demand price for the Global profile, USD per 1M tokens (Dec 2026)
  priceInputPerM: 1.0,
  priceOutputPerM: 3.0,
  priceCachedPerM: 0.03,
});

export function configFromEnv(env = {}) {
  const apiKey = env.BEDROCK_API_KEY || env.AWS_BEARER_TOKEN_BEDROCK || '';
  const region = env.AWS_REGION || DEFAULTS.region;
  const backend = (env.ATOM_BACKEND || (apiKey ? 'bedrock' : 'mock')).toLowerCase();

  if (!['bedrock', 'mock'].includes(backend)) {
    throw new Error(`ATOM_BACKEND must be "bedrock" or "mock", got "${backend}"`);
  }
  if (backend === 'bedrock' && !apiKey) {
    throw new Error('ATOM_BACKEND=bedrock needs BEDROCK_API_KEY (your Amazon Bedrock API key)');
  }

  return {
    backend,
    apiKey,
    region,
    baseUrl: (env.BEDROCK_BASE_URL || `https://bedrock-runtime.${region}.amazonaws.com/openai/v1`).replace(/\/+$/, ''),
    modelId: env.ERGO_MODEL_ID || DEFAULTS.modelId,
    reasoningEffort: env.ERGO_REASONING_EFFORT || DEFAULTS.reasoningEffort,
    maxTokens: num(env.ERGO_MAX_TOKENS, DEFAULTS.maxTokens),
    timeoutMs: num(env.ERGO_TIMEOUT_MS, DEFAULTS.timeoutMs),
    passcode: env.ATOM_PASSCODE || '',
    rateLimitPerMin: num(env.ATOM_RATE_LIMIT_PER_MIN, DEFAULTS.rateLimitPerMin),
    maxHistory: num(env.ATOM_MAX_HISTORY, DEFAULTS.maxHistory),
    maxInputChars: num(env.ATOM_MAX_INPUT_CHARS, DEFAULTS.maxInputChars),
    pricing: {
      inputPerM: num(env.PRICE_INPUT_PER_M, DEFAULTS.priceInputPerM),
      outputPerM: num(env.PRICE_OUTPUT_PER_M, DEFAULTS.priceOutputPerM),
      cachedPerM: num(env.PRICE_CACHED_PER_M, DEFAULTS.priceCachedPerM),
    },
  };
}

/** Cost of one reply in USD from token usage. Cached input tokens are billed at the cache-read price. */
export function costUsd(usage, pricing) {
  if (!usage) return 0;
  const cached = Math.min(usage.cachedInputTokens || 0, usage.inputTokens || 0);
  const freshInput = (usage.inputTokens || 0) - cached;
  return (
    (freshInput * pricing.inputPerM + cached * pricing.cachedPerM + (usage.outputTokens || 0) * pricing.outputPerM) /
    1_000_000
  );
}
