// Website blogs written by Claude in a scheduled Claude session (subscription), checked by the SAME rules as the
// Gemini blogs (blogProblems), then sent to the "Add Claude blogs" Action, which adds them to the sheet and syncs.
// Plan -> the session writes each answer -> check (rewrite until it passes) -> send.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { buildBlogPrompt, blogProblems, takenTopics, BLOG_ANGLES, slugify, wordCount, fixFacts, dropWrongFacts, fetchSitePages } from './blogs.js';
import { pickPhotos } from './month.js';
import { planQueue, todayIST } from './daily.js';

// Blog keyword ideas from Search Console (written weekly by scripts/gsc.js). Empty when there is no plan yet.
export const blogIdeasFor = (id, dir = '.') => read(`${dir}/out/${id}/keyword-plan.json`)?.blogIdeas || [];
const read = p => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null);
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

export function loadState(dir = '.') {
  return readdirSync(`${dir}/businesses`).filter(f => f.endsWith('.json')).map(f => {
    const biz = JSON.parse(readFileSync(`${dir}/businesses/${f}`, 'utf8'));
    return { biz, posts: read(`${dir}/out/${biz.id}/posts.json`)?.posts || [], photos: read(`${dir}/out/${biz.id}/photos.json`) || [],
      blogs: read(`${dir}/out/${biz.id}/blogs.json`)?.blogs || (Number(biz.blogs_per_month) > 0 ? [] : null) };
  }).filter(s => s.biz.active !== false);
}

// Blogs of profiles on the same website or of the same business type: no copied topics or shared slugs (as in daily.js).
export const siblingsOf = (state, s) => state.filter(o => o !== s && o.blogs && (host(o.biz.website) === host(s.biz.website) || (o.biz.category || '') === (s.biz.category || ''))).flatMap(o => o.blogs);

// The nearest missing blog dates, at most perBiz per business and max in all. Returns [{ id, date }].
export function planBlogs(state, { today = todayIST(), perBiz = 2, max = 8 } = {}) {
  return planQueue(state, { today, perBiz: { blog: perBiz, posts: 0 } }).filter(t => t.kind === 'blog').slice(0, max).map(t => ({ id: t.id, date: t.dates[0] }));
}

// The prompt for one blog, exactly as the Gemini writer gets it. `extra` = blogs already written in this run.
export function promptFor(s, date, { state, sitePages = [], extra = [], fix = null, ideas = blogIdeasFor(s.biz.id) }) {
  const others = [...siblingsOf(state, s), ...s.blogs, ...extra];
  const angle = BLOG_ANGLES[others.length % BLOG_ANGLES.length];
  return buildBlogPrompt(s.biz, { month: date.slice(0, 7), avoid: others.map(o => `${o.title} (keyword: ${o.keyword})`).slice(-60), sitePages, fix, angle, topics: takenTopics(s.biz, sitePages), ideas });
}

export const normalize = (biz, b) => ({ keyword: String(b.keyword || '').trim(), slug: slugify(b.slug || b.title || ''), title: fixFacts(biz, String(b.title || '').trim()),
  description: dropWrongFacts(biz, String(b.description || '').trim()), body: dropWrongFacts(biz, String(b.body || '').trim()) });

// answers: [{ id, date, keyword, slug, title, description, body }] in date order. Returns { rows, rejected }.
// rows are ready for the <id>_blogs tab; rejected = [{ id, date, problems }] (to rewrite and check again).
export async function checkBlogs(state, answers, { sitePagesFor = fetchSitePages, model = 'claude' } = {}) {
  const pages = new Map(), accepted = new Map(), rows = [], rejected = [];
  for (const a of [...answers].sort((x, y) => x.date.localeCompare(y.date))) {
    const s = state.find(x => x.biz.id === a.id);
    if (!s || !s.blogs) { rejected.push({ id: a.id, date: a.date, problems: ['unknown business or no blogs for it'] }); continue; }
    // replace = a new version of a blog not live yet (held back by the websites): checked as if the old one were gone.
    const own = a.replace ? s.blogs.filter(b => b.date !== a.date) : s.blogs;
    if (a.replace ? !s.blogs.some(b => b.date === a.date) || a.date <= todayIST() : s.blogs.some(b => b.date === a.date)) {
      rejected.push({ id: a.id, date: a.date, problems: [a.replace ? 'no blog on that date to replace, or it is live already' : 'that date already has a blog'] }); continue;
    }
    if (!pages.has(s.biz.website)) pages.set(s.biz.website, await sitePagesFor(s.biz.website).catch(() => []));
    const sitePages = pages.get(s.biz.website);
    const mine = accepted.get(s) || [];
    const related = o => o === s || host(o.biz.website) === host(s.biz.website) || (o.biz.category || '') === (s.biz.category || '');
    const others = [...siblingsOf(state, s), ...own, ...[...accepted].filter(([o]) => related(o)).flatMap(([, v]) => v)];
    const blog = normalize(s.biz, a);
    const problems = blogProblems(s.biz, blog, others, new Set(sitePages.map(p => p.split('/').pop())), takenTopics(s.biz, sitePages), [...own, ...mine]);
    if (problems.length) { rejected.push({ id: a.id, date: a.date, problems }); continue; }
    accepted.set(s, [...mine, { ...blog, date: a.date, replace: !!a.replace }]);
  }
  for (const [s, list] of accepted) {
    const fresh = list.filter(b => !b.replace), imgs = pickPhotos(s.photos, s.blogs, fresh.length, s.posts);
    list.forEach(b => rows.push({ id: `${s.biz.id}-blog-${b.date.replace(/-/g, '')}`, date: b.date, slug: b.slug, title: b.title, description: b.description,
      keyword: b.keyword, body: b.body, image: b.replace ? '' : imgs[fresh.indexOf(b)], status: 'scheduled', words: wordCount(b.body),
      notes: b.replace ? `${model} (new topic: the old one was held back)` : model, ...(b.replace ? { replace: true } : {}) }));
  }
  return { rows, rejected };
}
