// Blind judge (Gemini) of docs/judge/pairs.json: each pair twice, A/B swapped. Prints results; writes out/judge/gemini.json.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { geminiJson } from '../src/gemini.js';
import { judgePrompt, JUDGE_SCHEMA, combine } from '../src/judge.js';
try { process.loadEnvFile('.env'); } catch {}
const pairs = JSON.parse(readFileSync('docs/judge/pairs.json', 'utf8'));
const model = process.env.JUDGE_MODEL || process.env.GEMINI_MODEL || 'gemini-3.8-pro';
const ask = (biz, A, B) => geminiJson({ apiKey: process.env.GEMINI_API_KEY, model, prompt: judgePrompt(biz, A, B), schema: JUDGE_SCHEMA, temperature: 0 });
const out = [];
for (const p of pairs) {
  const r1 = await ask(p.business, p.gemini, p.claude);
  const r2 = await ask(p.business, p.claude, p.gemini);
  const c = combine(r1, r2);
  out.push({ id: p.id, ...c, raw: [r1, r2] });
  console.log(`\n=== ${p.id}: Gemini ${c.gemini_total} vs Claude ${c.claude_total} (of 70); wins ${JSON.stringify(c.wins)}`);
  console.log('Gemini article scores:', JSON.stringify(c.gemini));
  console.log('Claude article scores:', JSON.stringify(c.claude));
  console.log('Invented/wrong in Gemini article:', c.invented.gemini.join(' | ') || 'none');
  console.log('Invented/wrong in Claude article:', c.invented.claude.join(' | ') || 'none');
  console.log('Reasons:', c.reasons.join(' /// '));
}
mkdirSync('out/judge', { recursive: true });
writeFileSync('out/judge/gemini.json', JSON.stringify(out, null, 2));
