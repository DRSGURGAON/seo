#!/usr/bin/env node
// Adds the rows of blog and post CSVs (*.blogs.csv -> <id>_blogs, *.posts.csv -> <id>_posts) of the Google Sheet, through the sheet's Apps Script web app
// (apps-script/sheet-import.gs). Only adds: rows whose id is already in the tab are skipped, nothing is changed.
// Usage: node scripts/sheet-import.js <file or folder>...   (finds every *.blogs.csv)
// Env: SHEET_IMPORT_URL, SHEET_IMPORT_TOKEN (repo secrets in Actions, .env locally).
import fs from 'node:fs';
import path from 'node:path';
import { parseCsv } from '../src/blogs.js';
import { BLOG_COLUMNS, POST_COLUMNS, blogsTab, postsTab } from '../src/sheet.js';

const url = (process.env.SHEET_IMPORT_URL || '').trim(), token = (process.env.SHEET_IMPORT_TOKEN || '').trim(); // pasted secrets often end with a newline
if (!url || !token) { console.error('SHEET_IMPORT_URL and SHEET_IMPORT_TOKEN are needed (repo secrets). See apps-script/sheet-import.gs.'); process.exit(2); }

const files = [];
const walk = p => { const s = fs.statSync(p); if (s.isDirectory()) fs.readdirSync(p).forEach(f => walk(path.join(p, f))); else if (/\.(blogs|posts)\.csv$/.test(p)) files.push(p); };
process.argv.slice(2).forEach(p => fs.existsSync(p) ? walk(p) : console.warn(`not found: ${p}`));
if (!files.length) { console.log('No *.blogs.csv or *.posts.csv files found, nothing to import.'); process.exit(0); }

// Group by tab; the business id comes from each row's id (<business>-blog-YYYYMMDD / <business>-YYYYMMDD),
// not the folder name (a downloaded artifact puts the CSV in a folder named after the artifact).
const byTab = new Map();
for (const f of files) {
  const kind = f.endsWith('.blogs.csv') ? 'blogs' : 'posts';
  for (const r of parseCsv(fs.readFileSync(f, 'utf8'))) {
    const re = kind === 'blogs' ? /^([a-z0-9][a-z0-9-]*)-blog-\d{8}$/ : /^([a-z0-9][a-z0-9-]*?)-(?:offer-)?\d{8}$/;
    const id = (r.id || '').match(re)?.[1];
    if (!id || !r.date) { console.warn(`${f}: row without a ${kind} id skipped (${r.id || 'empty'})`); continue; }
    const tab = kind === 'blogs' ? blogsTab(id) : postsTab(id);
    if (!byTab.has(tab)) byTab.set(tab, { columns: kind === 'blogs' ? BLOG_COLUMNS : POST_COLUMNS, rows: [] });
    byTab.get(tab).rows.push(r);
  }
}
const summary = [];
let failed = 0;
for (const [tab, { columns, rows }] of byTab) {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, tab, columns, rows }), redirect: 'follow' });
  const text = await res.text();
  let r; try { r = JSON.parse(text); } catch { r = { ok: false, error: `HTTP ${res.status}: ${text.slice(0, 200)}` }; }
  if (!r.ok) { failed++; summary.push(`${tab}: FAILED - ${r.error}`); continue; }
  summary.push(`${tab}: ${r.added} added${r.skipped.length ? `, ${r.skipped.length} already there` : ''}${r.created ? ' (new tab)' : ''}`);
}
const report = summary.map(s => `- ${s}`).join('\n');
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Added to the Google Sheet\n${report}\n`);
process.exitCode = failed ? 1 : 0;
