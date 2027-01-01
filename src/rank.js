// Rank tracking: where each business shows on Google for its keywords (organic results and Google Maps), so results can
// be shown to the client (and to the next client) as before/after numbers. Data comes from Serper (serper.dev, key
// SERPER_API_KEY). Pure functions here; scripts/rank.js does the calls and writes out/<id>/rankings.json + RESULTS.md.

// Google's own location names for the cities we work in (Serper `location`).
export const LOCATIONS = {
  gurgaon: 'Gurugram, Haryana, India', gurugram: 'Gurugram, Haryana, India',
  bangalore: 'Bengaluru, Karnataka, India', bengaluru: 'Bengaluru, Karnataka, India',
  pune: 'Pune, Maharashtra, India', delhi: 'New Delhi, Delhi, India', noida: 'Noida, Uttar Pradesh, India',
};
export const locationFor = (city = '') => LOCATIONS[String(city).trim().toLowerCase()] || (city ? `${city}, India` : 'India');

export const host = u => { try { return new URL(/^https?:/.test(u) ? u : `https://${u}`).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };
const norm = s => String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
const path = u => { try { return new URL(u).pathname.replace(/\/+$/, '') || '/'; } catch { return ''; } };
export const samePage = (a, b) => !!a && !!b && host(a) === host(b) && path(a) === path(b);

// Keywords kept in the repo (docs/keywords-track.tsv, same columns as the sheet's Keywords tab), so tracking does not wait for
// the sheet; a sheet row with the same business + keyword wins.
export function mergeKeywordRows(sheetRows = [], tsv = '') {
  const lines = String(tsv).split(/\r?\n/).filter(l => l.trim() && !l.startsWith('#'));
  if (!lines.length) return sheetRows;
  const head = lines[0].split('\t').map(h => h.trim());
  const file = lines.slice(1).map(l => Object.fromEntries(l.split('\t').map((v, i) => [head[i], (v || '').trim()])));
  const key = r => `${r.business_id}|${norm(r.keyword || '')}`;
  const seen = new Set(sheetRows.map(key));
  return [...sheetRows, ...file.filter(r => r.business_id && r.keyword && !seen.has(key(r)))];
}

// Keywords to track for one business: the Keywords tab rows, or (no tab yet) its primary/secondary keyword and blog_focus.
export function keywordsFor(biz, rows = []) {
  const own = rows.filter(r => r.business_id === biz.id && !/^(no|n|0|false)$/i.test(String(r.active || '').trim()));
  const list = own.length ? own.map(r => ({ keyword: r.keyword, target_url: r.target_url || '', check: r.check || '', location: r.location || '', volume: r.volume || '', full: /to 100/.test(r.note || '') ? 100 : 0 })) // note "to 100" = look 10 pages deep
    : [biz.primary_keyword, biz.secondary_keyword, ...(biz.blog_focus || [])].filter(Boolean).map(keyword => ({ keyword, target_url: '', check: '', location: '', volume: '' }));
  const seen = new Set();
  return list.filter(k => k.keyword && !seen.has(norm(k.keyword)) && seen.add(norm(k.keyword)));
}

// Which checks a keyword gets: "web" (organic), "maps" (Google Maps), or both. A business without its own Google profile
// (plan = website, or no GBP) only gets web.
export function checksFor(k, biz) {
  const c = String(k.check || '').toLowerCase();
  const hasProfile = !/^\s*(0|none|no posts|website|website only|blogs|blogs only)\s*$/i.test(String(biz.plan || '')) && !/storage/i.test(biz.category || '');
  if (/^(web|organic|site)$/.test(c)) return { web: true, maps: false };
  if (/^(maps?|gbp|local)$/.test(c)) return { web: false, maps: true };
  return { web: true, maps: c === 'both' || hasProfile };
}

// Organic pages of a search (Serper /search, 10 results a page) -> first position of the business's site and which URL.
// `pages` = [{ organic: [{ link }], places: [...] }, ...] in page order; positions run across pages.
export function findOrganic(pages, site) {
  const h = host(site);
  let pos = 0;
  for (const p of pages) for (const r of p.organic || []) {
    pos++;
    if (host(r.link) === h || host(r.link).endsWith(`.${h}`)) return { position: pos, url: r.link };
  }
  return { position: null, url: '', checked: pos };
}

// Local pack (the 3 map results inside the web results) and Google Maps list: position of the business, matched by
// website host or by name.
export function findPlace(places = [], biz) {
  // Two Google profiles can share one website (amex, amex81): when the profile's Maps id (cid) is known, match on it only.
  const cid = biz.cid || cidOf(biz.gbp_profile_url);
  if (cid) { const i = places.findIndex(p => String(p.cid || '') === cid); return i < 0 ? null : (places[i].position || i + 1); }
  const site = biz.website || '', name = norm(biz.name), deep = path(site) && path(site) !== '/';
  const i = places.findIndex(p => {
    if (p.website) return deep ? samePage(p.website, site) : host(p.website) === host(site);
    return !!name && (norm(p.title) === name || norm(p.title).startsWith(name)); // listing without a website: by name
  });
  return i < 0 ? null : (places[i].position || i + 1);
}
export const cidOf = u => (String(u || '').match(/[?&]cid=(\d+)/) || [])[1] || '';

// The business's own Maps listing, found once by name + address: its cid (to tell profiles apart) and its location
// (Maps ranking depends on where the searcher is, so Maps is checked from the office, like a customer nearby).
export function pickOwnPlace(places = [], biz) {
  const cid = cidOf(biz.gbp_profile_url), name = norm(biz.name);
  const p = cid ? places.find(x => String(x.cid || '') === cid) : places.find(x => norm(x.title) === name || norm(x.title).startsWith(name));
  return p && p.latitude != null ? { cid: String(p.cid || cid), title: p.title, lat: p.latitude, lng: p.longitude, address: p.address || '' } : null;
}

// How deep to look this time, to spend few Serper credits (1 credit = 1 page of 10 results). The first check of a keyword and
// the first check of each month go to `full` (the monthly full picture); other weeks only up to 10 past the last position
// (a keyword at 27 is checked to 40), and a keyword not found last time only on the first 2 pages (did it reach the top 20?).
export function depthFor(prev, today, full = 50) {
  if (!prev || prev.date.slice(0, 7) !== today.slice(0, 7)) return full;
  if (prev.web == null) return 20;
  return Math.min(full, Math.max(20, Math.ceil((prev.web + 10) / 10) * 10));
}

// The history file keeps every check; this turns it into the client report: first check vs latest, best, change.
export function summarize(history) {
  const by = new Map();
  for (const c of history.checks || []) {
    if (!by.has(c.keyword)) by.set(c.keyword, []);
    by.get(c.keyword).push(c);
  }
  const rows = [];
  for (const [keyword, list] of by) {
    list.sort((a, b) => a.date.localeCompare(b.date));
    const first = list[0], last = list[list.length - 1];
    const best = f => list.map(c => c[f]).filter(n => n != null).sort((a, b) => a - b)[0] ?? null;
    rows.push({
      keyword, volume: last.volume || '', target_url: last.target_url || '', since: first.date, date: last.date,
      web_start: first.web ?? null, web_now: last.web ?? null, depth_start: first.depth, depth_now: last.depth, web_best: best('web'), web_url: last.web_url || '',
      maps_start: first.maps ?? null, maps_now: last.maps ?? null, maps_checked: list.some(c => c.maps_checked != null), maps_best: best('maps'), pack_now: last.pack ?? null,
      wrong_page: !!(last.web_url && last.target_url && !samePage(last.web_url, last.target_url)),
      checks: list.length,
    });
  }
  return rows.sort((a, b) => (a.web_now ?? 999) - (b.web_now ?? 999) || (a.maps_now ?? 999) - (b.maps_now ?? 999));
}

// Movement between two positions (null = not found within the depth checked). Up = better.
export function move(start, now) {
  if (start == null && now == null) return '';
  if (start == null) return 'new';
  if (now == null) return 'lost';
  const d = start - now;
  return d > 0 ? `+${d}` : d < 0 ? `${d}` : '0';
}

const cell = (n, depth) => (n == null ? `${depth}+` : String(n));
export function resultsMarkdown(biz, history, depth = 50) {
  const rows = summarize(history);
  const top = (f, n) => rows.filter(r => r[f] != null && r[f] <= n).length;
  const lines = [
    `# ${biz.name}: Google rankings`, '',
    `Website: ${biz.website || '-'}  `, `Location searched: ${history.location || '-'}  `,
    `Tracking since ${rows.map(r => r.since).sort()[0] || '-'}, latest check ${rows.map(r => r.date).sort().pop() || '-'}, ${rows.length} keywords.`, '',
    `**Now:** ${top('web_now', 3)} keywords in the top 3, ${top('web_now', 10)} on page 1 of Google, ${top('web_now', 20)} in the top 20` +
      (rows.some(r => r.maps_now != null || r.maps_start != null) ? `; ${top('maps_now', 3)} in the Google Maps top 3.` : '.'), '',
    '| Keyword | Searches/mo | Google start | Google now | Change | Best | Maps start | Maps now | Change | Page ranking |',
    '|---|---|---|---|---|---|---|---|---|---|',
    ...rows.map(r => `| ${r.keyword} | ${r.volume || ''} | ${cell(r.web_start, r.depth_start || depth)} | ${cell(r.web_now, r.depth_now || depth)} | ${move(r.web_start, r.web_now)} | ${r.web_best ?? ''} | ` +
      `${r.maps_checked ? cell(r.maps_start, 20) : ''} | ${r.maps_checked ? cell(r.maps_now, 20) : ''} | ${r.maps_start != null || r.maps_now != null ? move(r.maps_start, r.maps_now) : ''} | ` +
      `${r.web_url ? r.web_url.replace(/^https?:\/\/(www\.)?/, '') : ''}${r.wrong_page ? ' (not the target page)' : ''} |`),
    '', `"50+" = not in the first 50 Google results (weekly checks look 10 past the last position, "20+" there = not in the top 20), Maps "20+" = not in the first 20 on Google Maps. Change: + = moved up.`,
  ];
  return lines.join('\n') + '\n';
}

// One line for the weekly report: the latest check, with the change since the check before it. Changes count only keywords
// checked on both dates; keywords checked for the first time are named as new instead.
export function rankLine(checks) {
  const dates = [...new Set(checks.map(c => c.date))].sort();
  const on = d => new Map(checks.filter(c => c.date === d).map(c => [c.keyword, c]));
  const now = on(dates.at(-1)), was = dates.length > 1 ? on(dates.at(-2)) : new Map();
  const both = [...now.keys()].filter(k => was.has(k));
  const COUNTS = {
    'top 3': c => c.web && c.web <= 3, 'top 10': c => c.web && c.web <= 10, 'top 50': c => c.web,
    'Maps top 3': c => (c.pack && c.pack <= 3) || (c.maps && c.maps <= 3),
  };
  const parts = Object.entries(COUNTS).map(([name, hit]) => {
    const n = [...now.values()].filter(hit).length;
    if (name === 'Maps top 3' && !n) return '';
    const diff = both.filter(k => hit(now.get(k))).length - both.filter(k => hit(was.get(k))).length;
    return `${name}: ${n}${both.length ? ` (${diff >= 0 ? '+' : ''}${diff})` : ''}`;
  }).filter(Boolean);
  const moved = both.map(k => [k, was.get(k).web, now.get(k).web]).filter(([, a, b]) => (a || 0) !== (b || 0)).map(([k, a, b]) => `"${k}" ${a || '50+'} -> ${b || '50+'}`);
  const fresh = now.size - both.length;
  const note = was.size ? `; change is for the ${both.length} keyword(s) also checked on ${dates.at(-2)}${fresh ? `, ${fresh} checked for the first time` : ''}` : '';
  return `- Google rankings (${dates.at(-1)}, ${now.size} keywords): ${parts.join(', ')}${note}${moved.length ? `. Moved: ${moved.slice(0, 5).join('; ')}` : ''}`;
}
