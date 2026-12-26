#!/usr/bin/env node
// Website blogs written by Claude (scheduled Claude session), same rules as the Gemini blogs. Steps, all in the repo root:
//   node scripts/claude-blogs.js plan [--per-biz 2] [--max 8]   -> out/claude/<today>/<id>-<date>.prompt.txt (one per blog)
//   node scripts/claude-blogs.js plan --held                    -> same, for blogs not live yet that the websites hold back (new topic, same date)
//   (write each answer as out/claude/<today>/<id>-<date>.json: { "keyword", "slug", "title", "description", "body" })
//   node scripts/claude-blogs.js check                          -> OK, or the problems + <id>-<date>.fix.txt to rewrite from
//   node scripts/claude-blogs.js send                           -> starts the "Add Claude blogs" Action (sheet + sync)
//   node scripts/claude-blogs.js receive <payload>              -> (in the Action) re-checks and writes out/<id>/claude-*.blogs.csv
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { gzipSync, gunzipSync } from 'node:zlib';
import { fetchSitePages } from '../src/blogs.js';
import { loadState, planBlogs, promptFor, checkBlogs } from '../src/claudeblogs.js';
import { BLOG_COLUMNS } from '../src/sheet.js';
import { toCsv } from '../src/month.js';
import { todayIST } from '../src/daily.js';
import { loadSpacing } from '../src/spacing.js';

const [cmd, ...args] = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const today = opt('--today', todayIST());
const dir = `out/claude/${today}`;
const model = process.env.CLAUDE_WRITER || 'claude';
const state = loadState();
const byId = id => state.find(s => s.biz.id === id);

const answers = () => existsSync(dir) ? readdirSync(dir).filter(f => /^[a-z0-9-]+-\d{4}-\d{2}-\d{2}\.json$/.test(f)).map(f => {
  const [, id, date] = f.match(/^(.+)-(\d{4}-\d{2}-\d{2})\.json$/);
  return { id, date, ...JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) };
}) : [];

if (cmd === 'plan') {
  mkdirSync(dir, { recursive: true });
  // --held: blogs not live yet that the websites hold back (same topic as an earlier blog, or a wrong fact): written anew
  // for the same date and sent as replacements (the sheet changes only keyword, slug, title, description, body, words, notes).
  const plan = args.includes('--held')
    ? state.filter(s => s.blogs).flatMap(s => s.blogs.filter(b => b.hold && b.date > today).map(b => ({ id: s.biz.id, date: b.date, replace: true, old: `${b.title} (${b.hold})` })))
    : loadSpacing()?.write_new === false ? [] // blog-spacing.json: enough blogs are written, no new ones
    : planBlogs(state, { today, perBiz: Number(opt('--per-biz', 2)), max: Number(opt('--max', 8)) });
  const pages = new Map(), done = new Map();
  for (const { id, date } of plan) {
    const s = byId(id), p = plan.find(x => x.id === id && x.date === date);
    if (p.replace) s.blogs = s.blogs.filter(b => b.date !== date); // the new topic must differ from every OTHER blog
    if (!pages.has(s.biz.website)) pages.set(s.biz.website, await fetchSitePages(s.biz.website).catch(() => []));
    writeFileSync(`${dir}/${id}-${date}.prompt.txt`, promptFor(s, date, { state, sitePages: pages.get(s.biz.website), extra: done.get(id) || [] }));
    done.set(id, [...(done.get(id) || []), { title: `(planned blog for ${date})`, keyword: '' }]);
  }
  writeFileSync(`${dir}/plan.json`, JSON.stringify(plan, null, 2));
  console.log(plan.length ? `${plan.length} blog(s) to write. For each, read ${dir}/<id>-<date>.prompt.txt and save the answer as ${dir}/<id>-<date>.json:\n${plan.map(p => `  ${p.id} ${p.date}`).join('\n')}` : 'Nothing missing: every business has its blogs up to the end of next month.');
} else if (cmd === 'check' || cmd === 'send') {
  const plan = existsSync(`${dir}/plan.json`) ? JSON.parse(readFileSync(`${dir}/plan.json`, 'utf8')) : [];
  const got = answers().map(a => ({ ...a, replace: plan.some(p => p.id === a.id && p.date === a.date && p.replace) }));
  const missing = plan.filter(p => !got.some(a => a.id === p.id && a.date === p.date));
  const { rows, rejected } = await checkBlogs(state, got, { model });
  for (const r of rows) console.log(`OK      ${r.id} "${r.title}" (${r.words} words)`);
  for (const r of rejected) {
    console.log(`REWRITE ${r.id} ${r.date}: ${r.problems.join('; ')}`);
    const s = byId(r.id), a = got.find(x => x.id === r.id && x.date === r.date);
    if (s?.blogs) writeFileSync(`${dir}/${r.id}-${r.date}.fix.txt`, promptFor(a?.replace ? { ...s, blogs: s.blogs.filter(b => b.date !== r.date) } : s, r.date, { state, sitePages: await fetchSitePages(s.biz.website).catch(() => []), fix: { title: a?.title || '', problems: r.problems } }));
  }
  for (const m of missing) console.log(`MISSING ${m.id} ${m.date}: no answer file yet`);
  if (cmd === 'send') {
    const dispatch = (payload, n) => execFileSync('gh', ['api', '-X', 'POST', 'repos/DRSGURGAON/seo/actions/workflows/claude-blogs.yml/dispatches', '-f', 'ref=main', '-f', `inputs[payload]=${payload}`, '-f', `inputs[writer]=${model}`], { stdio: 'inherit' });
    // Nothing new: still start the Action once (empty), so the daily Gemini run knows this session is alive and does not take the blogs back.
    if (!rows.length) { dispatch(gzipSync('[]').toString('base64')); console.log('Nothing new to send; sent a heartbeat so Gemini keeps leaving the blogs to Claude.'); process.exit(rejected.length ? 1 : 0); }
    // One Action run per business (an input holds at most 65535 characters).
    for (const id of [...new Set(rows.map(r => r.id.replace(/-blog-\d{8}$/, '')))]) {
      const payload = gzipSync(JSON.stringify(rows.filter(r => r.id.startsWith(`${id}-blog-`)))).toString('base64');
      if (payload.length > 65000) throw new Error(`${id}: payload too large (${payload.length}); send fewer blogs`);
      dispatch(payload);
      console.log(`SENT    ${id}: ${rows.filter(r => r.id.startsWith(`${id}-blog-`)).length} blog(s) -> "Add Claude blogs" Action`);
    }
    if (rejected.length || missing.length) process.exitCode = 1;
  }
} else if (cmd === 'receive') {
  const rows = JSON.parse(gunzipSync(Buffer.from(args[0] || process.env.PAYLOAD || '', 'base64')).toString('utf8'));
  if (!rows.length) { console.log('Heartbeat from the Claude blog session: nothing new today.'); process.exit(0); }
  // Checked again on the newest sheet, so nothing that breaks a rule reaches the sheet even if the session was wrong.
  const { rows: ok, rejected } = await checkBlogs(state, rows.map(r => ({ ...r, id: r.id.replace(/-blog-\d{8}$/, '') })), { model: (rows[0]?.notes || model).replace(/ \(.*$/, '') });
  for (const r of rejected) console.log(`::warning::${r.id} ${r.date} not added: ${r.problems.join('; ')}`);
  const groups = new Map();
  for (const r of ok) { const id = r.id.replace(/-blog-\d{8}$/, ''); groups.set(id, [...(groups.get(id) || []), r]); }
  for (const [id, list] of groups) {
    mkdirSync(`out/${id}`, { recursive: true });
    const add = list.filter(r => !r.replace), upd = list.filter(r => r.replace);
    if (add.length) writeFileSync(`out/${id}/claude-${today}.blogs.csv`, toCsv(add, BLOG_COLUMNS));
    if (upd.length) writeFileSync(`out/${id}/claude-${today}.blog-updates.csv`, toCsv(upd, ['id', 'keyword', 'slug', 'title', 'description', 'body', 'words', 'notes']));
    console.log(`${id}: ${add.length} new blog(s), ${upd.length} replacement(s) ready for the sheet`);
  }
  if (!ok.length) process.exitCode = 1;
} else {
  console.log('Usage: node scripts/claude-blogs.js plan | check | send | receive <payload>');
}
