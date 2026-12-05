// Daily content run: fills the nearest missing GBP posts and website blogs of every business, within a daily
// budget of Gemini requests, and stops cleanly at the budget or at Gemini's free daily quota. The next day's run
// continues where this one stopped (the queue is rebuilt from the sheet each time), so nothing is lost or repeated.
// Usage: node scripts/daily.js [--budget 40] [--post-days 35] [--blog-days 45] [--today YYYY-MM-DD] [--dry]
// Writes out/<id>/daily-<today>.posts.csv / .blogs.csv (gitignored); the Action adds them to the sheet and syncs.
import { readFileSync, writeFileSync, appendFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { geminiJson } from '../src/gemini.js';
import { generateMonth, POST_SCHEMA, toCsv } from '../src/month.js';
import { generateBlogs, fetchSitePages, BLOG_SCHEMA } from '../src/blogs.js';
import { POST_COLUMNS, BLOG_COLUMNS } from '../src/sheet.js';
import { planQueue, budgeted, todayIST } from '../src/daily.js';

const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
try { process.loadEnvFile('.env'); } catch {}
const apiKey = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const budget = Number(opt('--budget', process.env.DAILY_REQUESTS || 40));
const today = opt('--today', todayIST());
const read = p => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null);
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const summary = [];
const say = s => { console.log(s); summary.push(s); };

async function main() {
  const state = readdirSync('businesses').filter(f => f.endsWith('.json')).map(f => {
    const biz = JSON.parse(readFileSync(`businesses/${f}`, 'utf8'));
    return { biz, posts: read(`out/${biz.id}/posts.json`)?.posts || [], blogs: read(`out/${biz.id}/blogs.json`)?.blogs || null,
      photos: read(`out/${biz.id}/photos.json`) || [], newPosts: [], newBlogs: [] };
  });
  const byId = Object.fromEntries(state.map(s => [s.biz.id, s]));
  const queue = planQueue(state, { today, postDays: Number(opt('--post-days', 35)), blogDays: Number(opt('--blog-days', 45)) });
  say(`Queue on ${today}: ${queue.length} task(s), ${queue.filter(t => t.kind === 'posts').reduce((n, t) => n + t.dates.length, 0)} post(s) and ${queue.filter(t => t.kind === 'blog').length} blog(s) missing. Budget ${budget} Gemini requests.`);
  if (args.includes('--dry')) { queue.forEach(t => console.log(`  ${t.kind} ${t.id} ${t.dates[0]}${t.dates.length > 1 ? ` .. ${t.dates.at(-1)} (${t.dates.length})` : ''}`)); return; }
  if (!queue.length) return;
  if (!apiKey) throw new Error('GEMINI_API_KEY missing (.env locally, repository secret in Actions).');

  const call = budgeted(opts => geminiJson({ apiKey, model, ...opts }), budget);
  const sitePages = new Map();
  let done = 0;
  let failed = 0;
  for (const task of queue) {
    if (call.state.stopped) break;
    const s = byId[task.id], biz = s.biz;
    // One task failing must not lose the others' work: log it, go on, and save everything written.
    try {
    if (task.kind === 'posts') {
      // Other profiles' posts too, so two businesses never publish look-alike posts.
      const others = state.filter(o => o !== s).flatMap(o => [...o.posts, ...o.newPosts]);
      const rows = await generateMonth({
        biz, existing: [...s.posts, ...s.newPosts], usedElsewhere: [...(s.blogs || []), ...s.newBlogs], otherProfiles: others, photos: s.photos, dates: task.dates, batchSize: 10, extraTries: 2,
        log: m => console.log(`[${biz.id} posts] ${m.trim()}`), generate: prompt => call({ prompt, schema: POST_SCHEMA }),
      });
      s.newPosts.push(...rows.map(r => ({ ...r, date: `${r.date}T${r.time}:00` })));
      if (rows.length) { done++; say(`- ${biz.id}: ${rows.length}/${task.dates.length} posts for ${task.dates[0]} .. ${task.dates.at(-1)}`); }
    } else {
      if (!sitePages.has(biz.website)) sitePages.set(biz.website, await fetchSitePages(biz.website));
      // Blogs of profiles on the same website or of the same business type: no copied topics or shared slugs.
      const siblings = state.filter(o => o !== s && o.blogs && (host(o.biz.website) === host(biz.website) || (o.biz.category || '') === (biz.category || '')))
        .flatMap(o => [...o.blogs, ...o.newBlogs]);
      const rows = await generateBlogs({
        biz, existing: [...s.blogs, ...s.newBlogs], usedElsewhere: [...s.posts, ...s.newPosts], siblings, photos: s.photos, sitePages: sitePages.get(biz.website), dates: task.dates, triesPerBlog: 3,
        log: m => console.log(`[${biz.id} blog] ${m.trim()}`), generate: prompt => call({ prompt, schema: BLOG_SCHEMA, temperature: 0.7 }),
      });
      s.newBlogs.push(...rows);
      if (rows.length) { done++; say(`- ${biz.id}: blog for ${rows[0].date}: "${rows[0].title}" (${rows[0].words} words)`); }
    }
    } catch (e) { failed++; say(`- ${biz.id} ${task.kind} ${task.dates[0]}: FAILED (${e.message}), skipped`); }
  }
  for (const s of state) {
    const id = s.biz.id;
    if (s.newPosts.length || s.newBlogs.length) mkdirSync(`out/${id}`, { recursive: true });
    if (s.newPosts.length) writeFileSync(`out/${id}/daily-${today}.posts.csv`, toCsv(s.newPosts.map(p => ({ ...p, date: p.date.slice(0, 10) })), POST_COLUMNS));
    if (s.newBlogs.length) writeFileSync(`out/${id}/daily-${today}.blogs.csv`, toCsv(s.newBlogs, BLOG_COLUMNS));
  }
  if (failed) process.exitCode = 1; // red run so it gets noticed, after the written rows are saved
  const left = queue.length - done;
  say(`\n${call.state.used} Gemini request(s) used. ${call.state.stopped ? call.state.stopped + '.' : 'Queue done for today.'}${left > 0 ? ` ${left} task(s) left for the next runs.` : ''}`);
}

await main().catch(e => { console.error(e.message); process.exitCode = 1; }).finally(() => {
  if (process.env.GITHUB_STEP_SUMMARY && summary.length) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Daily content\n${summary.join('\n')}\n`);
});
