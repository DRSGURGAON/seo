import { pickPhotos, isOffer } from './month.js';

// Per-use photo name: the same pool photo gets a different alt text and file name in every post or blog,
// built from that post's keyword, so image search and AI answers see what the picture is about there.
// alt = what the photo shows (Photos tab "alt", if filled) + the post's keyword, written for people, no stuffing.

export const slugify = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const clip = (s, n) => (s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, ''));

// The keyword a post or blog is about: blog keyword, else the post's topic (sheet notes "gemini: <topic>"), else its title.
export function itemKeyword(biz, item) {
  if (item.keyword) return item.keyword.trim();
  return (item.topic || item.title || biz.primary_keyword || '').trim();
}

// { alt, file } for the photo of one post/blog. photo = the Photos-tab row (may be undefined).
export function photoMeta(biz, item, photo) {
  const city = biz.widget?.city || 'Gurgaon';
  // City and area names keep their capitals in the alt text ("gurgaon" -> "Gurgaon", "sector 57" -> "Sector 57").
  const caps = t => t.replace(new RegExp(`\\b${city}\\b`, 'gi'), city).replace(/\bgurugram\b/gi, 'Gurugram').replace(/\bsector (\d+)/gi, 'Sector $1');
  const kw = caps(itemKeyword(biz, item).replace(/[.!?]+$/, ''));
  const where = new RegExp(`\\b${city}\\b|\\bgurugram\\b`, 'i').test(kw) ? '' : ` in ${city}`;
  // Photo's own description, without copy numbers from the upload name ("movers in gurgaon (3)", "sofa copy 2").
  let seen = caps(photo?.alt || '').replace(/\(\d+\)|\bcopy\b|\s\d+$/gi, ' ').replace(/\s+/g, ' ').trim();
  // An upload named like a keyword ("best packers in gurgaon") is not a description: leave it out, or the alt
  // repeats the keyword (stuffing). It must share at most one word with the business's keywords.
  const kwWords = new Set(`${biz.primary_keyword || ''} ${biz.secondary_keyword || ''} best top`.toLowerCase().split(/\W+/)
    .filter(w => w.length > 2 && !['and', 'the', 'for'].includes(w) && w !== city.toLowerCase() && w !== 'gurugram'));
  if (seen.toLowerCase().split(/\W+/).filter(w => kwWords.has(w)).length >= 2) seen = '';
  const alt = seen ? `${cap(seen)} – ${kw}${where}` : `${cap(kw)}${where} – ${biz.name}`;
  const base = clip(slugify(`${kw}${where}`), 70).replace(/-+$/, '') || slugify(biz.name);
  return { alt: clip(alt, 125), file: base };
}

// Adds image_alt / image_file to posts or blogs that have a photo. File names are unique per business:
// a repeat gets the date (or -2, -3) added. ext comes from the photo URL.
export function namePhotos(biz, items, photos) {
  const byUrl = new Map(photos.map(p => [p.url, p]));
  const used = new Set();
  for (const it of items) {
    if (!it.image) continue;
    const { alt, file } = photoMeta(biz, it, byUrl.get(it.image));
    const ext = (it.image.match(/\.(jpe?g|png|webp)(?:$|\?)/i)?.[1] || 'jpg').toLowerCase().replace('jpeg', 'jpg');
    let name = file;
    if (used.has(name)) name = `${file}-${String(it.date).slice(0, 10).replace(/-/g, '')}`;
    for (let n = 2; used.has(name); n++) name = `${file}-${n}`;
    used.add(name);
    it.image_alt = alt;
    it.image_file = `${name}.${ext}`;
  }
  return items;
}

// Posts with no photo in the sheet get one from the pool (same rule as new posts: unused first, then least
// recently used), in date order. A photo given on an earlier sync is kept (previous posts.json, image_auto),
// so a post never changes its photo once the website or Google has it. Offer posts are left alone.
export function fillPhotos(posts, photos, blogs = [], previous = []) {
  if (!photos.length) return 0;
  const urls = new Set(photos.map(p => p.url));
  const before = new Map(previous.filter(p => p.image_auto && urls.has(p.image)).map(p => [p.id, p.image]));
  const byId = new Map(photos.map(p => [p.id, p.url]));
  let n = 0;
  const done = [];
  for (const p of [...posts].sort((a, b) => a.date.localeCompare(b.date))) {
    if (!p.image && !isOffer(p)) {
      p.image = before.get(p.id) || byId.get(pickPhotos(photos, done, 1, blogs)[0]);
      p.image_auto = true;
      n++;
    }
    done.push(p);
  }
  return n;
}
