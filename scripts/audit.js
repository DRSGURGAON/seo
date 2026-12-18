#!/usr/bin/env node
// On-page audit of every tracked keyword's target page (the Keywords tab's target_url): score out of 100 and what to fix.
// Usage: node scripts/audit.js [business id...]     Writes out/<id>/AUDIT.md (and the Action run summary).
// Env: GBP_SHEET_ID (for the Keywords tab).
import fs from 'node:fs';
import { loadWorkbook, readTab, cellText } from '../src/sheet.js';
import { keywordsFor, mergeKeywordRows } from '../src/rank.js';
import { auditPage } from '../src/audit.js';

try { process.loadEnvFile('.env'); } catch {}
const only = process.argv.slice(2).filter(a => !a.startsWith('--'));
let rows = [];
if (process.env.GBP_SHEET_ID) {
  try {
    const wb = await loadWorkbook({ sheetId: process.env.GBP_SHEET_ID }), ws = wb.worksheets.find(w => w.name.trim().toLowerCase() === 'keywords');
    if (ws) rows = readTab(ws).map(({ data }) => Object.fromEntries(Object.entries(data).map(([k, v]) => [k, cellText(v)])));
  } catch (e) { console.warn(`Sheet not read: ${e.message}`); }
}
try { rows = mergeKeywordRows(rows, fs.readFileSync('docs/keywords-track.tsv', 'utf8')); } catch (e) { console.warn(`docs/keywords-track.tsv not read: ${e.message}`); }

const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const cache = new Map();
const get = async url => {
  if (!cache.has(url)) cache.set(url, fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; SEO-audit)' }, redirect: 'follow' })
    .then(async r => ({ status: r.status, final: r.url, html: await r.text() })).catch(e => ({ status: 0, error: e.message, html: '' })));
  return cache.get(url);
};

for (const biz of fs.readdirSync('businesses').filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(`businesses/${f}`, 'utf8')))) {
  if (biz.active === false || (only.length && !only.includes(biz.id))) continue;
  const kws = keywordsFor(biz, rows).map(k => ({ ...k, target_url: k.target_url || biz.website }));
  const out = [`# ${biz.name}: on-page audit (${today})`, '', 'Score = how well the target page is built for its keyword (title, H1, first lines, content, schema). Aim for 85+.', ''];
  const fixes = [];
  out.push('| Keyword | Page | Score | Words |', '|---|---|---|---|');
  for (const k of kws) {
    const r = await get(k.target_url);
    if (r.status !== 200) { out.push(`| ${k.keyword} | ${k.target_url} | page error ${r.status || r.error} | |`); continue; }
    const a = auditPage(r.html, k.keyword, r.final || k.target_url); // canonical compared with the URL after redirects (www vs non-www)
    out.push(`| ${k.keyword} | ${k.target_url.replace(/^https?:\/\/(www\.)?/, '')} | ${a.score} | ${a.words} |`);
    const bad = a.checks.filter(c => !c.ok);
    if (bad.length) fixes.push(`\n**${k.keyword}** (${k.target_url}, score ${a.score})`, ...bad.map(c => `- ${c.name}${c.info ? `: now ${c.info}` : ''}`));
    console.log(`${biz.id} | ${k.keyword} | ${a.score}${bad.length ? ` | fix: ${bad.map(c => c.name).join('; ')}` : ''}`);
  }
  if (fixes.length) out.push('', '## To fix', ...fixes);
  const md = out.join('\n') + '\n';
  fs.mkdirSync(`out/${biz.id}`, { recursive: true });
  fs.writeFileSync(`out/${biz.id}/AUDIT.md`, md);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
}
