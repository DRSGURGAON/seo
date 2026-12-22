#!/usr/bin/env node
// One short weekly report for Pradeep (and for any session: read this, not the long reports).
// Reads out/<id>/rankings.json, gsc.json, keyword-plan.json, gbp-history.json. Writes out/WEEKLY.md.
// Runs in gsc.yml after the Search Console report (Monday). Run: node scripts/weekly.js
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { rankLine } from '../src/rank.js';

const read = p => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null);
const SITES = [['amex', 'AmEx'], ['amex81', 'AmEx Sector 81'], ['drs', 'DRS'], ['storagewale-gurgaon', 'StorageWale Gurgaon'], ['storagewale-pune', 'StorageWale Pune'], ['storagewale-bangalore', 'StorageWale Bangalore']];
const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const out = [`# Weekly report (${today})`, '', 'Short version. Details: out/<id>/RESULTS.md, GSC.md, KEYWORD-PLAN.md.', ''];

for (const [id, name] of SITES) {
  const lines = [];
  // Rankings: latest check date vs the one before. The change counts only keywords checked on both dates, so a keyword
  // added to the list this week never looks like a gain or a loss.
  const checks = read(`out/${id}/rankings.json`)?.checks || [];
  if (checks.length) lines.push(rankLine(checks));
  // Search Console: last week vs the week before.
  const weeks = read(`out/${id}/gsc.json`)?.weeks || [];
  if (weeks.length) {
    const w = weeks.at(-1), p = weeks.at(-2);
    const d = (a, b) => (b == null ? '' : ` (${a - b >= 0 ? '+' : ''}${Math.round((a - b) * 10) / 10})`);
    lines.push(`- Search Console 28 days to ${w.to}: ${w.clicks} clicks${d(w.clicks, p?.clicks)}, ${w.impressions} impressions${d(w.impressions, p?.impressions)}, avg position ${Math.round(w.position * 10) / 10}${w.inspected ? `, indexed ${w.indexed}/${w.inspected}` : ''}`);
  }
  // Keyword plan: top 3 actions.
  const plan = read(`out/${id}/keyword-plan.json`)?.topics || [];
  if (plan.length) lines.push(`- Next on the page queue: ${plan.slice(0, 3).map(t => `"${t.topic}" (${t.action}, pos ${t.position})`).join('; ')}`);
  // Reviews: now vs 7 days ago.
  const h = read(`out/${id}/gbp-history.json`) || [];
  if (h.length) {
    const now = h.at(-1), ago = [...h].reverse().find(x => x.date <= new Date(Date.parse(now.date) - 7 * 864e5).toISOString().slice(0, 10)) || h[0];
    lines.push(`- Google reviews: ${now.reviews} (${now.rating}★), ${now.reviews - ago.reviews >= 0 ? '+' : ''}${now.reviews - ago.reviews} since ${ago.date}`);
  }
  if (lines.length) out.push(`## ${name}`, ...lines, '');
}
writeFileSync('out/WEEKLY.md', out.join('\n'));
console.log(out.join('\n'));
