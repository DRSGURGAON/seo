// Blogs researched and written by hand: own-blogs/<business id>/<slug>.md with a small header (date, title, description,
// keyword, image, image_alt). They join out/<id>/blogs.json next to the sheet's blogs and always keep their own date.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { markdownToHtml, wordCount } from './blogs.js';

export function parseOwnBlog(id, slug, text) {
  const m = String(text).replace(/\r\n?/g, '\n').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`own-blogs/${id}/${slug}.md: header missing`);
  const h = Object.fromEntries(m[1].split('\n').filter(Boolean).map(l => { const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
  for (const k of ['date', 'title', 'description', 'keyword', 'image', 'image_alt']) if (!h[k]) throw new Error(`own-blogs/${id}/${slug}.md: ${k} missing`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(h.date)) throw new Error(`own-blogs/${id}/${slug}.md: bad date ${h.date}`);
  const body = m[2].trim();
  return { id: `${id}-own-${slug}`, date: h.date, slug, title: h.title, description: h.description, keyword: h.keyword,
    image: h.image, words: wordCount(body), body, html: markdownToHtml(body), image_alt: h.image_alt, image_file: `${slug}.jpg`, own: true };
}

export function loadOwnBlogs(id, dir = 'own-blogs') {
  if (!existsSync(`${dir}/${id}`)) return [];
  return readdirSync(`${dir}/${id}`).filter(f => f.endsWith('.md')).map(f => parseOwnBlog(id, f.slice(0, -3), readFileSync(`${dir}/${id}/${f}`, 'utf8')));
}

/** The sheet's blogs plus the hand-written ones (a hand-written one replaces a sheet blog with the same slug). */
export function mergeOwn(blogs, own) {
  const slugs = new Set(own.map(b => b.slug));
  return [...blogs.filter(b => !b.own && !slugs.has(b.slug)), ...own].sort((a, b) => a.date.localeCompare(b.date));
}
