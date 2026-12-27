// Daily content run: fills the nearest missing GBP posts and website blogs of every business, within a daily
// budget of Gemini requests, and stops cleanly at the budget or at Gemini's free daily quota. The next day's run
// continues where this one stopped (the queue is rebuilt from the sheet each time), so nothing is lost or repeated.
// Usage: node scripts/daily.js [--budget 250] [--today YYYY-MM-DD] [--dry]
// Plans every missing post and blog up to the end of NEXT month and writes, per business per day, at most
// 1 blog and 1 batch of 10 posts, so next month is ready long before it starts without hitting the free limit.
// Writes out/<id>/daily-<today>.posts.csv / .blogs.csv (gitignored); the Action adds them to the sheet and syncs.
import { readFileSync, writeFileSync, appendFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { geminiJson, listTextModels } from '../src/gemini.js';
import { generateMonth, POST_SCHEMA, toCsv } from '../src/month.js';
import { blogIdeasFor } from '../src/claudeblogs.js';
import { generateBlogs, fetchSitePages, BLOG_SCHEMA, polishProblems, rewriteBlog, retopicBlog, topicTwin, holdReason } from '../src/blogs.js';
import { POST_COLUMNS, BLOG_COLUMNS } from '../src/sheet.js';
import { loadSpacing } from '../src/spacing.js';
import { planQueue, remaining, budgeted, todayIST, addDays } from '../src/daily.js';

// Columns an update may change in <id>_blogs (Apps Script action update-rows, only for blogs not live yet; id and date never change).
const UPDATE_COLUMNS = ['id', 'keyword', 'slug', 'title', 'description', 'body', 'words', 'notes'];

const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
try { process.loadEnvFile('.env'); } catch {}
const apiKey = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const budget = Number(opt('--budget', process.env.DAILY_REQUESTS || 250));
const today = opt('--today', todayIST());
const read = p => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null);
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const summary = [];
const say = s => { console.log(s); summary.push(s); };

async function main() {
  const state = readdirSync('businesses').filter(f => f.endsWith('.json')).map(f => {
    const biz = JSON.parse(readFileSync(`businesses/${f}`, 'utf8'));
    // A business with blogs_per_month set gets blogs from its first day, before its <id>_blogs tab exists.
    return { biz, posts: read(`out/${biz.id}/posts.json`)?.posts || [], blogs: read(`out/${biz.id}/blogs.json`)?.blogs || (Number(biz.blogs_per_month) > 0 ? [] : null),
      photos: read(`out/${biz.id}/photos.json`) || [], newPosts: [], newBlogs: [], updates: [] };
  });
  const byId = Object.fromEntries(state.map(s => [s.biz.id, s]));
  // How much new content per business per day (DAILY_BLOGS_PER_BIZ, DAILY_POST_BATCHES_PER_BIZ; defaults 2 blogs and 2 batches
  // of 10 posts): the free quota is shared out in turns, nearest date first, and the run stops cleanly when it is used up.
  const perBiz = { blog: Math.max(1, Number(process.env.DAILY_BLOGS_PER_BIZ || 2)), posts: Math.max(1, Number(process.env.DAILY_POST_BATCHES_PER_BIZ || 2)) };
  // BLOG_WRITER=claude (repository variable): blogs are written by the daily Claude session (scripts/claude-blogs.js);
  // Gemini only fills a blog still missing within BLOG_SAFETY_DAYS (default 5), so a missed Claude run never leaves a gap.
  // If the Claude session has not delivered for BLOG_FALLBACK_DAYS (default 3: subscription ended, task off, failing),
  // CLAUDE_LAST_OK (last successful "Add Claude blogs" run, set by daily.yml) is old or empty and Gemini takes the blogs back.
  const lastOk = process.env.CLAUDE_LAST_OK ? process.env.CLAUDE_LAST_OK.slice(0, 10) : '';
  const claudeAlive = !!lastOk && lastOk >= addDays(today, -Number(process.env.BLOG_FALLBACK_DAYS || 3));
  const claudeBlogs = (process.env.BLOG_WRITER || '').toLowerCase() === 'claude' && claudeAlive;
  if ((process.env.BLOG_WRITER || '').toLowerCase() === 'claude') say(claudeAlive ? `Blogs: Claude session (last delivered ${lastOk}); Gemini only fills gaps in the next ${process.env.BLOG_SAFETY_DAYS || 5} days.` : `Blogs: no Claude delivery since ${lastOk || 'ever'}, so Gemini writes the blogs today.`);
  const safety = addDays(today, Number(process.env.BLOG_SAFETY_DAYS || 5));
  const keep = t => !claudeBlogs || t.kind !== 'blog' || t.dates[0] <= safety;
  const queue = planQueue(state, { today, perBiz }).filter(keep)
    .filter(t => t.kind !== 'blog' || loadSpacing()?.write_new !== false); // blog-spacing.json: enough blogs are written, no new ones
  const all = remaining(state, { today }).filter(keep);
  const nPosts = q => q.filter(t => t.kind === 'posts').reduce((n, t) => n + t.dates.length, 0), nBlogs = q => q.filter(t => t.kind === 'blog').length;
  say(`On ${today}: ${nPosts(all)} post(s) and ${nBlogs(all)} blog(s) still missing up to ${all.at(-1)?.dates.at(-1) || 'end of next month'}; today: ${nPosts(queue)} post(s) and ${nBlogs(queue)} blog(s) (${perBiz.blog} blog(s) + ${perBiz.posts * 10} posts per business at most). Budget ${budget} Gemini requests.`);
  const polishFrom = addDays(today, 2);
  // Blogs not live yet that need work: same topic as an earlier blog first (new topic), then quality rules (rewrite).
  const needsWork = s => (s.blogs || []).filter(b => String(b.date) >= polishFrom)
    .map(b => ({ blog: b, twin: topicTwin(s.biz, b, s.blogs), problems: polishProblems(s.biz, b) }))
    .filter(w => w.twin || w.problems.length)
    .sort((a, b) => a.blog.date.localeCompare(b.blog.date)); // nearest date first, whatever the problem
  const toPolish = state.map(s => [s.biz.id, needsWork(s)]).filter(([, w]) => w.length);
  if (toPolish.length) say(`Blogs not live yet that need work (one per business per day): ${toPolish.map(([id, w]) => `${id} ${w.filter(x => x.twin).length} same topic as an earlier blog + ${w.filter(x => !x.twin).length} below the quality rules`).join(', ')}.`);
  if (args.includes('--dry')) toPolish.forEach(([id, w]) => w.filter(x => x.twin).forEach(x => console.log(`  new topic ${id} ${x.blog.date} "${x.blog.keyword}" (same as ${x.twin.date} "${x.twin.keyword}")`)));
  if (args.includes('--dry')) { queue.forEach(t => console.log(`  ${t.kind} ${t.id} ${t.dates[0]}${t.dates.length > 1 ? ` .. ${t.dates.at(-1)} (${t.dates.length})` : ''}`)); return; }
  if (!queue.length && !toPolish.length) return;
  if (!apiKey) throw new Error('GEMINI_API_KEY missing (.env locally, repository secret in Actions).');

  const models = await listTextModels(apiKey).catch(() => []);
  say(`Gemini text models on this key: ${models.join(', ') || '(could not list)'}`);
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
        biz, existing: [...s.blogs, ...s.newBlogs], usedElsewhere: [...s.posts, ...s.newPosts], siblings, photos: s.photos, sitePages: sitePages.get(biz.website), dates: task.dates, triesPerBlog: 3, ideas: blogIdeasFor(biz.id),
        log: m => console.log(`[${biz.id} blog] ${m.trim()}`), generate: prompt => call({ prompt, schema: BLOG_SCHEMA, temperature: 0.7 }),
      });
      s.newBlogs.push(...rows);
      if (rows.length) { done++; say(`- ${biz.id}: blog for ${rows[0].date}: "${rows[0].title}" (${rows[0].words} words)`); }
    }
    } catch (e) { failed++; say(`- ${biz.id} ${task.kind} ${task.dates[0]}: FAILED (${e.message}), skipped`); }
  }
  // Then polish with whatever budget is left, up to POLISH_PER_BIZ blogs per business per day (default 3), in rounds so every
  // business gets its turn. Published blogs are never touched. First the blogs the websites hold back (same search topic as
  // an earlier blog: two pages competing in Google; or a wrong fact), nearest date first, then the ones below the quality rules.
  const polishPerBiz = Math.max(1, Number(process.env.POLISH_PER_BIZ || 3));
  const parked = loadSpacing()?.queue === false; // generated blogs are parked (blog-spacing.json): do not spend calls on them
  const todos = new Map(state.filter(s => s.blogs && !parked).map(s => [s, needsWork(s).map(w => ({ ...w, held: !!holdReason(s.biz, w.blog, s.blogs) }))
    .sort((a, b) => (b.held - a.held) || a.blog.date.localeCompare(b.blog.date))]));
  for (let round = 0; round < polishPerBiz; round++) for (const s of state) {
    const todo = todos.get(s) || [];
    if (call.state.stopped || !todo[round]) continue;
    const { blog, twin } = todo[round];
    const generate = prompt => call({ prompt, schema: BLOG_SCHEMA, temperature: 0.6 });
    const log = m => console.log(`[${s.biz.id} polish] ${m.trim()}`);
    const left = todo.length - round - 1;
    try {
      if (twin) {
        if (!sitePages.has(s.biz.website)) sitePages.set(s.biz.website, await fetchSitePages(s.biz.website));
        const own = [...s.blogs.map(b => s.updates.find(u => u.id === b.id) ? { ...b, ...s.updates.find(u => u.id === b.id) } : b), ...s.newBlogs];
        const upd = await retopicBlog({ biz: s.biz, blog, own, sitePages: sitePages.get(s.biz.website), generate, log });
        if (upd) { s.updates.push(upd); say(`- ${s.biz.id}: blog of ${blog.date} had the same topic as ${twin.date} ("${twin.keyword}"), new topic "${upd.keyword}"; ${left} more to fix`); }
        else say(`- ${s.biz.id}: blog of ${blog.date} still repeats ${twin.date}, tried again tomorrow`);
        continue;
      }
      const upd = await rewriteBlog({ biz: s.biz, blog, generate, log });
      if (upd) { s.updates.push(upd); say(`- ${s.biz.id}: blog of ${blog.date} rewritten to the quality rules ("${upd.title}", ${upd.words} words); ${left} more to fix`); }
      else say(`- ${s.biz.id}: blog of ${blog.date} could not be brought up to the rules today, tried again tomorrow`);
    } catch (e) { if (!call.state.stopped) say(`- ${s.biz.id}: polishing ${blog.date} FAILED (${e.message})`); }
  }

  for (const s of state) {
    const id = s.biz.id;
    if (s.updates.length) { mkdirSync(`out/${id}`, { recursive: true }); writeFileSync(`out/${id}/daily-${today}.blog-updates.csv`, toCsv(s.updates, UPDATE_COLUMNS)); }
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
