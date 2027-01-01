#!/usr/bin/env node
// Checks where every business ranks on Google for its keywords and keeps the history, for client reports.
// Usage: node scripts/rank.js [business id...] [--depth 50] [--dry]
//   Keywords: the sheet's "Keywords" tab (business_id, keyword, target_url, check, location, volume, active);
//   a business without rows there is tracked on its primary/secondary keyword and blog_focus.
//   Writes out/<id>/rankings.json (every check, kept forever) and out/<id>/RESULTS.md (start vs now table).
// Env: SERPER_API_KEY (serper.dev), GBP_SHEET_ID, RANK_MAX_CREDITS (default 400 a run).
import fs from 'node:fs';
import { loadWorkbook, readTab, cellText } from '../src/sheet.js';
import { mergeKeywordRows, host, depthFor, pickOwnPlace, keywordsFor, checksFor, findOrganic, findPlace, locationFor, resultsMarkdown } from '../src/rank.js';

try { process.loadEnvFile('.env'); } catch {}
const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const depth = Math.min(100, Math.max(10, Number(opt('--depth', 50)) || 50));
const dry = args.includes('--dry'), force = args.includes('--force'); // --force: check again today, replacing today's result
// --weekly (scheduled runs): skip a keyword checked in the last 6 days, so the extra Monday/Tuesday schedule slots (GitHub skips
// or delays some) give one check a week, not several.
const weekly = args.includes('--weekly');
const only = args.filter((a, i) => !a.startsWith('--') && !['--depth'].includes(args[i - 1]));
const key = (process.env.SERPER_API_KEY || '').trim();
let credits = Number(process.env.RANK_MAX_CREDITS || 150), used = 0;
if (!key && !dry) { console.error('SERPER_API_KEY missing (repo secret / .env). Get one at serper.dev.'); process.exit(2); }

const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10); // IST date
const weekAgo = new Date(Date.now() + 5.5 * 3600e3 - 6 * 864e5).toISOString().slice(0, 10); // checks after this date count as this week's

let rows = [];
if (process.env.GBP_SHEET_ID) {
  try {
    const wb = await loadWorkbook({ sheetId: process.env.GBP_SHEET_ID }), ws = wb.worksheets.find(w => w.name.trim().toLowerCase() === 'keywords');
    if (ws) rows = readTab(ws).map(({ data }) => Object.fromEntries(Object.entries(data).map(([k, v]) => [k, cellText(v)])));
    else console.log(`No "Keywords" tab in the sheet (tabs: ${wb.worksheets.map(w => w.name).join(', ')}): tracking each business on its own keywords.`);
  } catch (e) { console.warn(`Sheet not read (${e.message}): tracking each business on its own keywords.`); }
}

try { rows = mergeKeywordRows(rows, fs.readFileSync('docs/keywords-track.tsv', 'utf8')); } catch (e) { console.warn(`docs/keywords-track.tsv not read: ${e.message}`); }
// Plus the top commercial topics from the Search Console keyword plan (out/<id>/keyword-plan.json, scripts/gsc.js), if not tracked yet.
for (const d of fs.existsSync('out') ? fs.readdirSync('out') : []) {
  try {
    const seen = new Set(rows.filter(r => r.business_id === d).map(r => String(r.keyword).toLowerCase().trim()));
    for (const t of JSON.parse(fs.readFileSync(`out/${d}/keyword-plan.json`, 'utf8')).track || []) if (!seen.has(t.keyword.toLowerCase())) rows.push(t);
  } catch {}
}

async function serper(endpoint, body) {
  if (credits <= 0) throw Object.assign(new Error('credit budget for this run used up'), { budget: true });
  credits--; used++;
  const res = await fetch(`https://google.serper.dev/${endpoint}`, { method: 'POST', headers: { 'X-API-KEY': key, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`Serper ${endpoint} HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

const bizFiles = fs.readdirSync('businesses').filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(`businesses/${f}`, 'utf8')));
const list = bizFiles.filter(b => b.active !== false && (!only.length || only.includes(b.id)));
let stopped = false;
for (const biz of list) {
  const file = `out/${biz.id}/rankings.json`;
  const history = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { business: biz.name, website: biz.website, checks: [] };
  const kws = keywordsFor(biz, rows);
  // Own Maps listing (cid + office location), looked up once and kept in the history file.
  if (!dry && !history.place && kws.some(k => checksFor(k, biz).maps)) {
    try {
      const area = (biz.address || '').split(',').slice(-3, -1).join(' ') || biz.widget?.city || '';
      const r = await serper('maps', { q: `${biz.name} ${area}`.trim(), gl: 'in', hl: 'en', location: locationFor(biz.widget?.city) });
      history.place = pickOwnPlace(r.places || [], biz);
      console.log(history.place ? `  own listing: ${history.place.title}, ${history.place.address} (cid ${history.place.cid})` : `  own Maps listing not found for "${biz.name} ${area}": Maps checked from the city centre`);
    } catch (e) { console.log(`  own listing lookup failed: ${e.message}`); }
  }
  const own = history.place ? { ...biz, cid: history.place.cid } : biz;
  console.log(`\n${biz.id}: ${kws.length} keywords`);
  for (const k of kws) {
    if (!force && history.checks.some(c => c.date === today && c.keyword === k.keyword)) { console.log(`  ${k.keyword}: already checked today`); continue; }
    if (weekly && !force && history.checks.some(c => c.keyword === k.keyword && c.date > weekAgo)) { console.log(`  ${k.keyword}: checked this week already`); continue; }
    const loc = k.location || locationFor(biz.widget?.city);
    history.location = loc;
    const { web, maps } = checksFor(k, biz);
    if (dry) { console.log(`  ${k.keyword} [${[web && 'google', maps && 'maps'].filter(Boolean).join(' + ')}] in ${loc}`); continue; }
    const check = { date: today, keyword: k.keyword, target_url: k.target_url, volume: k.volume };
    try {
      if (web) {
        const pages = [];
        const prev = history.checks.filter(c => c.keyword === k.keyword && (force || c.date < today) && c.web !== undefined).pop();
        const deep = depthFor(prev, today, k.full || depth);
        check.depth = deep;
        for (let page = 1; page <= deep / 10; page++) {
          const r = await serper('search', { q: k.keyword, gl: 'in', hl: 'en', location: loc, page });
          pages.push(r);
          if (page === 1) check.pack = findPlace(r.places || [], own);
          if (findOrganic(pages, biz.website).position || !(r.organic || []).length) break;
        }
        const o = findOrganic(pages, biz.website);
        check.web = o.position; check.web_url = o.url;
        // A same-day re-check (--force) looks less deep; keep the deeper "not found" that today's earlier check proved.
        if (o.position == null && prev?.date === today && prev.web == null && (prev.depth || depth) > deep) check.depth = prev.depth || depth;
        // Who is on top (for the report and to check the matching): first 5 sites of page 1.
        check.top = (pages[0]?.organic || []).slice(0, 5).map(x => host(x.link));
      }
      if (maps) {
        const near = history.place ? { ll: `@${history.place.lat},${history.place.lng},14z` } : { location: loc };
        const r = await serper('maps', { q: k.keyword, gl: 'in', hl: 'en', ...near });
        check.maps = findPlace(r.places || [], own);
        if (history.place) check.maps_from = 'office';
        check.maps_checked = (r.places || []).length;
        check.maps_top = (r.places || []).slice(0, 5).map(x => `${x.title}${x.website ? ` (${host(x.website)})` : ''}`);
      }
    } catch (e) {
      console.log(`  ${k.keyword}: ${e.message}`);
      if (e.budget) { stopped = true; break; }
      continue;
    }
    if (force) history.checks = history.checks.filter(c => !(c.date === today && c.keyword === k.keyword));
    history.checks.push(check);
    console.log(`  ${k.keyword}: top ${[...(check.top || []), ...(check.maps_top || [])].join(' | ')}`);
    console.log(`  ${k.keyword}: Google ${check.web ?? (web ? `${check.depth}+` : '-')}${check.pack ? `, local pack ${check.pack}` : ''}${maps ? `, Maps ${check.maps ?? `${check.maps_checked}+`}` : ''}${check.web_url ? ` (${check.web_url})` : ''}`);
  }
  if (!dry && history.checks.length) {
    fs.mkdirSync(`out/${biz.id}`, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(history, null, 1) + '\n');
    const md = resultsMarkdown(biz, history, depth) + reviewsLine(biz.id);
    fs.writeFileSync(`out/${biz.id}/RESULTS.md`, md);
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
  }
  if (stopped) { console.log(`\nCredit budget (RANK_MAX_CREDITS) used up: the rest is checked next run.`); break; }
}
console.log(`\nSerper credits used this run: ${used}`);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `Serper credits used this run: ${used}\n`);

// Google reviews now and gained in the last 30 days, from out/<id>/gbp-history.json (scripts/gbp-stats.js, daily).
function reviewsLine(id) {
  const f = `out/${id}/gbp-history.json`;
  if (!fs.existsSync(f)) return '';
  const h = JSON.parse(fs.readFileSync(f, 'utf8'));
  if (!h.length) return '';
  const now = h.at(-1), ago = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const base = h.filter(r => r.date <= ago).at(-1) || h[0];
  return `\n**Google reviews:** ${now.reviews} (${now.rating}★) on ${now.date}; +${now.reviews - base.reviews} since ${base.date}.\n`;
}
