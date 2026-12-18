// Keyword plan from Google Search Console: what people ALREADY see the site for on Google, grouped into topics, with
// one action per topic. Rows come from Search Console (dimensions query + page, last 28 days).
//   quick-win  position <= 20: the page is close to page 1. Put the exact query in its title/H2/FAQ and link to it.
//   deepen     position > 20, a page made for this topic ranks: add a section + FAQ that answer the query.
//   new-page   position > 20, only an unrelated page ranks (home, contact, another blog): the topic needs its own
//              page (commercial: service/area/route) or blog (informational: how/what/cost/checklist/meaning).
// Score = impressions x how much one improvement can still gain (close to page 1 gains most).
import { topicKey, sameTopic } from './blogs.js';

const SPELL = [[/\bbil(?:t|ty|ti|lty)\b|\bbuilty\b/g, 'bilty'], [/\bgood\b/g, 'goods'], [/\bgurugram\b/g, 'gurgaon'], [/\bpacker\b/g, 'packers']];
const fix = q => SPELL.reduce((s, [re, to]) => s.replace(re, to), String(q).toLowerCase());
// Same search intent? Stricter than blogs' sameTopic: a short query ("packers and movers") must not swallow a longer,
// more specific one ("corporate relocation in faridabad").
export function sameIntent(a, b, city) {
  const A = topicKey(fix(a), city), B = topicKey(fix(b), city);
  if (!A.size || !B.size) return false;
  const inter = [...A].filter(x => B.has(x)).length, union = new Set([...A, ...B]).size;
  return inter / union >= 0.6 || (inter === Math.min(A.size, B.size) && Math.min(A.size, B.size) >= 2 && union - inter <= 1);
}

const BUSINESS = /pack|move|mover|moving|shift|relocat|transport|carrier|storage|store|warehouse|bilty|bilti|builty|lorry|insurance|bhk|household|house|home|office|cargo|car|bike|defen[cs]e|army|transfer|posting|luggage|furniture|goods|parcel|truck|tempo/;
const INFO = /^(how|what|why|when|which|can|should|is|are|do|does)\b|\b(meaning|full form|checklist|tips|guide|vs|versus|difference|documents?|process|steps|rules|mistakes?|calculator|cost of|charges for)\b/;
const r1 = n => Math.round(n * 10) / 10;
export const pathOf = u => { try { return decodeURIComponent(new URL(u).pathname); } catch { return String(u || ''); } };

// How much a better page can still gain at this position (page 1 already = little; 4-20 = most; far = some).
export function potential(p) { return p <= 3 ? 0.3 : p <= 10 ? 3 : p <= 20 ? 2.5 : p <= 50 ? 1.5 : 1; }

// Does this page look made for the topic? (its URL words cover half or more of the topic's words)
export function pageFits(path, words) {
  const pw = topicKey(path.replace(/[\/-]/g, ' '));
  if (!words.size || !pw.size) return false;
  return [...words].filter(w => pw.has(w)).length / words.size >= 0.5;
}

// rows: [{ q, page, c, i, p }]. Returns topics, best first.
export function keywordPlan(rows, { city = 'Gurgaon', minImpressions = 3, blogs = [] } = {}) {
  const byQ = new Map();
  for (const r of rows) {
    if (!r.q || !BUSINESS.test(r.q)) continue; // not this business's search (e.g. "courier to mumbai" is filtered out only if no business word)
    const x = byQ.get(r.q) || { q: r.q, i: 0, c: 0, pw: 0, pages: new Map() };
    x.i += r.i; x.c += r.c; x.pw += r.p * r.i;
    const pg = pathOf(r.page);
    x.pages.set(pg, (x.pages.get(pg) || 0) + r.i);
    byQ.set(r.q, x);
  }
  const queries = [...byQ.values()].map(x => ({ ...x, p: x.i ? x.pw / x.i : 100 })).sort((a, b) => b.i - a.i);
  const topics = [];
  for (const q of queries) {
    const t = topics.find(t => sameIntent(t.head, q.q, city));
    if (t) t.queries.push(q); else topics.push({ head: q.q, queries: [q] });
  }
  return topics.map(t => {
    const i = t.queries.reduce((s, q) => s + q.i, 0), c = t.queries.reduce((s, q) => s + q.c, 0);
    const p = t.queries.reduce((s, q) => s + q.p * q.i, 0) / (i || 1);
    const pages = new Map();
    t.queries.forEach(q => q.pages.forEach((n, pg) => pages.set(pg, (pages.get(pg) || 0) + n)));
    const page = [...pages.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '';
    const words = topicKey(t.head, city);
    const fits = pageFits(page, words);
    const kind = INFO.test(t.head) ? 'blog' : 'page';
    const action = p <= 20 ? 'quick-win' : fits ? 'deepen' : 'new-page';
    const hasBlog = blogs.some(b => sameTopic(b.keyword || b.title || '', t.head, city));
    return { topic: t.head, variants: t.queries.slice(1).map(q => q.q), impressions: i, clicks: c, position: r1(p), page, fits, kind, action, hasBlog,
      score: r1(i * potential(p)) };
  }).filter(t => t.impressions >= minImpressions && t.position > 3).sort((a, b) => b.score - a.score);
}

const ACTION_TEXT = {
  'quick-win': t => `Close to page 1. On ${t.page}: use "${t.topic}" in the title or an H2, answer it in the first lines of that section, add it as an FAQ, and link to the page from 2-3 related pages.`,
  deepen: t => `${t.page} is the right page but too weak. Add a section (H2 = the query) with real facts, 2 FAQs, a table if prices/times fit; link to it from related pages.`,
  'new-page': t => t.kind === 'blog'
    ? `No page answers this. Write a blog with "${t.topic}" as its keyword${t.hasBlog ? ' (a blog on this exists: deepen that blog instead)' : ''}.`
    : `No page made for this (now ${t.page || 'nothing'} shows). Make a dedicated page for "${t.topic}" with real local facts, or deepen the closest service page.`,
};

export function planMarkdown({ label, from, to, topics, max = 30 }) {
  const out = [`# Keyword plan from Search Console: ${label}`, '',
    `Searches Google already shows this site for (${from} to ${to}), grouped by topic, best opportunity first.`,
    'Score = impressions x what one improvement can still gain (position 4-20 gains most). Rebuilt every Monday after the Search Console report.', '',
    'How to use: daily page sessions take the top `quick-win` and `deepen` rows for their site before their normal queue; the blog writer prefers `new-page` blog rows as keywords; the top commercial topics are added to rank tracking.', '',
    '| # | Topic (main search) | Impr. | Pos. | Page now | Action | Also searched as |', '|---|---|---|---|---|---|---|'];
  topics.slice(0, max).forEach((t, n) => out.push(`| ${n + 1} | ${t.topic} | ${t.impressions} | ${t.position} | ${t.page || '-'} | **${t.action}** (${t.kind}) | ${t.variants.slice(0, 4).join('; ')} |`));
  out.push('', '## What to do, top 10', '');
  topics.slice(0, 10).forEach((t, n) => out.push(`${n + 1}. **${t.topic}** (${t.impressions} impressions, position ${t.position}): ${ACTION_TEXT[t.action](t)}`));
  return out.join('\n') + '\n';
}

// Blog keyword ideas: informational topics that no page or blog answers yet.
export const blogIdeas = (topics, max = 8) => topics.filter(t => t.kind === 'blog' && t.action !== 'quick-win' && !t.hasBlog && !t.fits).slice(0, max).map(t => t.topic);
// Commercial topics worth tracking weekly in rank.js.
export const trackRows = (id, host, topics, max = 3) => topics.filter(t => t.kind === 'page').slice(0, max)
  .map(t => ({ business_id: id, keyword: t.topic, target_url: t.fits ? `https://${host}${t.page}` : '', check: 'web', location: '', volume: '', active: 'yes', note: 'from Search Console plan' }));
