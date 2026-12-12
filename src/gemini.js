// Minimal Gemini client (REST, no SDK). Returns parsed JSON from a structured-output call.
const API = 'https://generativelanguage.googleapis.com/v1beta/models';

// Gemini often answers 429/500/503 ("high demand") for a short while: wait and try again instead of losing the whole run.
const RETRY = new Set([429, 500, 502, 503, 504, 'network']); // 'network': connection dropped or no answer in time
// A 429 for the DAILY quota (free tier: a few requests per model per day) does not clear by waiting minutes:
// don't retry it, only try another model (each model has its own daily quota).
export const isDailyQuota = body => /PerDay|per day/i.test(JSON.stringify(body?.error || ''));
export async function withRetry(call, { tries = 5, wait = ms => new Promise(r => setTimeout(r, ms)), baseMs = 5000 } = {}) {
  for (let i = 1; ; i++) {
    try { return await call(); } catch (e) {
      if (i >= tries || !RETRY.has(e.status) || e.daily) throw e;
      const ms = baseMs * 2 ** (i - 1);
      console.log(`  Gemini ${e.status === 'network' ? 'not reachable' : `busy (${e.status})`}, retrying in ${Math.round(ms / 1000)}s (${i}/${tries - 1})`);
      await wait(ms);
    }
  }
}

// Text models this key can use, newest first, flash before pro (cheaper), then any other new text model Google adds
// (whatever its name, e.g. a new family), so a new free model is used as soon as the key lists it. Never image, tts,
// audio, live, embedding or other non-text variants.
export async function listTextModels(apiKey, fetchFn = fetch) {
  const res = await fetchFn(`${API}?pageSize=200`, { headers: { 'x-goog-api-key': apiKey } });
  if (!res.ok) return [];
  const body = await res.json().catch(() => ({}));
  const ver = n => n.match(/gemini-([\d.]+)/)[1].split('.').map(Number);
  return (body.models || [])
    .filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
    .map(m => m.name.replace(/^models\//, ''))
    .filter(n => /^gemini-\d[\d.]*-[a-z0-9-]+$/.test(n) && !/image|tts|audio|live|embed|vision|aqa|robotics|computer|native|lite|exp|\d{3,}/.test(n))
    .sort((a, b) => {
      const rank = n => (/^gemini-[\d.]+-(flash|pro)(-latest)?$/.test(n) ? 0 : /preview/.test(n) ? 2 : 1);
      if (rank(a) !== rank(b)) return rank(a) - rank(b);
      const [x, y] = [ver(a), ver(b)];
      for (let i = 0; i < Math.max(x.length, y.length); i++) if ((y[i] || 0) !== (x[i] || 0)) return (y[i] || 0) - (x[i] || 0);
      return (a.includes('flash') ? 0 : 1) - (b.includes('flash') ? 0 : 1);
    });
}

// When the chosen model stays busy after all retries, or its free daily quota is used up, try the other models
// (GEMINI_FALLBACK_MODELS, comma-separated, or every text model this key can use, flash first). Each model has its own
// free daily quota, so going through all of them gets the most content out of a free key. A model whose daily quota is
// used up is not tried again in this run; the one that answers is kept until it runs out too.
const switched = new Map();
const exhausted = new Set();
export async function geminiJson(opts, { list = listTextModels, retry = {}, log = console.log } = {}) {
  const first = switched.get(opts.model) || opts.model;
  let lastErr;
  if (!exhausted.has(first)) {
    try { return await withRetry(() => geminiJsonOnce({ ...opts, model: first }), retry); } catch (e) {
      if (!RETRY.has(e.status) && e.status !== 404) throw e; // 404: model name gone or never existed, use another
      lastErr = e;
      if (e.daily || e.status === 404) exhausted.add(first);
    }
  }
  const env = (process.env.GEMINI_FALLBACK_MODELS || '').split(',').map(s => s.trim()).filter(Boolean);
  const alts = (env.length ? env : await list(opts.apiKey)).filter(m => m !== first && !exhausted.has(m)).slice(0, 12);
  for (const model of alts) {
    log(`  ${first} ${lastErr?.daily || exhausted.has(first) ? 'daily quota used up' : 'still busy'}, trying ${model}`);
    try {
      const out = await withRetry(() => geminiJsonOnce({ ...opts, model }), { ...retry, tries: 3 });
      switched.set(opts.model, model);
      log(`  using ${model} for the rest of this run`);
      return out;
    } catch (e) {
      if (!RETRY.has(e.status) && e.status !== 404) throw e;
      if (e.daily || e.status === 404) exhausted.add(model);
      if (!lastErr || !(lastErr.daily && e.status === 404)) lastErr = e;
    }
  }
  throw lastErr || Object.assign(new Error('Gemini 429: DAILY QUOTA used up on every model for this key'), { status: 429, daily: true });
}
export const resetModelSwitch = () => { switched.clear(); exhausted.clear(); };

// A request that hangs is given up after this long and retried, so one stuck call cannot hold a run for half an hour.
const TIMEOUT_MS = 150_000;
async function geminiJsonOnce({ apiKey, model, prompt, schema, temperature = 0.9 }) {
  let res, body;
  try {
    res = await fetch(`${API}/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature, responseMimeType: 'application/json', responseSchema: schema },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    body = await res.json().catch(() => ({}));
  } catch (e) {
    throw Object.assign(new Error(`Gemini not reachable (${e.name === 'TimeoutError' ? `no answer in ${TIMEOUT_MS / 1000}s` : e.cause?.code || e.message})`), { status: 'network' });
  }
  if (!res.ok) {
    const daily = res.status === 429 && isDailyQuota(body);
    throw Object.assign(new Error(`Gemini ${res.status}: ${daily ? 'DAILY QUOTA used up for this key (free tier); it resets at 13:30 IST, or turn on billing for the key. ' : ''}${body.error?.message || res.statusText}`), { status: res.status, daily });
  }
  const text = body.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
  if (!text) throw new Error(`Gemini returned no text (finishReason: ${body.candidates?.[0]?.finishReason || 'unknown'})`);
  return JSON.parse(text);
}

// Image generation. Returns { mimeType, data: Buffer }. Model is set by the caller (GEMINI_IMAGE_MODEL).
export async function geminiImage({ apiKey, model, prompt, aspectRatio = '4:3' }) {
  const res = await fetch(`${API}/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio } },
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const hint = res.status === 404 ? ' (model not found: set the GEMINI_IMAGE_MODEL variable to a current Gemini image model)' : '';
    throw new Error(`Gemini ${res.status}: ${body.error?.message || res.statusText}${hint}`);
  }
  const part = body.candidates?.[0]?.content?.parts?.find(p => p.inlineData?.data);
  if (!part) throw new Error(`Gemini returned no image (finishReason: ${body.candidates?.[0]?.finishReason || 'unknown'})`);
  return { mimeType: part.inlineData.mimeType || 'image/png', data: Buffer.from(part.inlineData.data, 'base64') };
}
