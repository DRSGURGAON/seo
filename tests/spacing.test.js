import test from 'node:test';
import assert from 'node:assert/strict';
import { spaceBlogs } from '../src/spacing.js';
const cfg = { gap_days: 12, from: '2026-12-26', own: { 'a.in': ['2027-01-01'] } };
const make = () => [
  { biz: { id: 'a', website: 'https://www.a.in/' }, blogs: [{ id: 'a0', date: '2026-12-22', title: 'live' }, { id: 'a1', date: '2026-12-26', title: 'x' }, { id: 'a2', date: '2026-12-30', title: 'held', hold: 'same topic' }, { id: 'a3', date: '2027-01-02', title: 'Winter tips' }] },
  { biz: { id: 'b1', website: 'https://b.com' }, blogs: [{ id: 'b', date: '2026-12-26', title: 'x' }, { id: 'c', date: '2027-01-02', title: 'z' }] },
  { biz: { id: 'b2', website: 'https://b.com' }, blogs: [{ id: 'd', date: '2026-12-26', title: 'y' }] },
];
const dates = l => Object.fromEntries(l.flatMap(x => x.blogs).filter(b => !b.hold).map(b => [b.id, b.date]));
test('blogs that are not live get slots gap_days apart per website, winter topics first, around own blogs', () => {
  const l = make(); spaceBlogs(l, () => [], cfg, '2026-12-26');
  assert.deepEqual(dates(l), { a0: '2026-12-22', a3: '2027-01-13', a1: '2027-01-25', b: '2026-12-27', d: '2027-01-08', c: '2027-01-20' });
});
test('a later sync keeps what went live and does not move the next slots', () => {
  const first = make(); spaceBlogs(first, () => [], cfg, '2026-12-26');
  const prev = id => first.find(x => x.biz.id === id).blogs;
  const again = make(); spaceBlogs(again, prev, cfg, '2027-01-14');
  assert.deepEqual(dates(again), dates(first));
});
test('queue false: generated blogs that are not live leave the feed, live and hand-written ones stay', () => {
  const l = make(); l[0].blogs.push({ id: 'own', date: '2027-01-05', title: 'real', own: true });
  spaceBlogs(l, () => [], { ...cfg, queue: false }, '2026-12-27');
  const d = dates(l);
  assert.equal(d.a0, '2026-12-22'); assert.equal(d.own, '2027-01-05');
  assert.deepEqual(l.flatMap(x => x.blogs).map(b => b.id), ['a0', 'own']);
});
