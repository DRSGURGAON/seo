#!/usr/bin/env node
// Competitor study: who ranks on Google (organic + Maps) for our keywords in each city, and how their pages are built.
// Usage: node scripts/competitors.js [--max 60]      Keywords: docs/competitors/keywords.json ({ "<city>": ["kw", ...] }).
// Writes docs/competitors/REPORT.md (readable) and docs/competitors/data.json (everything). Env: SERPER_API_KEY.
// Runs in GitHub Actions (open network); public pages only, one polite request per URL.
import fs from 'node:fs';
import { host, locationFor } from '../src/rank.js';
import { auditPage } from '../src/audit.js';

try { process.loadEnvFile('.env'); } catch {}
const args = process.argv.slice(2);
let credits = Number(args.includes('--max') ? args[args.indexOf('--max') + 1] : process.env.COMPETITOR_MAX_CREDITS || 60);
const key = (process.env.SERPER_API_KEY || '').trim();
// URLS (space separated) = measure only these pages and their sites, no Google searches (daily research uses this).
const URLS = (process.env.URLS || '').split(/\s+/).filter(u => /^https?:\/\//.test(u));
if (!key && !URLS.length) { console.error('SERPER_API_KEY missing'); process.exit(2); }
const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const KW = JSON.parse(fs.readFileSync('docs/competitors/keywords.json', 'utf8'));
const OURS = ['americanpackersncr.in', 'defencerelocationservices.in', 'storagewale.com'];
const SKIP = /justdial|sulekha|indiamart|quora|facebook|youtube|instagram|linkedin|wikipedia|reddit|magicpin|nobroker|porter\.in|housing\.com|99acres|google\./;

async function serper(endpoint, body) {
  if (credits-- <= 0) throw Object.assign(new Error('credit budget used'), { budget: true });
  const r = await fetch(`https://google.serper.dev/${endpoint}`, { method: 'POST', headers: { 'X-API-KEY': key, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`Serper ${endpoint} ${r.status}`);
  return r.json();
}
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
async function get(url, ms = 20000) {
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'en-IN,en' }, redirect: 'follow', signal: AbortSignal.timeout(ms) });
    return { status: r.status, final: r.url, html: r.ok ? await r.text() : '' };
  } catch (e) { return { status: 0, error: e.message, html: '' }; }
}
const strip = h => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

// Extra facts about a page beyond the keyword audit.
function pageFacts(html, url) {
  const h = host(url), text = strip(html);
  const links = [...html.matchAll(/<a\s[^>]*href=["']([^"'#]+)/gi)].map(m => m[1]);
  const internal = links.filter(l => l.startsWith('/') || host(l) === h);
  const ld = [...html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]).join(' ');
  const rating = (ld.match(/"ratingValue"\s*:\s*"?([\d.]+)/) || [])[1], ratingCount = (ld.match(/"(?:reviewCount|ratingCount)"\s*:\s*"?(\d+)/) || [])[1];
  return {
    internal_links: new Set(internal).size,
    external_links: links.length - internal.length,
    tables: (html.match(/<table/gi) || []).length,
    price_mentions: (text.match(/(₹|rs\.?|inr)\s?\d[\d,]*/gi) || []).length,
    has_faq_text: /frequently asked|faq/i.test(text),
    testimonials: /testimonial|what our (customers|clients) say|review/i.test(text),
    phones_in_text: (text.match(/(\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}/g) || []).length,
    whatsapp: /wa\.me|api\.whatsapp|whatsapp/i.test(html),
    trust: ['IBA', 'ISO', 'GST', 'insurance', 'MSME', 'CCTV'].filter(t => new RegExp(`\\b${t}\\b`, 'i').test(text)),
    year_claim: (text.match(/(since|established|estd\.?|founded)\s*(in\s*)?(19|20)\d{2}/i) || [])[0] || '',
    schema_rating: rating ? `${rating} (${ratingCount || '?'})` : '',
    images: (html.match(/<img/gi) || []).length,
    iframe_map: /google\.com\/maps\/embed|maps\.google/i.test(html),
    generator: (html.match(/<meta[^>]+name=["']generator["'][^>]*content=["']([^"']+)/i) || [])[1] || '',
  };
}

// Sitemap: count URLs and split them into kinds (location, route, blog, service).
async function sitemapOf(h) {
  const robots = await get(`https://${h}/robots.txt`, 10000);
  const maps = [...(robots.html || '').matchAll(/^sitemap:\s*(\S+)/gim)].map(m => m[1]);
  if (!maps.length) maps.push(`https://${h}/sitemap.xml`, `https://${h}/sitemap_index.xml`);
  const urls = new Set(); const seen = new Set();
  const queue = [...maps];
  while (queue.length && seen.size < 25) {
    const u = queue.shift(); if (seen.has(u)) continue; seen.add(u);
    const r = await get(u, 15000); if (!r.html) continue;
    const locs = [...r.html.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map(m => m[1].replace(/&amp;/g, '&'));
    if (/<sitemapindex/i.test(r.html)) queue.push(...locs); else locs.forEach(l => urls.add(l));
    if (urls.size > 20000) break;
  }
  const list = [...urls], p = u => { try { return decodeURIComponent(new URL(u).pathname.toLowerCase()); } catch { return u; } };
  const kinds = {
    route: list.filter(u => /-to-[a-z]/.test(p(u))).length,
    blog: list.filter(u => /\/(blog|blogs|news|articles?|content|post)s?\//.test(p(u))).length,
    location: list.filter(u => !/-to-[a-z]/.test(p(u)) && /(sector|-in-|gurgaon|gurugram|delhi|noida|bangalore|bengaluru|pune|location|area)/.test(p(u))).length,
  };
  return { total: list.length, ...kinds, sample: list.filter((_, i) => i % Math.max(1, Math.floor(list.length / 12)) === 0).slice(0, 12).map(p) };
}

const data = { date: today, keywords: [], pages: {}, sites: {}, maps: {} };
// QUERIES ("|" separated) = just print Google India top 10 for each query (e.g. site: checks), then stop.
if (process.env.QUERIES) {
  const L = [`# Google queries (${today})`, ''];
  for (const raw of process.env.QUERIES.split('|').map(s => s.trim()).filter(Boolean)) {
    // "deep15: keyword" = first 15 result pages + Google Maps, to see where (or if) our sites show.
    const deep = raw.match(/^deep(\d+):\s*(.+)$/), q = deep ? deep[2] : raw;
    let s = {}, org = [], first = null;
    for (let page = 1; page <= (deep ? Number(deep[1]) : q.startsWith('site:') ? 5 : 1); page++) { // site: = count indexed pages, up to 50
      s = await serper('search', { q, gl: 'in', hl: 'en', location: locationFor(process.env.QUERY_CITY || 'Gurgaon'), page });
      first ||= s;
      const base = org.length;
      org.push(...(s.organic || []).map((o, i) => ({ ...o, title: deep ? `page ${page} | ${o.title}` : o.title, position: base + i + 1 })));
      if (deep ? !(s.organic || []).length : (s.organic || []).length < 10) break;
    }
    if (deep) {
      const m = await serper('maps', { q, gl: 'in', hl: 'en', ll: '@28.4595,77.0266,12z' });
      L.push(`## Maps: ${q}`, '', ...(m.places || []).map((x, i) => `${i + 1}. ${x.title} | ${x.rating || ''} (${x.ratingCount || 0}) | ${x.address || ''} | ${x.website || ''}`), '');
      L.push(`Map box on page 1: ${(first.places || []).map(x => x.title).join('; ') || 'none returned'}`, '');
    }
    L.push(`## ${q}`, '', `Results returned: ${org.length}${s.searchInformation?.totalResults ? `, Google estimate ${s.searchInformation.totalResults}` : ''}`, '', ...org.map(o => `${o.position}. ${o.link} | ${o.title}`), '');
    if (s.knowledgeGraph) L.push(`Knowledge panel: ${s.knowledgeGraph.title} (${s.knowledgeGraph.type || ''}) ${s.knowledgeGraph.rating ? `${s.knowledgeGraph.rating}/${s.knowledgeGraph.ratingCount}` : ''}`, '');
  }
  fs.mkdirSync('docs/competitors', { recursive: true });
  fs.writeFileSync(`docs/competitors/queries-${today}.md`, L.join('\n') + '\n');
  console.log(L.join('\n'));
  process.exit(0);
}
let stop = false;
for (const [city, kws] of URLS.length ? [] : Object.entries(KW)) {
  for (const kw of kws) {
    if (stop) break;
    const loc = locationFor(city);
    const row = { city, keyword: kw };
    try {
      const s = await serper('search', { q: kw, gl: 'in', hl: 'en', location: loc });
      row.organic = (s.organic || []).slice(0, 10).map(o => ({ pos: o.position, url: o.link, title: o.title, rating: o.rating, ratingCount: o.ratingCount }));
      row.pack = (s.places || []).slice(0, 3).map(p => ({ title: p.title, rating: p.rating, reviews: p.ratingCount, category: p.category }));
      row.paa = (s.peopleAlsoAsk || []).map(q => q.question);
      row.related = (s.relatedSearches || []).map(q => q.query);
      const m = await serper('maps', { q: kw, gl: 'in', hl: 'en', location: loc });
      row.maps = (m.places || []).slice(0, 10).map(p => ({ pos: p.position, title: p.title, rating: p.rating, reviews: p.ratingCount, category: p.type || p.category, types: p.types, website: p.website ? host(p.website) : '', address: p.address }));
    } catch (e) { console.log(`${kw}: ${e.message}`); if (e.budget) stop = true; }
    data.keywords.push(row);
    console.log(`${city} | ${kw} | top: ${(row.organic || []).slice(0, 5).map(o => host(o.url)).join(', ')}`);
  }
}

// Pages to study: top 5 organic of each keyword (not directories), plus our own ranking pages.
const toFetch = new Map();
for (const k of data.keywords) for (const o of (k.organic || []).slice(0, 5)) if (!SKIP.test(host(o.url))) toFetch.set(o.url, k.keyword);
for (const k of data.keywords) for (const o of (k.organic || [])) if (OURS.includes(host(o.url))) toFetch.set(o.url, k.keyword);
for (const u of URLS) toFetch.set(u, process.env.URL_KEYWORD || '');
for (const [url, kw] of toFetch) {
  const r = await get(url);
  if (!r.html) { data.pages[url] = { keyword: kw, status: r.status || r.error }; continue; }
  const a = auditPage(r.html, kw, r.final || url);
  data.pages[url] = { keyword: kw, status: r.status, score: a.score, title: a.title, words: a.words, failed: a.checks.filter(c => !c.ok).map(c => c.name), checks: Object.fromEntries(a.checks.map(c => [c.name, c.info])), ...pageFacts(r.html, url) };
  console.log(`page ${host(url)} ${a.score} ${a.words}w`);
}
const hosts = [...new Set([...toFetch.keys()].map(host)), ...(URLS.length ? [] : OURS)];
for (const h of new Set(hosts)) { data.sites[h] = await sitemapOf(h); console.log(`sitemap ${h}: ${data.sites[h].total}`); }

// Report.
const L = [`# Competitor study (${today})`, '', 'Google India organic top 10 and Google Maps top 10 per keyword (Serper, searched from the city), then each top-5 page fetched and measured. Directories (Justdial, Sulekha, IndiaMART...) are listed but not measured.', ''];
for (const k of data.keywords) {
  L.push(`## ${k.keyword} (${k.city})`, '', '| # | Organic | Title |', '|---|---|---|');
  for (const o of k.organic || []) L.push(`| ${o.pos} | ${o.url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 70)} | ${(o.title || '').replace(/\|/g, '/')} |`);
  if (k.maps?.length) { L.push('', '| # | Maps | Rating | Reviews | Category | Website |', '|---|---|---|---|---|---|'); for (const p of k.maps) L.push(`| ${p.pos} | ${p.title.replace(/\|/g, '/')} | ${p.rating ?? ''} | ${p.reviews ?? ''} | ${p.category || ''} | ${p.website} |`); }
  if (k.paa?.length) L.push('', `People also ask: ${k.paa.join(' / ')}`);
  if (k.related?.length) L.push('', `Related: ${k.related.join(' / ')}`);
  L.push('');
}
L.push('## Pages measured', '', '| Page | Keyword | Score | Words | Int. links | Tables | Prices | FAQ | Schema | Rating schema | Trust |', '|---|---|---|---|---|---|---|---|---|---|---|');
for (const [u, p] of Object.entries(data.pages)) L.push(p.title === undefined ? `| ${u} | ${p.keyword} | fetch ${p.status} | | | | | | | | |` :
  `| ${u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60)} | ${p.keyword} | ${p.score} | ${p.words} | ${p.internal_links} | ${p.tables} | ${p.price_mentions} | ${p.has_faq_text ? 'yes' : ''} | ${(p.checks['Business schema (LocalBusiness / MovingCompany / Organization)'] || '').slice(0, 60)} | ${p.schema_rating} | ${p.trust.join(' ')} |`);
L.push('', '## Sites (sitemap)', '', '| Site | URLs | Location-like | Route (x-to-y) | Blog |', '|---|---|---|---|---|');
for (const [h, s] of Object.entries(data.sites)) L.push(`| ${h} | ${s.total} | ${s.location} | ${s.route} | ${s.blog} |`);
fs.mkdirSync('docs/competitors', { recursive: true });
const base = URLS.length ? `docs/competitors/pages-${today}` : 'docs/competitors';
if (URLS.length) { fs.writeFileSync(`${base}.json`, JSON.stringify(data, null, 1)); fs.writeFileSync(`${base}.md`, L.join('\n') + '\n'); }
else { fs.writeFileSync('docs/competitors/data.json', JSON.stringify(data, null, 1)); fs.writeFileSync('docs/competitors/REPORT.md', L.join('\n') + '\n'); }
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, L.join('\n') + '\n');
console.log(`Done: ${data.keywords.length} keywords, ${Object.keys(data.pages).length} pages, ${Object.keys(data.sites).length} sites.`);
