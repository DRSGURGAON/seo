// Same task, two writers: Gemini (free) and Claude. Writes N blogs per business with each, through the SAME prompt and
// the SAME checks as the daily run, and saves them side by side for review. Nothing goes to the sheet or a website.
// node scripts/compare.js amex,drs,storagewale-gurgaon [perBiz=1]  -> out/compare/<date>/
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { generateBlogs, fetchSitePages, BLOG_SCHEMA, polishProblems } from '../src/blogs.js';
import { geminiJson } from '../src/gemini.js';
import { claudeJson, usage, costUSD } from '../src/claude.js';
import { auditPage } from '../src/audit.js';
import { markdownToHtml } from '../src/blogs.js';
import { todayIST, addDays } from '../src/daily.js';

try { process.loadEnvFile('.env'); } catch {}
const ids = (process.argv[2] || 'amex,drs,storagewale-gurgaon').split(',').map(s => s.trim()).filter(Boolean);
const perBiz = Number(process.argv[3] || 1);
const today = todayIST();
const dir = `out/compare/${today}`;
mkdirSync(dir, { recursive: true });
const read = p => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null);
const writers = {
  gemini: prompt => geminiJson({ apiKey: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL || 'gemini-3.8-flash', prompt, schema: BLOG_SCHEMA, temperature: 0.7 }),
  claude: prompt => claudeJson({ prompt, schema: BLOG_SCHEMA }),
};
if (!process.env.ANTHROPIC_API_KEY) delete writers.claude; // Gemini only (Claude drafts written elsewhere)
const rows = [];
for (const id of ids) {
  const biz = JSON.parse(readFileSync(`businesses/${id}.json`, 'utf8'));
  const existing = read(`out/${id}/blogs.json`)?.blogs || [];
  const sitePages = await fetchSitePages(biz.website).catch(() => []);
  const dates = Array.from({ length: perBiz }, (_, i) => addDays(today, 60 + i * 4)); // dates no real blog uses
  for (const [name, generate] of Object.entries(writers)) {
    const log = [];
    let calls = 0;
    const t0 = Date.now();
    let out = [];
    try {
      out = await generateBlogs({ biz, existing, dates, sitePages, triesPerBlog: 3, generate: p => { calls++; return generate(p); }, log: m => { log.push(m.trim()); console.log(`[${id} ${name}] ${m.trim()}`); } });
    } catch (e) { log.push(`ERROR ${e.message}`); console.log(`[${id} ${name}] ERROR ${e.message}`); }
    for (const b of out) {
      const html = `<html><head><title>${b.title}</title><meta name="description" content="${b.description}"></head><body><h1>${b.title}</h1>${markdownToHtml(b.body)}</body></html>`;
      const audit = auditPage(html, b.keyword, `${biz.website}/blogs/${b.slug}/`);
      const file = `${dir}/${id}-${name}-${b.date}.md`;
      writeFileSync(file, `# ${b.title}\n\nkeyword: ${b.keyword}\nslug: ${b.slug}\ndescription: ${b.description}\nwords: ${b.words}\n\n---\n\n${b.body}\n`);
      rows.push({ id, writer: name, date: b.date, keyword: b.keyword, title: b.title, words: b.words, attempts: calls, rejected: log.filter(l => /rejected/.test(l)), quality_left: polishProblems(biz, b), audit_score: audit.score, seconds: Math.round((Date.now() - t0) / 1000), file });
    }
    if (!out.length) rows.push({ id, writer: name, failed: true, attempts: calls, rejected: log.filter(l => /rejected|ERROR/.test(l)) });
  }
}
const summary = { date: today, claude: { model: process.env.CLAUDE_MODEL || 'claude-sonnet-5-5', calls: usage.calls, input_tokens: usage.input, output_tokens: usage.output, cost_usd: +costUSD(process.env.CLAUDE_MODEL).toFixed(4) }, rows };
writeFileSync(`${dir}/summary.json`, JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary.claude), '\n', rows.map(r => `${r.id} ${r.writer}: ${r.failed ? 'FAILED' : `"${r.title}" ${r.words}w, ${r.attempts} call(s), audit ${r.audit_score}, rules left ${r.quality_left.length}`}`).join('\n '));
