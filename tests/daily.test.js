import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planQueue, missingDates, budgeted, addDays } from '../src/daily.js';

const biz = (id, o = {}) => ({ id, name: id, ...o });
const days = (from, n) => Array.from({ length: n }, (_, i) => addDays(from, i));

test('missingDates fills only the missing number per month, on free days', () => {
  const taken = new Set(['2027-01-02', '2027-01-06']);
  const got = missingDates({ taken, from: '2027-01-01', to: '2027-01-31', target: () => 4 });
  assert.equal(got.length, 2);
  assert.ok(got.every(d => !taken.has(d)));
});

test('planQueue: nearest date first, posts in batches of 10, blogs only with a blogs tab, offers ignored', () => {
  const posts = days('2026-12-01', 10).map(d => ({ date: `${d}T11:00:00+05:30` }));
  posts.push({ date: '2026-12-20T11:00:00+05:30', type: 'offer' });
  const q = planQueue([
    { biz: biz('a'), posts, blogs: [] },
    { biz: biz('b', { plan: '3500' }), posts: [], blogs: null },
  ], { today: '2026-12-05', postDays: 30, blogDays: 30 });
  assert.ok(q.every((t, i) => i === 0 || q[i - 1].dates[0] <= t.dates[0]), 'sorted by date');
  const a = q.filter(t => t.id === 'a' && t.kind === 'posts').flatMap(t => t.dates);
  assert.equal(a[0], '2026-12-11'); // the day after the last daily post; the offer day still needs a daily post
  assert.ok(a.includes('2026-12-20'));
  assert.ok(q.every(t => t.dates.length <= 10));
  assert.equal(q.some(t => t.id === 'b' && t.kind === 'blog'), false);
  const bJan = q.filter(t => t.id === 'b').flatMap(t => t.dates).filter(d => d.startsWith('2027-01'));
  assert.ok(bJan.length < 31, 'plan 3500 = 20 a month, not every day');
  assert.ok(q.some(t => t.id === 'a' && t.kind === 'blog'));
});

test('budgeted stops at the budget and for good after a daily-quota error', async () => {
  let calls = 0;
  const call = budgeted(async () => { calls++; return 'ok'; }, 2);
  await call(); await call();
  await assert.rejects(call(), /DAILY BUDGET/);
  assert.equal(calls, 2);
  const q = budgeted(async () => { throw Object.assign(new Error('Gemini 429'), { daily: true }); }, 10);
  await assert.rejects(q());
  await assert.rejects(q(), /DAILY QUOTA/);
  assert.equal(q.state.used, 1);
});

test('planQueue: plans to the end of next month, at most 1 blog and 1 post batch per business per day', async () => {
  const { endOfNextMonth, remaining } = await import('../src/daily.js');
  assert.equal(endOfNextMonth('2026-12-07'), '2027-01-31');
  assert.equal(endOfNextMonth('2027-01-31'), '2027-02-28');
  const list = [{ biz: biz('a'), posts: [], blogs: [] }, { biz: biz('b'), posts: [], blogs: [] }];
  const q = planQueue(list, { today: '2026-12-07' });
  for (const id of ['a', 'b']) {
    assert.equal(q.filter(t => t.id === id && t.kind === 'posts').length, 1);
    assert.equal(q.filter(t => t.id === id && t.kind === 'blog').length, 1);
  }
  const all = remaining(list, { today: '2026-12-07' });
  assert.equal(all.filter(t => t.id === 'a' && t.kind === 'posts').flatMap(t => t.dates).at(-1), '2027-01-31');
});

test('website-only plan: no GBP posts, blogs still planned (DRS: Google profile run by someone else)', async () => {
  const { planQueue } = await import('../src/daily.js');
  const { postsPerMonth } = await import('../src/plans.js');
  for (const plan of ['website', 'Website only', 'blogs only', '0', 'none']) assert.equal(postsPerMonth({ id: 'drs', plan }), 0);
  const q = planQueue([{ biz: { id: 'drs', plan: 'website', blogs_per_month: 8 }, posts: [], blogs: [] }], { today: '2026-12-07', perBiz: null });
  assert.equal(q.filter(t => t.kind === 'posts').length, 0);
  assert.ok(q.filter(t => t.kind === 'blog').length >= 8);
});
