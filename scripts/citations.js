#!/usr/bin/env node
// Monthly citation check: which directories already list each office, and which phone numbers they show.
// One Serper search per brand per platform (site:<platform> "<brand>"), plus one search per office phone number
// across the whole web. Results are matched to an office by its phone, sector or city in the title/snippet/URL.
// About 55 credits a run. Writes out/citations/citations.json (latest) and out/citations/CITATIONS.md.
// Kits with the exact name/address/phone to copy: docs/citations/KITS.md. Tracker: docs/citations/tracker.csv.
// Env: SERPER_API_KEY. Run: node scripts/citations.js [--dry]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const dry = process.argv.includes('--dry');
const key = (process.env.SERPER_API_KEY || '').trim();
const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);

// Platforms in priority order (1 = do first). Bing Places and Apple Business Connect are not searchable: tracked by hand.
export const PLATFORMS = [
  ['Justdial', 'justdial.com', 1], ['Sulekha', 'sulekha.com', 1], ['IndiaMART', 'indiamart.com', 1],
  ['magicpin', 'magicpin.in', 1], ['Facebook', 'facebook.com', 1], ['Instagram', 'instagram.com', 1],
  ['YouTube', 'youtube.com', 1], ['LinkedIn', 'linkedin.com', 1], ['NoBroker', 'nobroker.in', 2],
  ['Mappls', 'mappls.com', 2], ['TradeIndia', 'tradeindia.com', 2], ['Trustpilot', 'trustpilot.com', 3],
  ['Hotfrog', 'hotfrog.in', 3], ['Cylex', 'cylex-india.com', 3], ['Grotal', 'grotal.com', 3], ['Clickindia', 'clickindia.com', 3],
];

// Offices. `match` = words that tie a result to this office when the phone is not shown.
export const OFFICES = [
  { id: 'amex', brand: 'American Express Packers', alias: ['packersmoversingurgaon'], phone: '9008590048', match: ['sector 110', 'palam vihar', 'choma'] },
  { id: 'amex81', brand: 'American Express Packers', phone: '9008590012', match: ['sector 81', 'sector-81', 'shop no 22'] },
  { id: 'drs', brand: 'Defence Relocation Services', alias: ['drsgurgaon'], phone: '8550800801', match: ['gurgaon', 'gurugram'] },
  { id: 'storagewale-gurgaon', brand: 'StorageWale', phone: '9467402292', match: ['gurgaon', 'gurugram'] },
  { id: 'storagewale-pune', brand: 'StorageWale', phone: '7009920160', match: ['pune', 'lohegaon'] },
  { id: 'storagewale-bangalore', brand: 'StorageWale', phone: '7676767570', match: ['bangalore', 'bengaluru', 'yeshwanthpur'] },
];

const digits = s => String(s || '').replace(/\D/g, '');
// Indian mobile numbers in a text (10 digits starting 6-9, with or without +91/0 and spaces or dashes).
export function phonesIn(text) {
  const out = new Set();
  for (const m of String(text || '').matchAll(/(?:\+?91[\s-]?|0)?([6-9](?:[\s-]?\d){9})(?!\d)/g)) out.add(digits(m[1]));
  return [...out];
}

// Which offices of the brand a result belongs to: phone first, then the office's place words.
// The result must name the brand (title, URL or snippet, spaces/dashes ignored), else it is some other business.
const flat = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
export const namesBrand = (result, names) => names.some(n => flat(`${result.title} ${result.link} ${result.snippet}`).includes(flat(n)));
export function officesFor(result, offices) {
  if (!namesBrand(result, [offices[0].brand, ...offices.flatMap(o => o.alias || [])])) return [];
  const text = `${result.title} ${result.snippet} ${result.link}`.toLowerCase();
  const nums = phonesIn(text);
  const byPhone = offices.filter(o => nums.includes(o.phone));
  if (byPhone.length) return byPhone;
  const byPlace = offices.filter(o => o.match.some(w => text.includes(w)));
  return byPlace.length ? byPlace : offices.length === 1 ? offices : [{ id: `${offices[0].id}?` }];
}

async function search(q) {
  if (dry) return [];
  const res = await fetch('https://google.serper.dev/search', { method: 'POST', headers: { 'X-API-KEY': key, 'content-type': 'application/json' },
    body: JSON.stringify({ q, gl: 'in', hl: 'en', num: 10 }) });
  if (!res.ok) throw new Error(`Serper HTTP ${res.status}`);
  return ((await res.json()).organic || []).map(o => ({ link: o.link, title: o.title || '', snippet: o.snippet || '' }));
}

async function main() {
  if (!key && !dry) { console.error('SERPER_API_KEY missing'); process.exit(2); }
  const ours = new Set(OFFICES.map(o => o.phone));
  const report = Object.fromEntries(OFFICES.map(o => [o.id, { phone: o.phone, platforms: {}, otherPhones: {}, phoneHits: [], unclear: [] }]));
  const brands = [...new Set(OFFICES.map(o => o.brand))];
  for (const brand of brands) {
    const offices = OFFICES.filter(o => o.brand === brand);
    for (const [name, host] of PLATFORMS) {
      const results = (await search(`site:${host} "${brand}"`)).filter(r => r.link.includes(host));
      for (const r of results) {
        for (const o of officesFor(r, offices)) {
          if (o.id.endsWith('?')) { report[o.id.slice(0, -1)].unclear.push(`${name}: ${r.link}`); continue; }
          const p = (report[o.id].platforms[name] ||= []);
          if (p.length < 3) p.push({ url: r.link, showsPhone: phonesIn(`${r.title} ${r.snippet}`).includes(o.phone) });
          for (const n of phonesIn(`${r.title} ${r.snippet}`)) if (!ours.has(n)) (report[o.id].otherPhones[n] ||= []).push(r.link);
        }
      }
    }
  }
  // Pages anywhere that show the office number (finds listings on sites not in the list).
  for (const o of OFFICES) {
    const p = o.phone;
    const results = await search(`"${p}" OR "${p.slice(0, 5)} ${p.slice(5)}"`);
    report[o.id].phoneHits = results.map(r => r.link).filter(l => !/americanpackersncr|defencerelocation|storagewale|google\.com\/goto/.test(l)).slice(0, 10);
  }
  mkdirSync('out/citations', { recursive: true });
  writeFileSync('out/citations/citations.json', JSON.stringify({ date: today, report }, null, 2) + '\n');
  const md = [`# Citations check ${today}`, '', 'Found = Google shows a page on that site for the office. "no phone" = the snippet does not show the office number (open it and check NAP). Missing priority-1 platforms are the to-do list; kits: docs/citations/KITS.md.', ''];
  for (const o of OFFICES) {
    const r = report[o.id];
    md.push(`## ${o.id} (${o.phone})`, '', '| Platform | Priority | Status | Page |', '|---|---|---|---|');
    for (const [name, , pr] of PLATFORMS) {
      const hits = r.platforms[name] || [];
      md.push(`| ${name} | ${pr} | ${hits.length ? (hits.some(h => h.showsPhone) ? 'found' : 'found, no phone') : 'missing'} | ${hits[0]?.url || ''} |`);
    }
    const others = Object.entries(r.otherPhones);
    if (others.length) md.push('', 'Other numbers shown on these listings (fix to the office number if they are old or tracking numbers):', ...others.map(([n, ls]) => `- ${n}: ${[...new Set(ls)].slice(0, 2).join(' ')}`));
    if (r.unclear.length) md.push('', `Listings of the brand where the office is not clear (open and check which office; ${o.brand} has more than one):`, ...r.unclear.slice(0, 15).map(l => `- ${l}`));
    if (r.phoneHits.length) md.push('', 'Other pages that show this number:', ...r.phoneHits.map(l => `- ${l}`));
    md.push('');
  }
  writeFileSync('out/citations/CITATIONS.md', md.join('\n'));
  for (const o of OFFICES) console.log(`${o.id}: ${Object.keys(report[o.id].platforms).length}/${PLATFORMS.length} platforms found`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.error(e.message); process.exit(1); });
