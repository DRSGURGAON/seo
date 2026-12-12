// Month generator: asks an LLM for one GBP post per day, validates each against the
// business's post_rules, and re-asks for the ones that fail.
import { similarity } from './similarity.js';
import { fillerFound, FILLER } from './quality.js';

const PHONE_RE = /(\+?\d[\d\s-]{8,}\d)/;
export const POST_SCHEMA = {
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    properties: { topic: { type: 'STRING' }, title: { type: 'STRING' }, text: { type: 'STRING' } },
    required: ['topic', 'title', 'text'],
  },
};

// Dates (YYYY-MM-DD) from `from` (or the 1st) to the last day of the month.
export function monthDates(month, from) {
  const [y, m] = month.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const out = [];
  for (let d = 1; d <= last; d++) {
    const iso = `${month}-${String(d).padStart(2, '0')}`;
    if (!from || iso >= from) out.push(iso);
  }
  return out;
}

export function dayAfter(iso) {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export const isOffer = p => p.type === 'offer';

// Photos for the next `count` posts or blogs: never-used photos first, newest upload first (new photos go out
// first), then the ones used longest ago, so nothing repeats until the whole pool has been used.
// usedElsewhere: the business's other items with a photo (posts for a blog, blogs for a post), so a photo
// a post already used does not count as fresh for a blog. Offer posts don't count.
export function pickPhotos(photos, existing, count, usedElsewhere = []) {
  if (!photos.length) return Array(count).fill('');
  const history = [...existing, ...usedElsewhere].filter(p => !isOffer(p) && p.image)
    .map((p, i) => ({ p, i })).sort((a, b) => String(a.p.date || '').slice(0, 10).localeCompare(String(b.p.date || '').slice(0, 10)) || a.i - b.i);
  const lastUse = new Map();
  history.forEach(({ p }, pos) => {
    const i = photos.findIndex(ph => ph.url === p.image || ph.id === p.image);
    if (i >= 0) lastUse.set(i, pos);
  });
  const order = photos.map((_, i) => i).sort((a, b) => {
    const ua = lastUse.has(a), ub = lastUse.has(b);
    if (!ua && !ub) return b - a; // both unused: newest upload first
    if (ua !== ub) return ua ? 1 : -1;
    return lastUse.get(a) - lastUse.get(b);
  });
  return Array.from({ length: count }, (_, i) => photos[order[i % order.length]].id);
}

// A different posting time for every date (HH:MM), spread over `window` (whole day by default), never on :00 or :30,
// never the same time twice in one batch or as any time in `avoid` (earlier posts). Same dates + seed always give the same times, so re-runs are stable.
// window "fixed" (or no window) means every post uses `fallback` (the business's post_time).
export const DEFAULT_TIME_WINDOW = '00:00-23:59';
export function pickTimes(dates, { window = DEFAULT_TIME_WINDOW, seed = '', fallback = '11:00', avoid = [] } = {}) {
  const m = String(window || '').match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/);
  if (!m) return dates.map(() => fallback);
  const lo = +m[1] * 60 + +m[2], hi = +m[3] * 60 + +m[4], span = hi - lo + 1;
  if (span < dates.length * 2) return dates.map(() => fallback);
  const toMin = t => { const [h, mm] = t.split(':').map(Number); return h * 60 + mm; };
  const used = new Set(avoid.map(toMin));
  const ok = x => x % 30 !== 0 && !used.has(x);
  return dates.map(d => {
    let h = 2166136261;
    for (const c of `${seed}|${d}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    let x = lo + (h % span);
    for (let i = 0; i < span && !ok(x); i++) x = lo + ((x - lo + 7) % span);
    used.add(x);
    return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
  });
}

// Problems with one post: length, keyword, phone number, similarity to `others`.
export function postProblems(biz, post, others) {
  const r = biz.post_rules, tol = r.length_tolerance || 0, probs = [];
  const full = `${post.title} ${post.text}`;
  if (full.length < r.min_chars - tol || full.length > r.max_chars + tol)
    probs.push(`title+text is ${full.length} characters, must be ${r.min_chars}-${r.max_chars}`);
  const low = full.toLowerCase();
  if (!low.includes(biz.primary_keyword.toLowerCase())) probs.push(`must contain "${biz.primary_keyword}" in the first sentence`);
  if (!low.includes(biz.secondary_keyword.toLowerCase())) probs.push(`must contain "${biz.secondary_keyword}" near the end`);
  if (PHONE_RE.test(full)) probs.push('must not contain any phone number');
  const filler = fillerFound(full, 0);
  if (filler.length) probs.push(`remove filler phrases: ${filler.join(', ')}`);
  const worst = Math.max(0, ...others.map(o => similarity(full, `${o.title} ${o.text}`)));
  if (worst > r.max_similarity) probs.push(`too similar to an earlier post (${worst.toFixed(2)}), use a different angle and wording`);
  return probs;
}

// North-India season for a YYYY-MM month, so posts match the weather they are published in.
export function seasonFor(month) {
  const m = Number(month.slice(5, 7));
  if (m === 12 || m <= 2) return 'winter (cold, foggy mornings; no rain or monsoon)';
  if (m <= 6) return 'summer (hot; heat protection for goods and crew)';
  if (m <= 9) return 'monsoon (rain; waterproof packing)';
  return 'post-monsoon festive season (Diwali moves, pleasant weather)';
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function buildPrompt(biz, { count, avoidTitles, fixes = [], month }) {
  const r = biz.post_rules;
  const when = month ? `${MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}` : '';
  return [
    `Write ${count} Google Business Profile posts for "${biz.name}", a ${biz.category || 'packers and movers'} business in ${biz.widget?.city || 'Gurgaon'}${biz.established ? ` (established ${biz.established})` : ''}.`,
    `Services: ${biz.services.join(', ')}. Areas served: ${biz.areas.join(', ')}.`,
    when ? `These posts go live in ${when}, in ${seasonFor(month)}. Any weather or seasonal angle must match that season.` : '',
    '',
    'Rules for EVERY post:',
    `- title + text together: ${r.min_chars}-${r.max_chars} characters. Title is a short hook question or statement (under 70 characters).`,
    `- Use "${biz.primary_keyword}" in the first sentence and "${biz.secondary_keyword}" near the end, naturally.`,
    '- Each post a DIFFERENT practical topic (a service, a packing tip, a route, a season, a customer worry, an area). Name 2-3 real areas from the list.',
    `- Never use these phrases: ${FILLER.slice(0, 18).join(', ')}.`,
    '- Plain, helpful, specific English. No phone numbers, no prices, no emojis, no hashtags, no ALL CAPS, no fake reviews or claims.',
    '- Only describe the services listed above. Do not invent equipment, special techniques, guarantees, certifications or free extras.',
    '- Mention transit insurance only in a post that is about insurance, and there describe it as optional, never included.',
    '- End with an invitation to call (the button is "Call now").',
    avoidTitles.length ? `\nDo not repeat these earlier topics:\n${avoidTitles.map(t => `- ${t}`).join('\n')}` : '',
    fixes.length ? `\nRewrite these posts, fixing the problems listed:\n${fixes.map((f, i) => `${i + 1}. "${f.title}": ${f.problems.join('; ')}`).join('\n')}` : '',
    `\nReturn a JSON array of exactly ${count} objects with keys topic, title, text.`,
  ].join('\n');
}

// generate(prompt) -> array of {topic,title,text}. Injected so tests run without an API.
// Failed posts are sent back in the next request with their problems, up to `extraTries` extra calls.
// otherProfiles: posts of the owner's other profiles; new posts must not be similar to those either.
export async function generateMonth({ biz, existing, otherProfiles = [], usedElsewhere = [], photos, dates, generate, batchSize = 10, extraTries = 6, log = () => {} }) {
  const month = dates[0]?.slice(0, 7);
  const accepted = [];
  let fixes = [], stopped = '';
  const maxCalls = Math.ceil(dates.length / batchSize) + extraTries;
  for (let call = 0; call < maxCalls && accepted.length < dates.length; call++) {
    const count = Math.min(batchSize, dates.length - accepted.length);
    const avoidTitles = [...otherProfiles.slice(-30), ...existing, ...accepted].map(p => p.title).slice(-80);
    let batch;
    // Gemini unavailable (daily quota, budget): keep the posts accepted so far instead of losing them.
    try { batch = await generate(buildPrompt(biz, { count, avoidTitles, fixes, month })); } catch (e) {
      stopped = e.message; log(`  stopped: ${e.message}`); break;
    }
    fixes = [];
    let got = 0;
    for (const p of (Array.isArray(batch) ? batch : []).slice(0, count)) {
      const problems = postProblems(biz, p, [...otherProfiles, ...existing, ...accepted]);
      if (problems.length) { fixes.push({ title: p.title, problems }); continue; }
      accepted.push(p); got++;
    }
    log(`  request ${call + 1}: ${got}/${count} accepted${fixes.length ? `, ${fixes.length} sent back to rewrite` : ''}`);
  }
  const imgs = pickPhotos(photos, existing, accepted.length, usedElsewhere);
  const r = biz.post_rules;
  const times = pickTimes(dates.slice(0, accepted.length), {
    window: r.time_window === 'fixed' ? '' : (r.time_window || DEFAULT_TIME_WINDOW), seed: biz.id, fallback: r.time,
    avoid: [...existing, ...otherProfiles].map(p => String(p.date).slice(11, 16)).filter(t => /^\d\d:\d\d$/.test(t)),
  });
  const rows = accepted.map((p, i) => ({
    id: `${biz.id}-${dates[i].replace(/-/g, '')}`,
    date: dates[i], time: times[i], title: p.title.trim(), text: p.text.trim(),
    image: imgs[i], cta: biz.post_rules.cta, status: 'scheduled',
    chars: `${p.title} ${p.text}`.length, notes: `gemini: ${p.topic}`,
  }));
  if (stopped) rows.stopped = stopped;
  return rows;
}

export function toCsv(rows, columns) {
  const esc = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [columns.join(','), ...rows.map(r => columns.map(c => esc(r[c])).join(','))].join('\n') + '\n';
}

// Markdown table for the GitHub Actions run page, so posts can be read without downloading anything.
export function toSummary(rows, { id, month }) {
  const cell = s => String(s ?? '').replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');
  return [
    `## ${id} ${month}: ${rows.length} posts`,
    '',
    'Read each post, then import the CSV (Artifacts, below) into the sheet.',
    '',
    '| Date | Title | Text | Chars |',
    '|---|---|---|---|',
    ...rows.map(r => `| ${r.date} | ${cell(r.title)} | ${cell(r.text)} | ${r.chars} |`),
    '',
  ].join('\n');
}
