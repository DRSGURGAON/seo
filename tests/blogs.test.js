import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ExcelJS from 'exceljs';
import { spreadDates, markdownToHtml, blogProblems, generateBlogs, fetchSitePages, wordCount, slugify, buildBlogPrompt } from '../src/blogs.js';
import { buildTemplate, parseWorkbook, blogsTab } from '../src/sheet.js';
import { checkBlogs } from '../src/check.js';

const biz = JSON.parse(readFileSync('businesses/amex.json', 'utf8'));

// A unique, valid-looking article body of ~n words (seeded so bodies never resemble each other).
function body(seed, n = 800, keyword = '') {
  let x = [...seed].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
  const w = () => { x = (Math.imul(x, 1103515245) + 12345) >>> 0; return 'w' + (x % 50000).toString(36); };
  const para = k => Array.from({ length: k }, w).join(' ') + '.';
  const parts = [`${keyword} ${para(55)}`.trim(), '## How do you plan the move?', para(150), '- ' + para(10), '- ' + para(10), '## What changes the cost?', para(200),
    '## Frequently asked questions', '### How early to book?', para(120), '### Is packing included?', para(120), '### Can I move on a weekend?', para(60),
    `${biz.name} in ${biz.widget?.city || 'Gurgaon'} ${para(20)}`];
  let text = parts.join('\n\n');
  while (wordCount(text) < n) text += '\n\n' + para(40);
  return text;
}
const blog = (seed, o = {}) => ({ keyword: `${seed} shifting gurgaon`, slug: `${seed}-shifting-gurgaon`, title: `${seed} shifting in Gurgaon guide`,
  description: 'A practical guide for families planning a move in Gurgaon, with steps, checklists and mistakes to avoid.', body: body(seed, 800, `${seed} shifting gurgaon`), ...o });

test('spreadDates spaces blogs over the month', () => {
  const d = spreadDates('2026-12', 8);
  assert.equal(d.length, 8);
  assert.equal(new Set(d).size, 8);
  assert.ok(d.every(x => x.startsWith('2026-12-')));
  assert.deepEqual(spreadDates('2026-12', 2, '2026-12-20'), ['2026-12-23', '2026-12-29']);
  assert.deepEqual(spreadDates('2026-12', 0), []);
});

test('markdownToHtml handles headings, lists, bold and escapes HTML', () => {
  const html = markdownToHtml('## Why plan\nFirst line\nsame para **bold**.\n\n- one\n- two <b>\n\n1. a\n2. b\n\n### Q?\n<script>x</script>');
  assert.equal(html, [
    '<h2>Why plan</h2>', '<p>First line same para <strong>bold</strong>.</p>', '<ul><li>one</li><li>two &lt;b&gt;</li></ul>',
    '<ol><li>a</li><li>b</li></ol>', '<h3>Q?</h3>', '<p>&lt;script&gt;x&lt;/script&gt;</p>',
  ].join('\n'));
});

test('blogProblems catches short, duplicate slug/keyword, phone and copies', () => {
  const a = blog('alpha');
  assert.deepEqual(blogProblems(biz, a, [], new Set()), []);
  assert.match(blogProblems(biz, { ...a, body: '## x\nshort' }).join(), /words/);
  assert.match(blogProblems(biz, a, [], new Set(['alpha-shifting-gurgaon'])).join(), /already exists/);
  assert.match(blogProblems(biz, blog('beta', { keyword: a.keyword }), [a]).join(), /already has a blog/);
  assert.match(blogProblems(biz, blog('gamma', { body: a.body + ' call 98765 43210' })).join(), /phone/);
  assert.match(blogProblems(biz, blog('delta', { body: a.body }), [a]).join(), /too similar/);
});

test('generateBlogs retries rejected drafts and rotates photos', async () => {
  const prompts = [];
  const queue = [blog('one', { body: '## too short' }), blog('one'), blog('two')];
  const rows = await generateBlogs({
    biz, dates: ['2026-12-04', '2026-12-08'], photos: [{ id: 'p01' }, { id: 'p02' }], existing: [{ image: 'p01', slug: 'x', keyword: 'old', body: 'old', title: 'Old' }],
    generate: async p => { prompts.push(p); return queue.shift(); },
  });
  assert.equal(rows.length, 2);
  assert.match(prompts[1], /was rejected: body is \d+ words/);
  assert.deepEqual(rows.map(r => [r.id, r.image, r.status]), [['amex-blog-20261204', 'p02', 'scheduled'], ['amex-blog-20261208', 'p01', 'scheduled']]);
  assert.ok(rows[0].words >= 700);
});

test('prompt names the season and existing site pages', () => {
  const p = buildBlogPrompt(biz, { month: '2026-12', sitePages: ['sec-56-packers-movers'] });
  assert.match(p, /winter/);
  assert.match(p, /\/sec-56-packers-movers\//);
});

test('fetchSitePages reads a sitemap index and never throws', async () => {
  const pages = {
    'https://x.in/sitemap-index.xml': '<sitemapindex><sitemap><loc>https://x.in/sitemap-0.xml</loc></sitemap></sitemapindex>',
    'https://x.in/sitemap-0.xml': '<urlset><url><loc>https://x.in/</loc></url><url><loc>https://x.in/blogs/a-b/</loc></url></urlset>',
  };
  const f = async u => ({ ok: u in pages, text: async () => pages[u] || '' });
  assert.deepEqual(await fetchSitePages('https://x.in/', f), ['blogs/a-b']);
  assert.deepEqual(await fetchSitePages('https://x.in/', async () => { throw new Error('offline'); }), []);
});

test('sheet: <id>_blogs tab round-trips to blogs.json with HTML, drafts left out', async () => {
  const b1 = { id: 'amex-blog-20261204', date: '2026-12-04', ...blog('one'), image: '' };
  const b2 = { id: 'amex-blog-20261208', date: '2026-12-08', ...blog('two'), image: '' };
  const wb = buildTemplate([{ biz, feed: { posts: [] }, blogs: [b1, b2] }]);
  wb.getWorksheet(blogsTab('amex')).addRow({ date: '2026-12-12', title: 'Draft one', body: 'x', status: 'draft' });
  const back = new ExcelJS.Workbook();
  await back.xlsx.load(await wb.xlsx.writeBuffer());
  const { businesses, errors, warnings } = parseWorkbook(back);
  assert.deepEqual(errors, []);
  const { blogs } = businesses[0];
  assert.deepEqual(blogs.map(b => b.slug), [b1.slug, b2.slug]);
  assert.match(blogs[0].html, /<h2>How do you plan the move\?<\/h2>/);
  assert.match(warnings.join(), /1 draft blog/);
  assert.deepEqual(checkBlogs(biz, blogs), []);
});

test('sheet: no _blogs tab means blogs stay null (blogs.json untouched)', async () => {
  const wb = buildTemplate([{ biz, feed: { posts: [] } }]);
  wb.removeWorksheet(wb.getWorksheet(blogsTab('amex')).id);
  const { businesses } = parseWorkbook(wb);
  assert.equal(businesses[0].blogs, null);
  assert.equal(slugify('2BHK Shifting: Cost & Tips!'), '2bhk-shifting-cost-and-tips');
});

test('withRetry retries busy Gemini answers, not real errors', async () => {
  const { withRetry } = await import('../src/gemini.js');
  let n = 0;
  const busy = () => { n++; if (n < 3) throw Object.assign(new Error('503'), { status: 503 }); return 'ok'; };
  assert.equal(await withRetry(busy, { wait: async () => {} }), 'ok');
  assert.equal(n, 3);
  await assert.rejects(withRetry(() => { throw Object.assign(new Error('bad key'), { status: 400 }); }, { wait: async () => {} }), /bad key/);
});

test('city-folder websites: sitemap from the domain root, blogs under the city', async () => {
  const { blogPath } = await import('../src/blogs.js');
  assert.equal(blogPath('https://www.storagewale.com/gurgaon/'), '/gurgaon/blogs/');
  assert.equal(blogPath('https://americanpackersncr.in/'), '/blogs/');
  const seen = [];
  await fetchSitePages('https://x.in/pune/', async u => { seen.push(u); return { ok: false, text: async () => '' }; });
  assert.equal(seen[0], 'https://x.in/sitemap-index.xml');
});

test('geminiJson falls back to another model when the first stays busy, and keeps it', async () => {
  const { geminiJson, listTextModels, resetModelSwitch } = await import('../src/gemini.js');
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    calls.push(url);
    if (url.includes('busy-flash')) return { ok: false, status: 503, statusText: 'busy', json: async () => ({ error: { message: 'high demand' } }) };
    return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: '{"ok":1}' }] } }] }) };
  };
  try {
    resetModelSwitch();
    const opts = { apiKey: 'k', model: 'busy-flash', prompt: 'p', schema: {} };
    const deps = { list: async () => ['busy-flash', 'gemini-9-flash'], retry: { wait: async () => {} }, log: () => {} };
    assert.deepEqual(await geminiJson(opts, deps), { ok: 1 });
    assert.ok(calls.at(-1).includes('gemini-9-flash'));
    calls.length = 0;
    await geminiJson(opts, deps);
    assert.equal(calls.length, 1, 'second call goes straight to the working model');
    resetModelSwitch();
  } finally { globalThis.fetch = realFetch; }

  const list = await listTextModels('k', async () => ({ ok: true, json: async () => ({ models: [
    { name: 'models/gemini-2.5-pro', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.8-flash', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.8-pro', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.8-flash-image', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.9-flash-preview-11-2026', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/text-embedding-004', supportedGenerationMethods: ['embedContent'] },
    { name: 'models/gemini-4-hydrogen', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-4-hydrogen-tts', supportedGenerationMethods: ['generateContent'] },
  ] }) }));
  assert.deepEqual(list, ['gemini-3.8-flash', 'gemini-3.8-pro', 'gemini-2.5-pro', 'gemini-4-hydrogen']);
});

test('parseCsv reads back what toCsv wrote (commas, quotes, newlines)', async () => {
  const { parseCsv } = await import('../src/blogs.js');
  const { toCsv } = await import('../src/month.js');
  const rows = [{ id: 'a', date: '2026-12-02', body: '## Hi, "there"\n\n- one\r\n- two' }, { id: 'b', date: '2026-12-06', body: 'plain' }];
  assert.deepEqual(parseCsv(toCsv(rows, ['id', 'date', 'body'])), rows);
});

test('generateBlogs keeps finished blogs when Gemini goes down mid-run', async () => {
  let n = 0;
  const rows = await generateBlogs({
    biz, dates: ['2026-12-02', '2026-12-06', '2026-12-10'],
    generate: async () => { if (++n === 2) throw new Error('Gemini 503: busy'); return blog('first'); },
  });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].date, '2026-12-02');
  assert.match(rows.stopped, /503/);
});

test('blogs may not target an area or page the site already has, nor repeat a keyword template', async () => {
  const { takenTopics, BLOG_ANGLES } = await import('../src/blogs.js');
  const sw = { ...biz, widget: { city: 'Gurgaon' }, areas: ['Golf Course Road', 'Sohna Road', 'Gurgaon'] };
  const topics = takenTopics(sw, ['gurgaon/golf-course-road', 'guides/how-to-choose-packers-and-movers', 'furniture', 'packers-and-movers-gurgaon-sector-49', 'about-us']);
  assert.deepEqual([...topics.keys()].sort(), ['golf course road', 'how to choose packers and movers', 'sector 49', 'sohna road']);
  const mk = (kw, title = kw) => ({ ...blog('zz'), keyword: kw, title, body: `${kw} ` + blog('zz').body });
  const p = (b, others = []) => blogProblems(sw, b, others, new Set(), topics).filter(x => /targets|starts like/.test(x));
  assert.match(p(mk('household storage in golf course road gurgaon')).join(), /golf course road/);
  assert.match(p(mk('packers in sec 49 gurgaon')).join(), /sector 49/);
  assert.deepEqual(p(mk('how to store a sofa for 6 months in gurgaon')), []);
  assert.deepEqual(p(mk('how to choose a storage unit size')), []);
  assert.match(p(mk('household storage in winter'), [{ keyword: 'household storage in summer' }]).join(), /starts like an earlier blog/);
  const prompt = buildBlogPrompt(sw, { month: '2026-12', topics, angle: BLOG_ANGLES[2] });
  assert.match(prompt, /must NOT target an area/);
  assert.match(prompt, /angle: a printable checklist/);
  assert.match(prompt, /golf course road/);
});

test('daily quota 429 is not retried, busy 429 is', async () => {
  const { withRetry, isDailyQuota } = await import('../src/gemini.js');
  const day = { error: { details: [{ violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] }] } };
  assert.equal(isDailyQuota(day), true);
  assert.equal(isDailyQuota({ error: { message: 'high demand' } }), false);
  let n = 0;
  await assert.rejects(withRetry(async () => { n++; throw Object.assign(new Error('q'), { status: 429, daily: true }); }, { wait: async () => {} }));
  assert.equal(n, 1);
  n = 0;
  await assert.rejects(withRetry(async () => { n++; throw Object.assign(new Error('b'), { status: 429 }); }, { tries: 3, wait: async () => {} }));
  assert.equal(n, 3);
});

test('storage businesses: prompt carries the facts, contradicting drafts are rejected', async () => {
  const { buildBlogPrompt, blogProblems } = await import('../src/blogs.js');
  const biz = { name: 'StorageWale', category: 'managed storage', services: ['household storage'], areas: ['Baner'], primary_keyword: 'storage pune', widget: { city: 'Pune' } };
  const prompt = buildBlogPrompt(biz, { month: '2027-02' });
  assert.match(prompt, /priced per item/);
  assert.match(prompt, /free written quote/);
  assert.doesNotMatch(prompt, /call for a free survey/);
  const draft = { title: 'Storage tips', description: 'x'.repeat(100), slug: 'storage-tips', keyword: 'storage tips', body: '## Tips\nstorage tips. Book a free survey. Space is measured in square feet.' };
  const probs = blogProblems(biz, draft).join(' | ');
  assert.match(probs, /survey/);
  assert.match(probs, /square or cubic feet/);
  const movers = { ...biz, category: 'packers and movers' };
  assert.match(buildBlogPrompt(movers, { month: '2027-02' }), /call for a free survey/);
  assert.equal(blogProblems(movers, draft).some(p => /survey/.test(p)), false);
});

test('rewriteBlog: keeps id/keyword/slug, returns only fixable fields once the rules pass; null when already fine', async () => {
  const { rewriteBlog, polishProblems } = await import('../src/blogs.js');
  const biz = JSON.parse(readFileSync('businesses/amex.json', 'utf8'));
  const good = JSON.parse(readFileSync('out/amex/blogs.json', 'utf8')).blogs.find(b => !polishProblems(biz, b).length);
  assert.ok(good, 'fixture: at least one blog passes the rules');
  assert.equal(await rewriteBlog({ biz, blog: good, generate: async () => { throw new Error('not called'); } }), null);
  const bad = { ...good, body: good.body.replace(/\?$/gm, '.') + '\nThis gives you peace of mind.' };
  assert.ok(polishProblems(biz, bad).length);
  let prompt = '';
  const upd = await rewriteBlog({ biz, blog: bad, generate: async p => { prompt = p; return { title: good.title, description: good.description, body: good.body }; } });
  assert.match(prompt, /It must fix these problems/);
  assert.deepEqual(Object.keys(upd).sort(), ['body', 'description', 'id', 'notes', 'title', 'words']);
  assert.equal(upd.id, good.id);
});

test('sameTopic: one search intent per page, in other words too; different topics pass', async () => {
  const { sameTopic, topicTwin, blogProblems } = await import('../src/blogs.js');
  assert.ok(sameTopic('what affects house shifting cost in Gurgaon', 'house shifting charges factors gurgaon', 'Gurgaon'));
  assert.ok(sameTopic('common mistakes when shifting in gurgaon', 'mistakes to avoid during house shifting in Gurgaon', 'Gurgaon'));
  assert.ok(sameTopic('what affects home storage cost in Pune', 'factors determining personal storage pricing in pune', 'Pune'));
  assert.equal(sameTopic('how to move house with a baby in gurgaon', 'what affects house shifting cost in gurgaon', 'Gurgaon'), false);
  assert.equal(sameTopic('self packing vs professional packing', 'household storage checklist', 'Gurgaon'), false);
  assert.equal(sameTopic('dedicated truck vs shared truck shifting in Gurgaon', 'how to shift house in winter in gurgaon', 'Gurgaon'), false);
  const biz = { widget: { city: 'Gurgaon' } };
  const a = { id: 'x-blog-20261207', date: '2026-12-07', keyword: 'what affects house shifting cost in gurgaon' };
  const b = { id: 'x-blog-20270102', date: '2027-01-02', keyword: 'house shifting cost factors gurgaon' };
  assert.equal(topicTwin(biz, b, [a, b]), a);
  assert.equal(topicTwin(biz, a, [a, b]), null); // the earlier one stays
  const probs = blogProblems({ ...biz, name: 'X' }, { ...b, slug: 'y', title: 't', body: '' }, [], new Set(), new Map(), [a]).join(' ');
  assert.match(probs, /same search topic/);
});

test('retopicBlog: new keyword/slug/body for the same id and date, never the old topic', async () => {
  const { retopicBlog, polishProblems } = await import('../src/blogs.js');
  const biz = JSON.parse(readFileSync('businesses/amex.json', 'utf8'));
  const blogs = JSON.parse(readFileSync('out/amex/blogs.json', 'utf8')).blogs;
  const good = blogs.find(b => !polishProblems(biz, b).length);
  const old = { ...good, id: 'amex-blog-20990101', date: '2099-01-01', slug: 'old-slug' };
  const own = [{ ...good, keyword: 'what affects house shifting cost in gurgaon', slug: 'a' }, old];
  const answers = [
    { keyword: 'house shifting cost factors in gurgaon', slug: 'cost-again', title: 'House shifting cost factors in Gurgaon', description: good.description, body: good.body },
    { keyword: good.keyword, slug: 'fresh-topic-gurgaon', title: good.title, description: good.description, body: good.body },
  ];
  const prompts = [];
  const upd = await retopicBlog({ biz, blog: old, own: own.map(o => o === old ? o : { ...o, body: 'x' }), generate: async p => { prompts.push(p); return answers.shift(); } });
  assert.equal(prompts.length, 2); // the first answer repeated the cost topic and was rejected
  assert.equal(upd.id, old.id);
  assert.equal(upd.slug, 'fresh-topic-gurgaon');
  assert.deepEqual(Object.keys(upd).sort(), ['body', 'description', 'id', 'keyword', 'notes', 'slug', 'title', 'words']);
});

test('blog_focus: money keywords steer the topic but are never the blog keyword', async () => {
  const { takenTopics, buildBlogPrompt, blogProblems } = await import('../src/blogs.js');
  const biz = { ...JSON.parse(readFileSync('businesses/amex.json', 'utf8')), blog_focus: ['bike transport service in Gurgaon', 'packers and movers in Palam Vihar'] };
  const topics = takenTopics(biz, []);
  assert.ok(topics.has('bike transport service in gurgaon'));
  assert.match(buildBlogPrompt(biz, { month: '2027-01', topics }), /main service pages target: bike transport service in Gurgaon/);
  const p = blogProblems(biz, { keyword: 'bike transport service in Gurgaon', title: 'Bike transport service in Gurgaon guide', slug: 'x', body: '', description: '' }, [], new Set(), topics).join(' ');
  assert.match(p, /service page for/);
});

test('storage: "book a free survey" becomes a written quote; repeated topics and wrong facts are held back', async () => {
  const { fixFacts, holdReason } = await import('../src/blogs.js');
  const sw = { id: 'sw', name: 'StorageWale', category: 'managed storage', widget: { city: 'Pune' } };
  assert.equal(fixFacts(sw, 'Contact StorageWale today to book a free physical or virtual survey and plan.'), 'Contact StorageWale today to get a free written quote from your list of items and plan.');
  assert.equal(fixFacts(sw, 'Schedule your free on-site survey now.'), 'Get a free written quote from your list of items now.');
  assert.equal(fixFacts({ category: 'packers and movers' }, 'Book a free survey'), 'Book a free survey');
  const a = { id: 'a', date: '2026-12-06', keyword: 'how to pack home appliances for storage in pune', title: 'A', description: '', body: 'No survey is needed.' };
  const b = { id: 'b', date: '2027-01-06', keyword: 'how to prepare home appliances for storage in Pune', title: 'B', description: '', body: 'x' };
  const c = { id: 'c', date: '2027-01-08', keyword: 'what can you store in a storage unit in pune', title: 'C', description: '', body: 'Priced per square foot.' };
  assert.equal(holdReason(sw, a, [a, b, c]), '');
  assert.match(holdReason(sw, b, [a, b, c]), /same topic as the 2026-12-06 blog/);
  assert.match(holdReason(sw, c, [a, b, c]), /square or cubic feet/);
});

test('storage: sentences with wrong facts are dropped, the rest of the blog stays', async () => {
  const { dropWrongFacts } = await import('../src/blogs.js');
  const sw = { id: 'sw', name: 'StorageWale', category: 'managed storage', widget: { city: 'Pune' } };
  const body = [
    'StorageWale in Pune keeps your goods safe. Rates are per square foot of space. You pay monthly.',
    '## Distance and logistics cost',
    'Pickup is charged by load size.',
    '- Our survey team visits your home.',
    '- Make a list of items.',
    'No survey is needed: send your list. Book a free home survey today.',
  ].join('\n');
  const out = dropWrongFacts(sw, body);
  assert.equal(out, [
    'StorageWale in Pune keeps your goods safe. You pay monthly.',
    'Pickup is charged by load size.',
    '- Make a list of items.',
    'No survey is needed: send your list. Get a free written quote from your list of items today.',
  ].join('\n'));
  assert.equal(dropWrongFacts({ category: 'packers and movers' }, 'Book a free survey.'), 'Book a free survey.');
  // a question whose whole answer was wrong goes with the answer
  assert.equal(dropWrongFacts(sw, '## FAQ\n\n### Is pickup dear?\nPickup fees vary with distance.\n\n### Can I add items?\nYes.'), '## FAQ\n\n### Can I add items?\nYes.');
});

test('storage: saying that distance does NOT change the price is right, saying that it does is wrong', async () => {
  const { wrongFacts, dropWrongFacts } = await import('../src/blogs.js');
  const sw = { id: 'sw', name: 'StorageWale', category: 'managed storage', widget: { city: 'Pune' } };
  const right = [
    'Pickup is charged as a single fee based on load size regardless of distance or tolls within the region.',
    'No, pickup pricing does not depend on distance, tolls, or kilometres.',
    'The pickup fee is a single charge determined by vehicle capacity rather than distance or road tolls.',
    'Does pickup billing depend on distance, tolls, or just the load size?',
    'Confirm if pickup fees vary by travel distance.',
    'Some movers add extra fees for tolls.',
    'You pay per item, never per square foot.',
  ];
  for (const s of right) { assert.deepEqual(wrongFacts(sw, s), [], s); assert.equal(dropWrongFacts(sw, s), s); }
  const wrong = [
    'Logistics charges vary based on distance and toll points.',
    'Distance from Baner to the storage facility influences transit expenditure.',
    'Pickup fees depend not only on load size but also on distance.',
    'Rates are per square foot of space.',
    'Managed storage: zero security deposit.',
  ];
  for (const s of wrong) assert.equal(wrongFacts(sw, s).length, 1, s);
});
