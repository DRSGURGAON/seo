// Pull the Google Sheet and rebuild businesses/<id>.json, out/<id>/posts.json, photos.json and blogs.json (from <id>_blogs).
// Usage: npm run sync                       (uses GBP_SHEET_ID from .env)
//        npm run sync -- --file my.xlsx     (use a downloaded .xlsx instead)
//        npm run sync -- --dry              (show what would change, write nothing)
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { loadWorkbook, parseWorkbook, feedHeader, blogFeed } from '../src/sheet.js';
import { checkPosts, checkBlogs, checkAcrossProfiles } from '../src/check.js';
import { applyMirror, MIRROR_FILE } from '../src/mirror.js';
import { loadOwnBlogs, mergeOwn } from '../src/ownblogs.js';
import { loadSpacing, spaceBlogs } from '../src/spacing.js';
import { namePhotos, fillPhotos } from '../src/photoname.js';

const args = process.argv.slice(2);
const file = args.includes('--file') ? args[args.indexOf('--file') + 1] : null;
const dry = args.includes('--dry');
try { process.loadEnvFile('.env'); } catch {}
const sheetId = process.env.GBP_SHEET_ID;
if (!file && !sheetId) {
  console.error('GBP_SHEET_ID missing. Add it to .env (see .env.example) or pass --file <path.xlsx>.');
  process.exit(1);
}

// Exit via process.exitCode, not process.exit(): exiting while fetch is closing sockets crashes Node on Windows.
async function main() {
  let wb;
  try { wb = await loadWorkbook({ file, sheetId }); } catch (e) { console.error(e.message); process.exitCode = 1; return; }
  const { businesses, errors, warnings } = parseWorkbook(wb);
  warnings.forEach(w => console.log(`note: ${w}`));
  if (errors.length) {
    errors.forEach(e => console.log(`ERROR ${e}`));
    console.log(`\n${errors.length} error(s) in the sheet. Nothing written, fix the sheet and run again.`);
    process.exitCode = 1;
    return;
  }

  // Photos already copied into the repo (npm run photos:mirror) replace their Localo URLs.
  if (existsSync(MIRROR_FILE)) {
    const n = applyMirror(businesses, JSON.parse(readFileSync(MIRROR_FILE, 'utf8')));
    if (n) console.log(`${n} photo link(s) switched to the repo copies (${MIRROR_FILE}).`);
  }
  // Alt text and file name of each post's / blog's photo, from that post's keyword (src/photoname.js).
  for (const { biz, posts, photos, blogs } of businesses) {
    // Posts left without a photo in the sheet get one from the pool (kept the same on later syncs).
    const prev = existsSync(`out/${biz.id}/posts.json`) ? JSON.parse(readFileSync(`out/${biz.id}/posts.json`, 'utf8')).posts || [] : [];
    if (posts) { const n = fillPhotos(posts, photos, blogs || [], prev); if (n) console.log(`${biz.id}: ${n} post(s) without a photo got one from the pool`); }
    if (posts) namePhotos(biz, posts, photos);
    if (blogs) namePhotos(biz, blogs, photos);
  }

  // A blog that is already live on a website is never held back afterwards (its page and URL stay): only blogs that have
  // not gone live yet can be held (src/blogs.js holdReason).
  const todayIST = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
  for (const { biz, blogs } of businesses) {
    if (!blogs) continue;
    const prev = existsSync(`out/${biz.id}/blogs.json`) ? JSON.parse(readFileSync(`out/${biz.id}/blogs.json`, 'utf8')).blogs || [] : [];
    const wasLive = new Set(prev.filter(b => !b.hold && b.date <= todayIST).map(b => b.id));
    for (const b of blogs) if (b.hold && wasLive.has(b.id)) delete b.hold;
  }

  // Hand-written blogs (own-blogs/<id>/*.md) join the feed.
  for (const b of businesses) if (b.blogs) b.blogs = mergeOwn(b.blogs, loadOwnBlogs(b.biz.id));
  // Which blogs go out when (blog-spacing.json).
  spaceBlogs(businesses, id => (existsSync(`out/${id}/blogs.json`) ? JSON.parse(readFileSync(`out/${id}/blogs.json`, 'utf8')).blogs || [] : []), loadSpacing(), todayIST);

  const writeIfChanged = (path, data) => {
    const text = JSON.stringify(data, null, path.includes('posts.json') ? 1 : 2) + '\n';
    if (existsSync(path) && readFileSync(path, 'utf8') === text) return false;
    if (!dry) { mkdirSync(path.replace(/[\\/][^\\/]+$/, ''), { recursive: true }); writeFileSync(path, text); }
    return true;
  };

  let problems = 0;
  for (const { biz, posts, photos, blogs } of businesses) {
    const changed = [];
    if (writeIfChanged(`businesses/${biz.id}.json`, biz)) changed.push(`businesses/${biz.id}.json`);
    if (posts) {
      if (writeIfChanged(`out/${biz.id}/posts.json`, { ...feedHeader(biz), posts })) changed.push(`out/${biz.id}/posts.json`);
    }
    if (photos.length && writeIfChanged(`out/${biz.id}/photos.json`, photos)) changed.push(`out/${biz.id}/photos.json`);
    if (blogs && writeIfChanged(`out/${biz.id}/blogs.json`, blogFeed(biz, blogs))) changed.push(`out/${biz.id}/blogs.json`);
    const issues = [...(posts ? checkPosts(biz, posts) : []), ...(blogs ? checkBlogs(biz, blogs) : [])];
    problems += issues.length;
    console.log(`\n${biz.id}: ${posts ? posts.length : 0} posts${blogs ? `, ${blogs.length} blogs` : ''}, ${issues.length} problem(s)` +
      (changed.length ? `, ${dry ? 'would update' : 'updated'} ${changed.join(', ')}` : ', no changes'));
    issues.forEach(i => console.log(`  ${i}`));
  }
  const across = checkAcrossProfiles(businesses);
  if (across.length) {
    console.log(`\n${across.length} post pair(s) too similar between profiles (rewrite one of each pair):`);
    across.forEach(i => console.log(`  ${i}`));
  }
  problems += across.length;
  process.exitCode = problems ? 1 : 0;
}
await main();
