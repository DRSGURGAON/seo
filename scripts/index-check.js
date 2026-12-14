#!/usr/bin/env node
// Weekly "pages in Google" check for the 3 websites: every URL in the site's sitemap vs the URLs Google shows for
// site:<domain> (Serper, pages of 10, up to 100 results = at most 10 credits a site). site: is a sample, not Search
// Console, so a URL "not seen" may still be indexed; the trend week to week is what counts.
// Writes out/<id>/INDEX.md (latest list) and out/<id>/index.json (history). StorageWale (one site, three city
// profiles) is written under storagewale-gurgaon.
// Env: SERPER_API_KEY. Run: node scripts/index-check.js [--force] [--dry]   (--force: check again within the week)
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';

const SITES = [
  { id: 'amex', host: 'americanpackersncr.in' },
  { id: 'drs', host: 'defencerelocationservices.in' },
  { id: 'storagewale-gurgaon', host: 'storagewale.com', label: 'storagewale.com (all cities)' },
];
const args = process.argv.slice(2), force = args.includes('--force'), dry = args.includes('--dry');
const key = (process.env.SERPER_API_KEY || '').trim();
if (!key && !dry) { console.error('SERPER_API_KEY missing'); process.exit(2); }
const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const weekAgo = new Date(Date.now() + 5.5 * 3600e3 - 6 * 864e5).toISOString().slice(0, 10);

// Same page whatever the host spelling (www or not), trailing slash or query.
const norm = u => { try { const x = new URL(u); return x.hostname.replace(/^www\./, '') + (x.pathname.replace(/\/+$/, '') || ''); } catch { return ''; } };

async function sitemapUrls(host) {
  const seen = new Set(), urls = new Set();
  const queue = [`https://${host}/sitemap.xml`, `https://${host}/sitemap-index.xml`];
  while (queue.length) {
    const u = queue.shift();
    if (seen.has(u)) continue;
    seen.add(u);
    const res = await fetch(u, { redirect: 'follow' }).catch(() => null);
    if (!res?.ok) continue;
    const xml = await res.text();
    const locs = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(m => m[1]);
    if (/<sitemapindex/i.test(xml)) queue.push(...locs); else locs.forEach(l => urls.add(l));
  }
  return [...urls];
}

async function googleUrls(host) {
  const out = new Set();
  for (let page = 1; page <= 10; page++) {
    const res = await fetch('https://google.serper.dev/search', { method: 'POST', headers: { 'X-API-KEY': key, 'content-type': 'application/json' },
      body: JSON.stringify({ q: `site:${host}`, gl: 'in', hl: 'en', num: 10, page }) });
    if (!res.ok) throw new Error(`Serper HTTP ${res.status}`);
    const organic = (await res.json()).organic || [];
    organic.forEach(o => out.add(o.link));
    if (organic.length < 10) break;
  }
  return [...out];
}

for (const s of SITES) {
  const histFile = `out/${s.id}/index.json`;
  const history = existsSync(histFile) ? JSON.parse(readFileSync(histFile, 'utf8')) : { checks: [] };
  if (!force && history.checks.some(c => c.date > weekAgo)) { console.log(`${s.host}: checked this week already`); continue; }
  const inMap = await sitemapUrls(s.host);
  if (!inMap.length) { console.log(`::warning::${s.host}: no sitemap URLs found, skipped`); continue; }
  if (dry) { console.log(`${s.host}: ${inMap.length} sitemap URLs (dry run, no Google check)`); continue; }
  const google = await googleUrls(s.host);
  const g = new Set(google.map(norm));
  const missing = inMap.filter(u => !g.has(norm(u)));
  const extra = google.filter(u => !inMap.some(m => norm(m) === norm(u)));
  const check = { date: today, sitemap: inMap.length, seen: inMap.length - missing.length, google: google.length, missing: missing.map(norm) };
  history.checks.push(check);
  const prev = history.checks.at(-2);
  mkdirSync(`out/${s.id}`, { recursive: true });
  writeFileSync(histFile, JSON.stringify(history, null, 2) + '\n');
  const trend = history.checks.slice(-8).map(c => `| ${c.date} | ${c.sitemap} | ${c.seen} | ${Math.round(100 * c.seen / c.sitemap)}% |`).join('\n');
  writeFileSync(`out/${s.id}/INDEX.md`, `# Pages in Google: ${s.label || s.host}

Checked ${today} with a Google \`site:${s.host}\` search (up to 100 results). A page "not seen" here may still be indexed
(site: shows a sample); the week-to-week trend is the signal. Search Console gives exact numbers.

**${check.seen} of ${check.sitemap} sitemap pages seen in Google${prev ? ` (last check ${prev.date}: ${prev.seen} of ${prev.sitemap})` : ''}.**

| Date | Sitemap pages | Seen in Google | Share |
|---|---|---|---|
${trend}

## Not seen in Google (${missing.length})
${missing.map(u => `- ${u}`).join('\n') || '- none'}

## In Google but not in the sitemap (${extra.length})
${extra.map(u => `- ${u}`).join('\n') || '- none'}
`);
  console.log(`${s.host}: ${check.seen}/${check.sitemap} sitemap pages seen in Google, ${extra.length} Google URLs outside the sitemap`);
}
