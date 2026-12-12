// Claude client for structured JSON answers (blogs and posts), same call shape as geminiJson.
// Key: ANTHROPIC_API_KEY (.env locally, repository secret in Actions). Model: CLAUDE_MODEL (default claude-sonnet-5-5).
import Anthropic from '@anthropic-ai/sdk';

// Gemini schemas use 'OBJECT'/'STRING'; Claude takes standard JSON Schema with additionalProperties: false.
export function toJsonSchema(s) {
  if (!s || typeof s !== 'object') return s;
  const out = { type: String(s.type || '').toLowerCase() };
  if (s.properties) {
    out.properties = Object.fromEntries(Object.entries(s.properties).map(([k, v]) => [k, toJsonSchema(v)]));
    out.required = s.required || Object.keys(s.properties);
    out.additionalProperties = false;
  }
  if (s.items) out.items = toJsonSchema(s.items);
  if (s.enum) out.enum = s.enum;
  return out;
}

// Running token count per model, so a run can print what it cost.
export const usage = { calls: 0, input: 0, output: 0 };
const PRICE = { 'claude-sonnet-5-5': [2, 10], 'claude-haiku-5-5': [0.1, 0.5], 'claude-opus-5-5': [4, 20] }; // $ per 1M in/out
export const costUSD = (model = 'claude-sonnet-5-5') => {
  const [i, o] = PRICE[model] || PRICE['claude-sonnet-5-5'];
  return (usage.input * i + usage.output * o) / 1e6;
};

let client;
export async function claudeJson({ apiKey = process.env.ANTHROPIC_API_KEY, model = process.env.CLAUDE_MODEL || 'claude-sonnet-5-5', prompt, schema, effort = 'medium' }) {
  client ||= new Anthropic({ apiKey, maxRetries: 4, timeout: 300_000 });
  const res = await client.beta.messages.create({
    model,
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default', // a rare safety decline is answered by another model instead of failing the run
    output_config: { effort, format: { type: 'json_schema', schema: toJsonSchema(schema) } },
    messages: [{ role: 'user', content: prompt }],
  });
  usage.calls++;
  usage.input += res.usage?.input_tokens || 0;
  usage.output += res.usage?.output_tokens || 0;
  if (res.stop_reason === 'refusal') throw new Error(`Claude declined (${res.stop_details?.category || 'no category'})`);
  if (res.stop_reason === 'max_tokens') throw new Error('Claude answer cut off at max_tokens');
  const text = res.content.filter(b => b.type === 'text').map(b => b.text).join('');
  if (!text) throw new Error(`Claude returned no text (stop_reason ${res.stop_reason})`);
  return JSON.parse(text);
}
