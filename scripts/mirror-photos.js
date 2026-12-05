// Copies every outside photo (Localo-hosted etc.) used in the synced JSON into photos/pool/ and records
// it in photos/mirror.json. After this, `npm run sync` uses the repo copies, so Localo can be cancelled.
// Usage: npm run photos:mirror        (Action: "Copy photos into the repo")
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { outsideUrls, mirrorPath, MIRROR_FILE } from '../src/mirror.js';

const read = p => JSON.parse(readFileSync(p, 'utf8'));
const businesses = readdirSync('out').filter(id => existsSync(`out/${id}/posts.json`) || existsSync(`out/${id}/photos.json`)).map(id => ({
  posts: existsSync(`out/${id}/posts.json`) ? read(`out/${id}/posts.json`).posts : [],
  photos: existsSync(`out/${id}/photos.json`) ? read(`out/${id}/photos.json`) : [],
  blogs: existsSync(`out/${id}/blogs.json`) ? (read(`out/${id}/blogs.json`).blogs || []) : [],
}));
const map = existsSync(MIRROR_FILE) ? read(MIRROR_FILE) : {};
const todo = outsideUrls(businesses).filter(u => !map[u] || !existsSync(map[u]));
console.log(`${todo.length} photo(s) to copy, ${Object.keys(map).length} already copied.`);
mkdirSync('photos/pool', { recursive: true });
let failed = 0;
for (const url of todo) {
  try {
    let res = await fetch(url), type = res.headers.get('content-type') || '';
    // Drive thumbnail not ready yet (fresh upload): take the original file instead.
    const drive = url.match(/^https:\/\/drive\.google\.com\/thumbnail\?id=([\w-]+)/);
    if (drive && (!res.ok || !type.startsWith('image/'))) {
      res = await fetch(`https://drive.google.com/uc?export=download&id=${drive[1]}`); type = res.headers.get('content-type') || '';
    }
    if (!res.ok || !type.startsWith('image/')) throw new Error(`HTTP ${res.status} ${type}`);
    const path = mirrorPath(url, type);
    writeFileSync(path, Buffer.from(await res.arrayBuffer()));
    map[url] = path;
    console.log(`ok   ${path}`);
  } catch (e) { failed++; console.log(`FAIL ${url}: ${e.message}`); }
}
writeFileSync(MIRROR_FILE, JSON.stringify(map, null, 2) + '\n');
console.log(`Done: ${todo.length - failed} copied, ${failed} failed.`);
if (failed) process.exitCode = 1;
