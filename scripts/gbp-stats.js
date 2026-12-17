// Daily Google rating + review count of each Google profile, for the websites' "4.8★ · 213 Google reviews" badges.
// One Serper Maps search per profile (3 a day). Writes out/<id>/gbp.json = { rating, reviews, checked, title, cid }.
// Guards: the listing must match (cid, or name + address); rating 1-5; the count may not drop by more than 10%
// from the last saved value (a wrong listing or a Google glitch keeps the old numbers). Websites read the file at build:
// DRS scripts/build.mjs (defencerelocationservices.in).
// Env: SERPER_API_KEY. Run: node scripts/gbp-stats.js [--dry]
import fs from 'node:fs';

const PROFILES = [
  { id: 'drs', q: 'Defence Relocation Services New Palam Vihar Gurgaon', name: 'defence relocation services', address: /palam vihar|sector 110/i },
  { id: 'amex', q: 'American Express Packers and Movers New Palam Vihar Gurgaon', cid: '1791045802380956071' },
  { id: 'amex81', q: 'American Express Packers and Movers Sector 81 Gurgaon', cid: '8183579467764390471' },
];
const key = process.env.SERPER_API_KEY, dry = process.argv.includes('--dry');
if (!key) { console.error('SERPER_API_KEY missing'); process.exit(2); }
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

let failed = 0;
for (const p of PROFILES) {
  const file = `out/${p.id}/gbp.json`;
  const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  try {
    const res = await fetch('https://google.serper.dev/maps', { method: 'POST', headers: { 'X-API-KEY': key, 'content-type': 'application/json' }, body: JSON.stringify({ q: p.q, gl: 'in', hl: 'en' }) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const places = (await res.json()).places || [];
    const cid = p.cid || old?.cid;
    const hit = cid ? places.find(x => String(x.cid || '') === cid)
      : places.find(x => norm(x.title).startsWith(p.name) && p.address.test(x.address || ''));
    if (!hit) throw new Error(`own listing not in the ${places.length} results`);
    const rating = Number(hit.rating), reviews = Number(hit.ratingCount);
    if (!(rating >= 1 && rating <= 5) || !(reviews > 0)) throw new Error(`odd numbers rating=${hit.rating} reviews=${hit.ratingCount}`);
    if (old?.reviews && reviews < old.reviews * 0.9) throw new Error(`count fell from ${old.reviews} to ${reviews}, keeping the old numbers`);
    const out = { rating: Math.round(rating * 10) / 10, reviews, checked: new Date().toISOString().slice(0, 10), title: hit.title, cid: String(hit.cid || cid || ''), placeId: hit.placeId || old?.placeId || '',
      reviewLink: (hit.placeId || old?.placeId) ? `https://search.google.com/local/writereview?placeid=${hit.placeId || old?.placeId}` : '' };
    console.log(`${p.id}: ${out.rating}★ · ${out.reviews} reviews (${out.title})`);
    if (!dry) { fs.mkdirSync(`out/${p.id}`, { recursive: true }); fs.writeFileSync(file, JSON.stringify(out, null, 2) + '\n'); }
    // History (one row per day) so the weekly report can show reviews gained in the last 30 days.
    if (!dry) {
      const hf = `out/${p.id}/gbp-history.json`;
      const hist = fs.existsSync(hf) ? JSON.parse(fs.readFileSync(hf, 'utf8')) : [];
      if (!hist.length && old?.checked && old.checked !== out.checked) hist.push({ date: old.checked, rating: old.rating, reviews: old.reviews });
      const row = { date: out.checked, rating: out.rating, reviews: out.reviews };
      const i = hist.findIndex(r => r.date === row.date);
      if (i >= 0) hist[i] = row; else hist.push(row);
      fs.writeFileSync(hf, JSON.stringify(hist, null, 1) + '\n');
      const ago = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
      const base = hist.filter(r => r.date <= ago).at(-1) || hist[0];
      console.log(`  ${p.id}: +${out.reviews - base.reviews} reviews since ${base.date}`);
    }
  } catch (e) { failed++; console.log(`::warning::${p.id}: ${e.message}`); }
}
if (failed === PROFILES.length) process.exit(1);
