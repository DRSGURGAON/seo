// Put own-blogs/ and blog-spacing.json into out/<id>/blogs.json without the Google Sheet: node scripts/own-blogs.js
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { loadOwnBlogs, mergeOwn } from '../src/ownblogs.js';
import { loadSpacing, spaceBlogs } from '../src/spacing.js';
const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const list = readdirSync('out').filter(id => existsSync(`out/${id}/blogs.json`) && existsSync(`businesses/${id}.json`)).map(id => {
  const feed = JSON.parse(readFileSync(`out/${id}/blogs.json`, 'utf8'));
  return { id, feed, before: structuredClone(feed.blogs), biz: JSON.parse(readFileSync(`businesses/${id}.json`, 'utf8')), blogs: mergeOwn(feed.blogs, loadOwnBlogs(id)) };
});
spaceBlogs(list, id => list.find(x => x.biz.id === id).before, loadSpacing(), today);
for (const x of list) {
  x.feed.blogs = x.blogs;
  writeFileSync(`out/${x.id}/blogs.json`, JSON.stringify(x.feed, null, 2) + '\n');
  console.log(`${x.id}: next`, x.blogs.filter(b => b.date > today && b.date < '2099').map(b => `${b.date} ${b.slug}`).join(', ') || 'nothing written yet');
}
