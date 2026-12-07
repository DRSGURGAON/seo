// Daily content queue: what still needs writing, nearest date first, so a small daily Gemini budget keeps every
// business a few weeks ahead instead of generating a whole month in one go (and hitting the free daily limit).
//
// Per business:
//  - GBP posts for the next `postDays` days, as many per month as the plan allows (src/plans.js; empty = every day).
//    Offer posts are extra and never count.
//  - Website blogs for the next `blogDays` days, blogs_per_month per month (default 8), only for businesses that
//    have a <id>_blogs tab (out/<id>/blogs.json exists).
// A month that already has some posts/blogs only gets the missing number, on the free days, spread over the month.
import { postsPerMonth } from './plans.js';
import { blogsPerMonth, spreadDates } from './blogs.js';

const pad = n => String(n).padStart(2, '0');
export const addDays = (iso, n) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const todayIST = (now = new Date()) => new Date(now.getTime() + 330 * 60000).toISOString().slice(0, 10);
const daysIn = month => { const [y, m] = month.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
const monthDays = month => Array.from({ length: daysIn(month) }, (_, i) => `${month}-${pad(i + 1)}`);

// `need` dates out of `free`, spread evenly (same rule as spreadDates), deterministic.
function spread(free, need) {
  if (need <= 0 || !free.length) return [];
  if (need >= free.length) return free;
  const step = free.length / need;
  return Array.from({ length: need }, (_, i) => free[Math.min(free.length - 1, Math.floor(step / 2 + i * step))]);
}

// Missing dates in [from, to] for one business. taken = dates that already have one; target(month) = wanted per month.
export function missingDates({ taken, from, to, target, preferred = () => null }) {
  const out = [];
  for (let month = from.slice(0, 7); month <= to.slice(0, 7); month = addDays(`${month}-28`, 7).slice(0, 7)) {
    const want = target(month);
    const all = monthDays(month);
    const have = all.filter(d => taken.has(d)).length;
    const need = want - have;
    if (need <= 0) continue;
    const free = all.filter(d => d >= from && !taken.has(d));
    // Prefer the evenly spread days of the month (blogs), fall back to any free day.
    const pref = (preferred(month) || []).filter(d => free.includes(d));
    const picked = pref.length >= need ? spread(pref, need) : [...pref, ...spread(free.filter(d => !pref.includes(d)), need - pref.length)].sort();
    out.push(...picked.filter(d => d <= to));
  }
  return out;
}

// Last day of the month after `today`'s month: the whole next month is written during the current one.
export const endOfNextMonth = today => { const [y, m] = today.split('-').map(Number); return new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10); };

// businesses: [{ biz, posts, blogs|null }] (posts/blogs as in out/<id>/*.json). Returns tasks, nearest date first:
// { kind: 'posts', id, dates: [..up to 10] } | { kind: 'blog', id, dates: [one] }
// until: plan up to this date (default: end of next month). perBiz: at most this many tasks per business and kind
// per day (default 1 blog + 1 batch of 10 posts), so each business gets a calm, steady share of the daily quota.
export function planQueue(businesses, { today = todayIST(), until, postDays, blogDays, postBatch = 10, perBiz = { blog: 1, posts: 1 } } = {}) {
  const from = addDays(today, 1), tasks = [];
  const end = until || endOfNextMonth(today);
  postDays ??= Math.round((Date.parse(end) - Date.parse(today)) / 86400000);
  blogDays ??= postDays;
  for (const { biz, posts = [], blogs = null } of businesses) {
    const taken = new Set(posts.filter(p => p.type !== 'offer').map(p => String(p.date).slice(0, 10)));
    const perMonth = postsPerMonth(biz);
    const postDates = missingDates({ taken, from, to: addDays(today, postDays), target: m => perMonth ?? daysIn(m) });
    for (let i = 0; i < postDates.length; i += postBatch) tasks.push({ kind: 'posts', id: biz.id, dates: postDates.slice(i, i + postBatch) });
    if (blogs) {
      const btaken = new Set(blogs.map(b => String(b.date).slice(0, 10)));
      const n = blogsPerMonth(biz);
      for (const d of missingDates({ taken: btaken, from, to: addDays(today, blogDays), target: () => n, preferred: m => spreadDates(m, n) }))
        tasks.push({ kind: 'blog', id: biz.id, dates: [d] });
    }
  }
  // Nearest date first; at the same date posts first (10 posts per request), then by business so all advance together.
  tasks.sort((a, b) => a.dates[0].localeCompare(b.dates[0]) || (a.kind === b.kind ? 0 : a.kind === 'posts' ? -1 : 1) || a.id.localeCompare(b.id));
  if (!perBiz) return tasks;
  const count = {};
  return tasks.filter(t => { const k = `${t.id}|${t.kind}`; count[k] = (count[k] || 0) + 1; return count[k] <= (perBiz[t.kind] ?? Infinity); });
}

// Everything still missing up to `until` (same plan, no per-day cap): for the "how much is left" line.
export const remaining = (businesses, opts) => planQueue(businesses, { ...opts, perBiz: null });

// Gemini call counter: stops the run at the daily budget, and for good once the free daily quota is used up.
export function budgeted(call, budget) {
  const state = { used: 0, stopped: '' };
  const wrapped = async (...args) => {
    if (state.stopped) throw new Error(state.stopped);
    if (state.used >= budget) { state.stopped = `DAILY BUDGET of ${budget} Gemini requests reached; the rest continues tomorrow`; throw new Error(state.stopped); }
    state.used++;
    try { return await call(...args); } catch (e) {
      if (e.daily || /DAILY QUOTA/.test(e.message)) state.stopped = `DAILY QUOTA used up after ${state.used} requests; the rest continues tomorrow`;
      throw e;
    }
  };
  return Object.assign(wrapped, { state });
}
