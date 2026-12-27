// Website blog articles (website only, never posted to GBP). Long-form versions of local topics:
// one article = one search keyword = its own page /blogs/<slug>/ on the business website.
// The sheet's <id>_blogs tab is the source of truth; `npm run blogs` fills it, `npm run sync` writes out/<id>/blogs.json.
import { aeoProblems, AEO_BRIEF } from './quality.js';
import { similarity } from './similarity.js';
import { seasonFor, pickPhotos } from './month.js';

export const BLOG_RULES = { min_words: 700, max_words: 1400, max_similarity: 0.3, per_month: 8 };
const PHONE_RE = /(\+?\d[\d\s-]{8,}\d)/;
export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const BLOG_SCHEMA = {
  type: 'OBJECT',
  properties: {
    keyword: { type: 'STRING' }, slug: { type: 'STRING' }, title: { type: 'STRING' },
    description: { type: 'STRING' }, body: { type: 'STRING' },
  },
  required: ['keyword', 'slug', 'title', 'description', 'body'],
};

const STOP = new Set('a an the in on of for to and or vs versus with your my our you how what which when why where is are do does should can before during after while into from at by about per own best tips guide complete india near me things common simple easy ways way'.split(' '));
const SYN = [
  [/^(cost|costs|charge|charges|price|prices|pricing|rate|rates|fee|fees|budget|expensive|cheap)$/, 'cost'],
  [/^(affect|affects|affecting|determine|determines|determining|decide|decides|factor|factors|influence|influences)$/, ''],
  [/^(mistake|mistakes|error|errors|avoid)$/, 'mistake'],
  [/^(checklist|checklists|list)$/, 'checklist'],
  [/^(store|stores|storing|storage|stored)$/, 'storage'],
  [/^(pack|packs|packing|packed|wrap|wrapping|prepare|preparing|prep)$/, 'pack'],
  [/^(household|home|house|personal|belongings|goods|items|item|stuff|possessions)$/, 'goods'],
  [/^(shift|shifting|move|moving|relocate|relocating|relocation|movers|mover|packers)$/, 'move'],
  [/^(appliance|appliances)$/, 'appliance'],
  [/^(question|questions|ask|asking)$/, 'question'],
  [/^(choose|choosing|select|selecting|hire|hiring|rent|renting|pick|picking|company|companies|provider|providers|facility|unit)$/, 'choose'],
  [/^(abroad|overseas|international)$/, 'abroad'],
  [/^(winter|winters|cold|fog|foggy)$/, 'winter'],
  [/^(renovation|renovating|repair|repairs)$/, 'renovation'],
];
// One search intent per page: "what affects house shifting cost" and "house shifting cost factors" are the same
// topic for Google, and two pages on it compete with each other (keyword cannibalisation). topicKey reduces a keyword
// to its intent words (synonyms merged, city and filler dropped); sameTopic compares two of them.
export function topicKey(text, city = '') {
  const c = String(city).toLowerCase();
  const out = new Set();
  for (let w of String(text).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/)) {
    if (!w || STOP.has(w) || w === c || w === 'gurgaon' || w === 'gurugram' || w === 'bengaluru' || /^\d+$/.test(w)) continue;
    const s = SYN.find(([re]) => re.test(w));
    if (s) { if (s[1]) out.add(s[1]); } else out.add(w.replace(/(ies)$/, 'y').replace(/s$/, ''));
  }
  return out;
}
export function sameTopic(a, b, city) {
  const A = topicKey(a, city), B = topicKey(b, city);
  if (!A.size || !B.size) return false;
  const inter = [...A].filter(x => B.has(x)).length;
  return inter / Math.min(A.size, B.size) >= 0.75 || inter / new Set([...A, ...B]).size >= 0.6;
}

export const blogsPerMonth = biz => (Number.isFinite(biz.blogs_per_month) ? biz.blogs_per_month : BLOG_RULES.per_month);
export const wordCount = s => (String(s).match(/[A-Za-z0-9][A-Za-z0-9'’-]*/g) || []).length;
// Where this business's blog pages live: /blogs/ for a whole site, /gurgaon/blogs/ for a city folder like storagewale.com/gurgaon/.
export function blogPath(website) {
  try { return `${new URL(website).pathname.replace(/\/+$/, '')}/blogs/`; } catch { return '/blogs/'; }
}

export const slugify =s => String(s).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '');

// `count` dates spread evenly over the month (from `from` if given), e.g. 8 -> roughly every 4th day.
export function spreadDates(month, count, from) {
  const [y, m] = month.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const all = Array.from({ length: last }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`).filter(d => !from || d >= from);
  if (count <= 0 || !all.length) return [];
  if (count >= all.length) return all;
  const step = all.length / count;
  return Array.from({ length: count }, (_, i) => all[Math.min(all.length - 1, Math.floor(step / 2 + i * step))]);
}

// Problems with one article. `others` = earlier blogs (sheet + this batch); `taken` = slugs already used on the site.
// Words that say nothing about a page's topic, so "packers-and-movers-gurgaon-sector-49" -> "sector 49".
const GENERIC = new Set(['packers', 'movers', 'and', 'in', 'the', 'of', 'for', 'near', 'me', 'best', 'services', 'service', 'storage', 'household',
  'relocation', 'home', 'house', 'office', 'shifting', 'moving', 'packing', 'company', 'index', 'page']);
const QUESTION = new Set(['how', 'to', 'what', 'why', 'when', 'which', 'can', 'i', 'choose', 'get', 'a', 'it', 'works', 'vs', 'is', 'does', 'do']);
const SKIP_PAGES =new Set(['', 'blogs', 'blog', 'about us', 'contact us', 'gallery', 'locations', 'guides', 'lp', 'faq', 'privacy policy', 'terms']);
export const norm = s => ` ${String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\bsec\b/g, 'sector').replace(/\s+/g, ' ').trim()} `;

// Topics the business already ranks with: every existing website page (by its URL) and every area it serves.
// A blog must not target these, or it competes with the area/service page for the same search (keyword cannibalisation).
// The city itself (e.g. Gurgaon) is not a topic, blogs may and should name it.
export function takenTopics(biz, sitePages = []) {
  const city = norm(biz.widget?.city || '').trim();
  const out = new Map(); // phrase -> where it comes from
  for (const p of sitePages) {
    const full = norm(p.split('/').pop()).trim();
    let words = full.split(' ').filter(w => w && !GENERIC.has(w) && w !== city);
    // "how-to-choose-packers-and-movers" would shrink to "how to choose", which forbids every how-to: keep the whole name.
    if (words.every(w => QUESTION.has(w))) words = full.split(' ');
    const phrase = words.join(' ');
    // One-word page names (/furniture/, /pricing/) are too broad to forbid; single-word places come from the areas list.
    if (!SKIP_PAGES.has(norm(p.split('/').pop()).trim()) && words.length >= 2 && !/^\d+$/.test(phrase)) out.set(phrase, `page /${p}/`);
  }
  for (const a of biz.areas || []) {
    const phrase = norm(a).trim();
    if (phrase && phrase !== city) out.set(phrase, `area ${a}`);
  }
  // The money keywords (Businesses blog_focus) belong to the service pages; a blog never targets them itself.
  for (const k of biz.blog_focus || []) {
    const phrase = norm(k).trim();
    if (phrase.split(' ').length >= 2) out.set(phrase, `service page for "${k}"`);
  }
  return out;
}

// own: this business's other blogs (same city), checked for the same search intent; others also holds sibling profiles.
export function blogProblems(biz, b, others = [], taken = new Set(), topics = new Map(), own = others) {
  const r = { ...BLOG_RULES, ...(biz.blog_rules || {}) }, probs = [];
  const words = wordCount(b.body);
  if (words < r.min_words || words > r.max_words) probs.push(`body is ${words} words, must be ${r.min_words}-${r.max_words}`);
  if (!b.title || b.title.length > 70) probs.push('title must be 1-70 characters');
  if (!b.description || b.description.length < 70 || b.description.length > 160) probs.push(`meta description must be 70-160 characters (is ${String(b.description || '').length})`);
  if (!SLUG_RE.test(b.slug || '')) probs.push('slug must be lowercase words joined by -');
  else if (taken.has(b.slug) || others.some(o => o.slug === b.slug)) probs.push(`slug "${b.slug}" already exists on the website or in another blog, pick a different topic`);
  const kw = String(b.keyword || '').toLowerCase().trim();
  if (!kw) probs.push('keyword is empty');
  else {
    if (!b.title.toLowerCase().includes(kw) && !b.body.toLowerCase().split(/\s+/).slice(0, 120).join(' ').includes(kw)) probs.push(`use the keyword "${b.keyword}" in the title or the first paragraph`);
    if (others.some(o => String(o.keyword || '').toLowerCase().trim() === kw)) probs.push(`keyword "${b.keyword}" already has a blog, choose another`);
    else { const twin = own.find(o => o.keyword && sameTopic(o.keyword, kw, biz.widget?.city)); if (twin) probs.push(`"${b.keyword}" is the same search topic as the earlier blog "${twin.keyword}" (two pages on one topic compete in Google); pick a clearly different question, item, situation or problem`); }
    const target = norm(`${b.keyword} ${b.title}`);
    const hit = [...topics].find(([phrase]) => target.includes(` ${phrase} `));
    if (hit) probs.push(`the keyword/title targets "${hit[0]}", which already has its own ${hit[1]}; pick a question or how-to topic that names no area`);
    // No two blogs built on the same template ("household storage in X", "household storage in Y").
    const head = norm(kw).trim().split(' ').slice(0, 3).join(' ');
    if (head.split(' ').length === 3 && others.some(o => norm(o.keyword || '').trim().startsWith(head + ' ') || norm(o.keyword || '').trim() === head))
      probs.push(`keyword starts like an earlier blog ("${head} ..."), use a different kind of topic`);
  }
  if (!/^##\s/m.test(b.body)) probs.push('use ## subheadings');
  if (PHONE_RE.test(`${b.title} ${b.body}`)) probs.push('must not contain any phone number');
  probs.push(...wrongFacts(biz, `${b.title}\n${b.description}\n${b.body}`));
  probs.push(...aeoProblems(biz, b));
  const worst = Math.max(0, ...others.map(o => similarity(b.body, o.body || '')));
  if (worst > r.max_similarity) probs.push(`too similar to an earlier blog (${worst.toFixed(2)}), use a different topic and wording`);
  return probs;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// One kind of article per blog, rotated, so a month never becomes eight copies of "<service> in <area>".
export const BLOG_ANGLES = [
  'what decides the cost (factors only, no prices)', 'a step-by-step how-to guide', 'a printable checklist', 'common mistakes to avoid',
  'a comparison of two options the customer is choosing between', 'what can and cannot be stored or moved, and how to prepare each item',
  'a specific life situation (renovation, job transfer, going abroad, small flat, new baby, students, e-commerce sellers)',
  'questions to ask before choosing a provider', 'season-specific care for goods',
];

// How a business type really works, so articles never contradict its own website.
// A business can override it with `blog_facts` (and the closing line with `blog_closing`).
export const CATEGORY_FACTS = {
  storage: {
    facts: [
      'Storage is priced per item at a fixed monthly rate per item, never per square foot, per cubic foot of space or per unit size.',
      'Pickup is a one-time charge by the size of the load; it does not depend on distance, tolls or kilometres. Getting goods back is a flat charge per trip within city limits.',
      'No site visit or survey is needed for most homes and small businesses: the customer sends a list of items (or uses the storage calculator on the website) and gets a written quote within a working day.',
      'Minimum booking is one month, there is no lock-in, and longer prepaid plans cost less per month.',
      'One month\'s storage charge is taken as a refundable deposit at pickup and adjusted against the final invoice.',
    ],
    closing: 'inviting the reader to ask for a free written quote (no survey or site visit)',
    // sentences that contradict the facts above; `price: true` = a sentence that denies the claim, asks about it or
    // describes other companies is fine (see wrongFacts)
    banned: [
      // "no survey needed" / "without a site visit" agree with the facts; offering one does not
      [/\b(book|schedule|arrange|request|offer|free|on-?site|physical|virtual|home|pre-?move)\b(?:(?!\b(?:no|without|not|never|needs? no)\b)[^.\n]){0,30}\b(survey|site visit|inspection visit)\b|\bsurvey (team|visit)\b/i, 'do not mention a survey or site visit: quotes are given from the list of items'],
      [/square f(oo|ee)t|sq\.? ?ft|per (square|cubic) (foot|feet)/i, 'do not say storage is priced or measured by square or cubic feet: it is priced per item', { price: true }],
      [/(?=.*\b(distance|kilomet\w*|tolls?)\b).*(cost|charg|pric|fee|transport|expend|logistic)/i, 'do not say distance affects the price: pickup is charged by load size', { price: true }],
      [/\b(no|zero|without( a| any)?) (security )?deposit\b/i, 'do not say there is no deposit: one month\'s storage charge is taken as a refundable deposit'],
    ],
  },
};
// "Pickup is one charge, regardless of distance" agrees with the facts, "fees vary with distance" does not. So price claims
// are judged sentence by sentence. The StorageWale website has the same rule (storagewale/src/lib/gbp-blogs.ts): keep both alike.
const DENIES = /\b(no|not(?! (only|just))|never|nor|without|zero|regardless|irrespective|independent|unaffected|unlike|instead of|rather than)\b|n['\u2019]t\b/i;
const ASKS = /\?["'*)]*\s*$|\b(ask|asking|verify|check|confirm)\b.*\b(if|whether|how)\b/i;
const OTHERS = /\b(some|other|many|traditional) (movers|companies|providers|operators|warehouses|facilities)\b|\boperators who\b|\bself[- ]storage\b|\bdistance-based billing\b/i;
const isWrong = ([re, , opt], sentence) => re.test(sentence) && !(opt?.price && (DENIES.test(sentence) || ASKS.test(sentence) || OTHERS.test(sentence)));
const sentencesOf = text => String(text || '').split(/\n|(?<=[.!?])\s+/);
/** What a text says that contradicts the business facts: list of reasons, empty when it is fine. */
export function wrongFacts(biz, text) {
  const all = sentencesOf(text);
  return categoryFacts(biz).banned.filter(rule => all.some(sn => isWrong(rule, sn))).map(([, why]) => why);
}

// Deterministic fix of the commonest wrong claim, so it never reaches a website even before the daily polish rewrites the
// blog: Gemini likes to close storage articles with "book a free survey". Storage quotes come from the list of items.
export function fixFacts(biz, text) {
  if (!/storage/i.test(biz.category || '') || !text) return text;
  return text
    .replace(/\b(book|schedule|arrange|request)\s+(a\s+|your\s+)?free\s+(?:(?:on-?site|physical|virtual|home|site)\s+(?:or\s+(?:on-?site|physical|virtual|home)\s+)?)?survey\b/gi, m => (/^[A-Z]/.test(m) ? 'Get' : 'get') + ' a free written quote from your list of items')
    .replace(/\bfree\s+(?:on-?site\s+|home\s+)?survey\b/gi, 'free written quote');
}

// The rest of the wrong claims ("priced per square foot", "distance decides the cost", "our survey team") are worded too
// many ways to rewrite safely, so the sentences that make them are dropped (a heading that makes one goes with it).
// Used on body and description, on every Gemini draft before it is checked, and at sync, so a blog that is fine apart
// from one wrong sentence never waits on Gemini. Titles are left alone: a wrong title keeps the blog held.
export function dropWrongFacts(biz, text) {
  const banned = categoryFacts(biz).banned;
  if (!banned.length || !text) return text;
  const wrong = t => sentencesOf(t).some(sn => banned.some(rule => isWrong(rule, sn)));
  if (!wrong(text)) return text;
  const lines = fixFacts(biz, text).split('\n').map(line => {
    if (!wrong(line)) return line;
    if (/^\s*#/.test(line)) return null;
    const [, lead, rest] = line.match(/^(\s*(?:[-*+]|\d+[.)])?\s*)([\s\S]*)$/);
    const kept = rest.split(/(?<=[.!?])\s+(?=["'(*\[]?[A-Z0-9])/).filter(sn => !wrong(sn)).join(' ').trim();
    return kept && /[a-z]/i.test(kept) ? lead + kept : null;
  }).filter(l => l !== null);
  // a heading whose whole text was dropped goes too (a question without an answer)
  const level = l => (l?.match(/^\s*(#+)\s/) || [, ''])[1].length;
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!level(lines[i])) continue;
    const next = lines.slice(i + 1).find(l => l.trim());
    if (!next || (level(next) && level(next) <= level(lines[i]))) lines.splice(i, 1);
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

// A blog that must not go live as it is: same search topic as an earlier blog of the business (two pages competing for
// one search), or a claim that contradicts the business facts. Sync marks it `hold`; websites skip held blogs until the
// daily polish has given it a new topic or fixed it.
export function holdReason(biz, blog, blogs) {
  const twin = topicTwin(biz, blog, blogs);
  if (twin) return `same topic as the ${twin.date} blog "${twin.keyword}"`;
  return wrongFacts(biz, `${blog.title}\n${blog.description}\n${blog.body}`).join('; ');
}

export function categoryFacts(biz) {
  const base = /storage/i.test(biz.category || '') ? CATEGORY_FACTS.storage : { facts: [], closing: 'inviting the reader to call for a free survey', banned: [] };
  return { ...base, facts: biz.blog_facts ? [].concat(biz.blog_facts) : base.facts, closing: biz.blog_closing || base.closing };
}

export function buildBlogPrompt(biz, { month, avoid = [], sitePages = [], fix = null, angle = BLOG_ANGLES[0], topics = new Map(), ideas = [] }) {
  const r = { ...BLOG_RULES, ...(biz.blog_rules || {}) };
  const when = `${MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
  const city = biz.widget?.city || 'Gurgaon';
  const cf = categoryFacts(biz);
  return [
    `Write ONE blog article for the website of "${biz.name}", a ${biz.category || 'packers and movers'} business in ${city}${biz.established ? ` (established ${biz.established})` : ''}.`,
    `Services: ${biz.services.join(', ')}. Areas served: ${biz.areas.join(', ')}. Main keyword of the business: "${biz.primary_keyword}".`,
    `It is published in ${when}, in ${seasonFor(month)}. Any weather or seasonal angle must match that season.`,
    cf.facts.length ? `How ${biz.name} works. Nothing in the article may contradict this:\n${cf.facts.map(f => `- ${f}`).join('\n')}` : '',
    '',
    `The website already has a separate page for every area and service, so this blog must NOT target an area. Pick ONE informational long-tail keyword a real customer in ${city} would type: a question, a how-to, a cost factor, a checklist or a comparison, e.g. "how to store a sofa for 6 months" or "what affects household storage cost in ${city}". The keyword may contain "${city}" but no locality, sector or neighbourhood name.`,
    `This article's angle: ${angle}.`,
    (biz.blog_focus || []).length ? `The website's main service pages target: ${biz.blog_focus.join('; ')}. Pick a question or how-to whose reader will next need one of these services (the site links the article to that page), but do not use any of these phrases as the keyword or in the title.` : '',
    ...searchIdeas(ideas, topics, avoid),
    topics.size ? `Keywords and titles must not contain any of these names (they have their own pages): ${[...topics.keys()].slice(0, 80).join(', ')}. You may mention areas inside the body.` : '',
    ...AEO_BRIEF,
    'Rules:',
    `- ${r.min_words}-${r.max_words} words of body. Markdown only: ## and ### subheadings, short paragraphs, "- " bullet lists. No links, no images, no tables, no H1.`,
    '- Use the keyword in the title, in the first paragraph, in the meta description and in one ## heading (exactly or a close natural variant), naturally. Title under 70 characters.',
    '- description: a meta description of 120-155 characters that makes people click.',
    '- slug: 3-7 lowercase words from the keyword joined by -, e.g. "2bhk-shifting-cost-gurgaon".',
    '- Genuinely useful and specific: steps, checklists, what affects cost (no actual prices or price ranges), mistakes to avoid. Name real areas from the list where it helps.',
    `- End with a "## Frequently asked questions" section of 3-4 questions (### for each question, ending with "?", each answered in 2-4 sentences), then one short closing paragraph that names ${biz.name} and ${city} and ends ${cf.closing}.`,
    '- Only describe the services listed above. Do not invent equipment, guarantees, certifications, awards, discounts, statistics or customer stories.',
    '- Transit insurance, if mentioned, is optional and separate, never included.',
    '- No phone numbers, emojis, hashtags or ALL CAPS.',
    avoid.length ? `\nThese topics already have a blog, choose something clearly different:\n${avoid.map(t => `- ${t}`).join('\n')}` : '',
    sitePages.length ? `\nThe website already has these pages, do not write about the same topic or use these slugs:\n${sitePages.slice(0, 120).map(s => `- /${s}/`).join('\n')}` : '',
    fix ? `\nYour previous attempt "${fix.title}" was rejected: ${fix.problems.join('; ')}. Write a new article that fixes this.` : '',
    '\nReturn JSON with keys keyword, slug, title, description, body.',
  ].join('\n');
}

// Search Console blog ideas (out/<id>/keyword-plan.json blogIdeas): searches Google already shows the site for, with no
// page that answers them. Ideas naming an area page, or already covered by a blog in `avoid`, are left out.
export function searchIdeas(ideas = [], topics = new Map(), avoid = []) {
  const names = [...topics.keys()].map(n => String(n).toLowerCase());
  const ok = ideas.filter(q => !names.some(n => n && q.toLowerCase().includes(n)) && !avoid.some(a => sameTopic(String(a).replace(/^.*\(keyword: |\)$/g, ''), q)));
  return ok.length ? [`Google Search Console shows people already find this site for these searches, but no page answers them well yet. If one fits all the rules below, use it (or a close natural variant) as the keyword, the first one that fits: ${ok.slice(0, 6).map(q => `"${q}"`).join(', ')}.`] : [];
}

// generate(prompt) -> {keyword,slug,title,description,body}. Injected so tests run without an API.
// siblings: blogs of the owner's other profiles (same website or same business type): new blogs must not copy them or reuse their slugs.
export async function generateBlogs({ biz, existing = [], siblings = [], usedElsewhere = [], dates, photos = [], sitePages = [], generate, triesPerBlog = 3, log = () => {}, ideas = [] }) {
  const taken = new Set(sitePages.map(s => s.split('/').pop()));
  const topics = takenTopics(biz, sitePages);
  const accepted = [];
  let stopped = '';
  for (const date of dates) {
    if (stopped) break;
    let fix = null, ok = null;
    for (let t = 0; t < triesPerBlog && !ok; t++) {
      const others = [...siblings, ...existing, ...accepted];
      let b;
      // Gemini still down after all retries/fallbacks: keep the blogs written so far instead of losing them.
      try { b = await generate(buildBlogPrompt(biz, { month: date.slice(0, 7), avoid: others.map(o => `${o.title} (keyword: ${o.keyword})`).slice(-60), sitePages, fix, topics, ideas,
        angle: BLOG_ANGLES[(others.length + t) % BLOG_ANGLES.length] })); } catch (e) {
        stopped = e.message; log(`  ${date}: stopped, ${e.message}`); break;
      }
      const blog = { ...b, slug: slugify(b.slug || b.title || ''), title: fixFacts(biz, String(b.title || '').trim()), description: dropWrongFacts(biz, String(b.description || '').trim()), body: dropWrongFacts(biz, String(b.body || '').trim()), keyword: String(b.keyword || '').trim() };
      const problems = blogProblems(biz, blog, others, taken, topics, [...existing, ...accepted]);
      if (problems.length) { fix = { title: blog.title, problems }; log(`  ${date}: attempt ${t + 1} rejected (${problems.join('; ')})`); continue; }
      ok = blog;
    }
    if (!ok) { if (!stopped) log(`  ${date}: no acceptable blog after ${triesPerBlog} attempts, skipped`); continue; }
    accepted.push({ ...ok, date });
    log(`  ${date}: "${ok.title}" (${wordCount(ok.body)} words)`);
  }
  // Never-used photos first, then the ones used longest ago (same rule as posts).
  const imgs = pickPhotos(photos, existing, accepted.length, usedElsewhere);
  const rows = accepted.map((b, i) => ({
    id: `${biz.id}-blog-${b.date.replace(/-/g, '')}`, date: b.date, slug: b.slug, title: b.title, description: b.description, keyword: b.keyword,
    body: b.body, image: imgs[i], status: 'scheduled', words: wordCount(b.body), notes: 'gemini',
  }));
  if (stopped) rows.stopped = stopped;
  return rows;
}

// RFC 4180 CSV (quoted fields may hold commas, quotes and newlines) -> array of objects keyed by the header row.
export function parseCsv(text) {
  const rows = [];
  let row = [], field = '', q = false;
  const s = String(text).replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"' && s[i + 1] === '"') { field += '"'; i++; } else if (c === '"') q = false; else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(field); rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows.filter(r => r.some(v => v !== ''));
  return head ? body.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? '']))) : [];
}

// Page slugs that already exist on the website, read from its sitemap (best effort: [] if anything fails).
export async function fetchSitePages(website, fetchFn = fetch) {
  if (!website) return [];
  try {
    const base = new URL(website).origin; // the sitemap lives at the domain root even when the profile is a city folder
    const get = async u => { const r = await fetchFn(u); return r.ok ? r.text() : ''; };
    const locs = xml => [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(m => m[1]);
    const index = await get(`${base}/sitemap-index.xml`) || await get(`${base}/sitemap.xml`);
    const maps = /<sitemapindex/.test(index) ? locs(index) : [];
    const urls = maps.length ? (await Promise.all(maps.map(get))).flatMap(locs) : locs(index);
    return [...new Set(urls.map(u => new URL(u).pathname.replace(/^\/+|\/+$/g, '')).filter(Boolean))];
  } catch { return []; }
}

// Minimal Markdown -> HTML for blog bodies: ##/### headings, paragraphs, - and 1. lists, **bold**, *italic*. Everything else is escaped.
export function markdownToHtml(md) {
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, '$1<em>$2</em>');
  const out = [];
  let list = null, para = [];
  const flushPara = () => { if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; } };
  const flushList = () => { if (list) { out.push(`<${list.tag}>${list.items.map(i => `<li>${inline(i)}</li>`).join('')}</${list.tag}>`); list = null; } };
  for (const raw of String(md).replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim();
    let m;
    if (!line) { flushPara(); flushList(); continue; }
    if ((m = line.match(/^(#{2,4})\s+(.*)$/))) { flushPara(); flushList(); const n = Math.min(m[1].length, 4); out.push(`<h${n}>${inline(m[2])}</h${n}>`); continue; }
    if ((m = line.match(/^#\s+(.*)$/))) { flushPara(); flushList(); out.push(`<h2>${inline(m[1])}</h2>`); continue; }
    if (/^\|.*\|$/.test(line)) { // table: header row, |---| row, body rows
      flushPara(); flushList();
      const cells = line.slice(1, -1).split('|').map(c => c.trim());
      if (cells.every(c => /^:?-+:?$/.test(c))) continue;
      if (out.at(-1)?.endsWith('</table>')) out[out.length - 1] = out.at(-1).replace(/<\/tbody><\/table>$/, `<tr>${cells.map(c => `<td>${inline(c)}</td>`).join('')}</tr></tbody></table>`);
      else out.push(`<table><thead><tr>${cells.map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody></tbody></table>`);
      continue;
    }
    const bullet = line.match(/^[-*•]\s+(.*)$/), numbered = line.match(/^\d+[.)]\s+(.*)$/);
    if (bullet || numbered) {
      flushPara();
      const tag = bullet ? 'ul' : 'ol';
      if (list && list.tag !== tag) flushList();
      (list ||= { tag, items: [] }).items.push((bullet || numbered)[1]);
      continue;
    }
    flushList();
    para.push(line);
  }
  flushPara(); flushList();
  return out.join('\n');
}

// Markdown table for the GitHub Actions run page.
export function blogSummary(rows, { id, month }) {
  const cell = s => String(s ?? '').replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');
  return [
    `## ${id} ${month}: ${rows.length} blogs`, '',
    'Read them, then import the CSV (Artifacts, below) into the sheet tab ' + `\`${id}_blogs\`.`, '',
    '| Date | Title | Keyword | Words | Description |', '|---|---|---|---|---|',
    ...rows.map(r => `| ${r.date} | ${cell(r.title)} | ${cell(r.keyword)} | ${r.words} | ${cell(r.description)} |`), '',
  ].join('\n');
}

// ---- Polishing blogs written before the quality rules --------------------------------------------------
// Problems a rewrite can fix (same keyword, slug and date): length, description, structure, filler, facts.
// Duplicate checks against other blogs are left out: the topic stays the one already planned.
export const polishProblems = (biz, b) => blogProblems(biz, b, [], new Set(), new Map());

export function buildRewritePrompt(biz, blog, problems) {
  const r = { ...BLOG_RULES, ...(biz.blog_rules || {}) };
  const month = blog.date.slice(0, 7);
  const city = biz.widget?.city || 'Gurgaon';
  const cf = categoryFacts(biz);
  return [
    `Rewrite this blog article for the website of "${biz.name}", a ${biz.category || 'packers and movers'} business in ${city}. Keep its topic and keyword "${blog.keyword}".`,
    `Services: ${biz.services.join(', ')}. Areas served: ${biz.areas.join(', ')}.`,
    `It is published in ${MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}, in ${seasonFor(month)}. Any weather or seasonal angle must match that season.`,
    cf.facts.length ? `How ${biz.name} works. Nothing in the article may contradict this:\n${cf.facts.map(f => `- ${f}`).join('\n')}` : '',
    `It must fix these problems: ${problems.join('; ')}.`,
    ...AEO_BRIEF,
    'Rules:',
    `- ${r.min_words}-${r.max_words} words of body. Markdown only: ## and ### subheadings, short paragraphs, "- " bullet lists. No links, no images, no tables, no H1.`,
    '- Keep the useful content of the original, make it more specific and better organised. Do not add new claims.',
    `- Title under 70 characters with the keyword; description: a meta description of 120-155 characters.`,
    `- End with a "## Frequently asked questions" section of 3-4 questions (### for each question, ending with "?", each answered in 2-4 sentences), then one short closing paragraph that names ${biz.name} and ${city} and ends ${cf.closing}.`,
    '- Only describe the services listed above. No invented equipment, guarantees, certifications, awards, discounts, statistics or customer stories. No prices.',
    '- Transit insurance, if mentioned, is optional and separate, never included. No phone numbers, emojis, hashtags or ALL CAPS.',
    `\nOriginal article:\nTitle: ${blog.title}\n\n${blog.body}`,
    '\nReturn JSON with keys keyword, slug, title, description, body (keyword and slug unchanged).',
  ].join('\n');
}

// One blog rewritten until it passes polishProblems, keeping id, date, keyword, slug and image. null if not fixed.
export async function rewriteBlog({ biz, blog, generate, tries = 2, log = () => {} }) {
  let problems = polishProblems(biz, blog);
  if (!problems.length) return null;
  // Wrong facts alone: dropping those sentences is enough, no Gemini request.
  const fixed = { ...blog, title: fixFacts(biz, blog.title), description: dropWrongFacts(biz, blog.description), body: dropWrongFacts(biz, blog.body) };
  if (fixed.body !== blog.body || fixed.description !== blog.description || fixed.title !== blog.title) {
    const left = polishProblems(biz, fixed);
    if (!left.length) return { id: blog.id, title: fixed.title, description: fixed.description, body: fixed.body, words: wordCount(fixed.body), notes: 'wrong-fact sentences removed' };
    blog = fixed; problems = left;
  }
  for (let t = 0; t < tries; t++) {
    const b = await generate(buildRewritePrompt(biz, blog, problems));
    const next = { ...blog, title: fixFacts(biz, String(b.title || blog.title).trim()), description: dropWrongFacts(biz, String(b.description || '').trim()), body: dropWrongFacts(biz, String(b.body || '').trim()) };
    const left = polishProblems(biz, next);
    if (!left.length) return { id: blog.id, title: next.title, description: next.description, body: next.body, words: wordCount(next.body), notes: 'gemini (rewritten to quality rules)' };
    log(`  ${blog.date}: rewrite ${t + 1} still has: ${left.join('; ')}`);
    problems = left;
  }
  return null;
}

// The earlier blog of the same business with the same search topic, if any (the later one gets a new topic).
export function topicTwin(biz, blog, blogs) {
  const before = o => o.date < blog.date || (o.date === blog.date && o.id < blog.id);
  return blogs.find(o => o !== blog && o.id !== blog.id && before(o) && o.keyword && blog.keyword && sameTopic(o.keyword, blog.keyword, biz.widget?.city)) || null;
}

// A blog not live yet that repeats an earlier blog's topic gets a NEW topic (keyword, slug, title, description, body),
// keeping its id, date and photo. Returns the update row, or null if no acceptable article came back.
export async function retopicBlog({ biz, blog, own, siblings = [], sitePages = [], generate, log = () => {} }) {
  const rows = await generateBlogs({ biz, existing: own.filter(o => o.id !== blog.id), siblings, dates: [blog.date], sitePages, generate, triesPerBlog: 3, log });
  const b = rows[0];
  if (!b) return null;
  return { id: blog.id, keyword: b.keyword, slug: b.slug, title: b.title, description: b.description, body: b.body, words: b.words, notes: 'gemini (new topic: the old one repeated an earlier blog)' };
}
