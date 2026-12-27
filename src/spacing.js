// One blog per website every `gap_days` days (blog-spacing.json). Blogs already live keep their date; the others are
// given the next free slots: winter topics first, then sheet order, profiles of one website taking turns.
import { readFileSync, existsSync } from 'node:fs';
export const SPACING_FILE = 'blog-spacing.json';
export const loadSpacing = (dir = '.') => (existsSync(`${dir}/${SPACING_FILE}`) ? JSON.parse(readFileSync(`${dir}/${SPACING_FILE}`, 'utf8')) : null);
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const add = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const days = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
const WINTER = /winter|condensation|moisture|\bfog/i;

// businesses: [{ biz, blogs }], prevBlogs(id) = blogs of the last sync. Changes the dates in place.
export function spaceBlogs(businesses, prevBlogs, cfg, today) {
  if (!cfg) return;
  const sites = new Map();
  for (const b of businesses) if (b.blogs) { const h = host(b.biz.website); sites.set(h, [...(sites.get(h) || []), b]); }
  for (const [site, list] of sites) {
    const own = cfg.own?.[site] || [], fixed = [...own], pools = [];
    for (const { biz, blogs } of list) {
      const prev = new Map(prevBlogs(biz.id).map(b => [b.id, b]));
      const pool = [];
      for (const b of blogs) {
        const p = prev.get(b.id);
        if (b.own) fixed.push(b.date); // hand-written: keeps its date
        else if (p?.spaced && !p.hold && p.date <= today) { b.date = p.date; b.spaced = true; delete b.hold; fixed.push(b.date); } // went live on its slot
        else if (b.date < cfg.from) { if (!b.hold) fixed.push(b.date); }
        else if (!b.hold) pool.push(b);
      }
      pool.sort((a, b) => WINTER.test(b.title) - WINTER.test(a.title) || a.date.localeCompare(b.date));
      // queue false: generated blogs that are not live leave the feed (their rows stay in the sheet); only hand-written ones go out.
      if (cfg.queue === false) { const drop = new Set(pool.splice(0)); blogs.splice(0, blogs.length, ...blogs.filter(b => !drop.has(b) && !(b.hold && b.date >= cfg.from))); }
      pools.push(pool);
    }
    const free = d => fixed.every(f => days(f, d) >= cfg.gap_days);
    // Slots count from the last blog that is out; earlier than tomorrow is too late.
    let slot = add([...fixed.filter(d => d <= today), add(today, 1 - cfg.gap_days)].sort().at(-1), cfg.gap_days);
    for (let i = 0; pools.some(p => p.length); i++) {
      const pool = pools[i % pools.length];
      if (!pool.length) continue;
      while (!free(slot)) slot = add(slot, 1);
      const b = pool.shift(); b.date = slot; b.spaced = true; fixed.push(slot);
    }
    for (const { blogs } of list) blogs.sort((a, b) => a.date.localeCompare(b.date));
  }
}
