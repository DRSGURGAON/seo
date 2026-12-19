#!/usr/bin/env node
// Weekly Search Console pull for the 3 websites (Actions: "Search Console report", gsc.yml).
// Writes out/<id>/GSC.md (report) and out/<id>/gsc.json (weekly history). StorageWale goes under storagewale-gurgaon.
// Env: GSC_SERVICE_ACCOUNT_JSON (the service account's JSON key), GSC_INSPECT_MAX (sitemap URLs inspected per site, default 120).
// Also out/<id>/gsc-queries.json (query + page rows) and the keyword plan out/<id>/KEYWORD-PLAN.md + keyword-plan.json (src/gscplan.js).
// Run: node scripts/gsc.js [--no-inspect]   (--no-inspect = queries + keyword plan only, keeps the week's report and index data)
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { gscClient, webAppClient, propertyFor, gscMarkdown } from '../src/gsc.js';
import { keywordPlan, planMarkdown, blogIdeas, trackRows } from '../src/gscplan.js';

const SITES = [
  { id: 'amex', host: 'americanpackersncr.in' },
  { id: 'drs', host: 'defencerelocationservices.in' },
  { id: 'storagewale-gurgaon', host: 'storagewale.com', label: 'storagewale.com (all cities)' },
];
const keyJson = (process.env.GSC_SERVICE_ACCOUNT_JSON || '').trim();
const appUrl = (process.env.SHEET_IMPORT_URL || '').trim(), appToken = (process.env.SHEET_IMPORT_TOKEN || '').trim();
if (!keyJson && !(appUrl && appToken)) { console.log('No GSC_SERVICE_ACCOUNT_JSON and no SHEET_IMPORT_URL/TOKEN: Search Console not connected yet (docs/search-console-setup.md).'); process.exit(0); }
const inspectMax = Number(process.env.GSC_INSPECT_MAX || 120), noInspect = process.argv.includes('--no-inspect');
const day = d => new Date(Date.now() + 5.5 * 3600e3 - d * 864e5).toISOString().slice(0, 10);
const to = day(3), from = day(30); // Search Console data lags 2-3 days

async function sitemapUrls(host) {
  const seen = new Set(), urls = new Set(), queue = [`https://${host}/sitemap.xml`, `https://${host}/sitemap-index.xml`];
  while (queue.length) {
    const u = queue.shift();
    if (seen.has(u)) continue;
    seen.add(u);
    const res = await fetch(u, { redirect: 'follow' }).catch(() => null);
    if (!res?.ok) continue;
    const xml = await res.text(), locs = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(m => m[1]);
    if (/<sitemapindex/i.test(xml)) queue.push(...locs); else locs.forEach(l => urls.add(l));
  }
  return [...urls];
}

async function redirectsOf(urls) {
  const out = new Map();
  for (const u of urls) {
    try {
      const res = await fetch(u, { method: 'HEAD', redirect: 'manual' });
      const loc = res.headers.get('location');
      if (res.status >= 300 && res.status < 400 && loc) out.set(u, new URL(loc, u).href);
    } catch {}
  }
  return out;
}

const gsc = keyJson ? await gscClient(keyJson) : webAppClient(appUrl, appToken);
const entries = await gsc.sites();
console.log(`Service account ${gsc.email} sees: ${entries.map(e => `${e.siteUrl} (${e.permissionLevel})`).join(', ') || 'no properties'}`);
let missing = 0;
for (const s of SITES) {
  const property = propertyFor(entries, s.host);
  if (!property) { console.log(`::warning::${s.host}: not shared with ${gsc.email} in Search Console`); missing++; continue; }
  const base = { startDate: from, endDate: to, rowLimit: 1000 };
  const [tot] = await gsc.query(property, { startDate: from, endDate: to });
  const queries = await gsc.query(property, { ...base, dimensions: ['query'] });
  const pages = await gsc.query(property, { ...base, dimensions: ['page'] });
  const qp = await gsc.query(property, { ...base, rowLimit: 5000, dimensions: ['query', 'page'] });
  const dir = `out/${s.id}`; mkdirSync(dir, { recursive: true });
  const rows = qp.map(r => ({ q: r.keys[0], page: r.keys[1], c: r.clicks, i: r.impressions, p: Math.round(r.position * 10) / 10 }));
  // A page that now redirects (e.g. DRS /packers-and-movers-in-gurgaon/ -> /) still collects impressions in Google for a few
  // weeks: count them for the page it redirects to, so the plan never says "deepen" a URL that no longer exists.
  const moved = await redirectsOf([...new Set(rows.map(r => r.page))].slice(0, 300));
  for (const r of rows) if (moved.has(r.page)) { r.from = r.page; r.page = moved.get(r.page); }
  writeFileSync(`${dir}/gsc-queries.json`, JSON.stringify({ from, to, rows }, null, 0).replace(/},{/g, '},\n{') + '\n');
  const blogs = existsSync(`${dir}/blogs.json`) ? JSON.parse(readFileSync(`${dir}/blogs.json`, 'utf8')).blogs || [] : [];
  const topics = keywordPlan(rows, { blogs });
  writeFileSync(`${dir}/keyword-plan.json`, JSON.stringify({ from, to, host: s.host, blogIdeas: blogIdeas(topics), track: trackRows(s.id, s.host, topics), topics: topics.slice(0, 60) }, null, 1) + '\n');
  writeFileSync(`${dir}/KEYWORD-PLAN.md`, planMarkdown({ label: s.label || s.host, from, to, topics }));
  console.log(`${s.host}: keyword plan, ${topics.length} topics (${qp.length} query/page rows)`);
  if (noInspect) continue;
  const inspected = [];
  if (!noInspect) {
    const urls = (await sitemapUrls(s.host)).slice(0, inspectMax);
    if (gsc.inspectMany) {
      for (let i = 0; i < urls.length; i += 20) { // 20 per web-app call (Apps Script time limit)
        try { for (const x of await gsc.inspectMany(property, urls.slice(i, i + 20))) inspected.push({ url: x.url, verdict: x.r?.verdict, coverageState: x.r?.coverageState, lastCrawlTime: x.r?.lastCrawlTime, error: x.error }); }
        catch (e) { console.log(`::warning::inspect: ${e.message}`); break; }
      }
    } else {
      for (const url of urls) {
        try { const r = await gsc.inspect(property, url); inspected.push({ url, verdict: r.verdict, coverageState: r.coverageState, lastCrawlTime: r.lastCrawlTime }); }
        catch (e) { inspected.push({ url, error: e.message }); if (/429|quota/i.test(e.message)) break; }
      }
    }
  }
  const histFile = `${dir}/gsc.json`, hist = existsSync(histFile) ? JSON.parse(readFileSync(histFile, 'utf8')) : { weeks: [] };
  const totals = { clicks: tot?.clicks || 0, impressions: tot?.impressions || 0, position: tot?.position || 0 };
  const prev = hist.weeks.filter(w => w.to !== to).pop();
  hist.weeks = hist.weeks.filter(w => w.to !== to).concat({ from, to, ...totals, indexed: inspected.filter(i => i.verdict === 'PASS').length, inspected: inspected.length,
    top: queries.slice(0, 50).map(q => ({ q: q.keys[0], c: q.clicks, i: q.impressions, p: Math.round(q.position * 10) / 10 })) });
  writeFileSync(histFile, JSON.stringify(hist, null, 1) + '\n');
  writeFileSync(`${dir}/GSC.md`, gscMarkdown({ label: s.label || s.host, property, from, to, totals, queries, pages, inspected, prev }));
  console.log(`${s.host}: ${totals.clicks} clicks, ${totals.impressions} impressions, ${queries.length} queries, indexed ${inspected.filter(i => i.verdict === 'PASS').length}/${inspected.length}`);
}
if (missing === SITES.length) process.exit(1);
