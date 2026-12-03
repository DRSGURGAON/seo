// Own copies of photos that live on someone else's server (Localo today). photos/mirror.json maps
// the outside URL to the repo copy, and sync swaps it in, so posts keep their photos without Localo.
import { createHash } from 'node:crypto';

export const MIRROR_FILE = 'photos/mirror.json';
export const RAW_BASE = 'https://raw.githubusercontent.com/DRSGURGAON/seo/main/';
const OURS = [RAW_BASE, 'https://raw.githubusercontent.com/'];

// Outside photo URLs (http/https, not already in this repo) found in synced businesses.
export function outsideUrls(businesses) {
  const urls = new Set();
  const add = u => { if (/^https?:\/\//.test(u || '') && !OURS.some(o => u.startsWith(o))) urls.add(u); };
  for (const b of businesses) {
    (b.posts || []).forEach(p => add(p.image));
    (b.photos || []).forEach(p => add(p.url));
    (b.blogs || []).forEach(p => add(p.image));
  }
  return [...urls];
}

// Repo path for a mirrored URL: stable name from the URL, extension from the content type.
export function mirrorPath(url, contentType = '') {
  const ext = /png/.test(contentType) ? 'png' : /webp/.test(contentType) ? 'webp' : 'jpg';
  return `photos/pool/${createHash('sha1').update(url).digest('hex').slice(0, 16)}.${ext}`;
}

// Swaps every mirrored URL for the repo copy. Returns how many were swapped.
export function applyMirror(businesses, map) {
  let n = 0;
  const sw = u => (map[u] ? (n++, RAW_BASE + map[u]) : u);
  for (const b of businesses) {
    (b.posts || []).forEach(p => { p.image = sw(p.image); });
    (b.photos || []).forEach(p => { p.url = sw(p.url); });
    (b.blogs || []).forEach(p => { p.image = sw(p.image); });
  }
  return n;
}
