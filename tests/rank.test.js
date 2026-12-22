import test from 'node:test';
import assert from 'node:assert/strict';
import { findOrganic, findPlace, keywordsFor, checksFor, summarize, move, resultsMarkdown, locationFor } from '../src/rank.js';

const drs = { id: 'drs', name: 'Defence Relocation Services', website: 'https://defencerelocationservices.in', plan: 'website',
  primary_keyword: 'packers and movers in Gurgaon', secondary_keyword: 'movers and packers Gurgaon', blog_focus: ['packers and movers in Gurgaon', 'bike transport service in Gurgaon'], widget: { city: 'Gurgaon' } };
const amex81 = { id: 'amex81', name: 'American Express Packers And Movers', website: 'https://americanpackersncr.in/sec-1-packers-movers-gurgaon/', widget: { city: 'Gurgaon' } };

test('organic position runs across result pages and matches www and sub-paths', () => {
  const page = (n, extra = []) => ({ organic: [...Array(n)].map((_, i) => ({ link: `https://other${i}.com/x` })).concat(extra) });
  const r = findOrganic([page(10), page(4, [{ link: 'https://www.defencerelocationservices.in/packers-and-movers-palam-vihar/' }])], drs.website);
  assert.equal(r.position, 15);
  assert.match(r.url, /palam-vihar/);
  assert.equal(findOrganic([page(10)], drs.website).position, null);
});

test('map listing matched by its website page, so two profiles on one domain stay apart', () => {
  const places = [{ title: 'American Express Packers And Movers', website: 'https://americanpackersncr.in/' },
    { title: 'American Express Packers And Movers', website: 'https://americanpackersncr.in/sec-1-packers-movers-gurgaon/', position: 2 }];
  assert.equal(findPlace(places, amex81), 2);
  assert.equal(findPlace(places, { ...amex81, website: 'https://americanpackersncr.in/' }), 1);
  assert.equal(findPlace([{ title: 'Defence Relocation Services' }], drs), 1);
  assert.equal(findPlace([{ title: 'Someone Else' }], drs), null);
});

test('keywords from the Keywords tab, else from the business row; website-only plans skip Maps', () => {
  assert.deepEqual(keywordsFor(drs).map(k => k.keyword), ['packers and movers in Gurgaon', 'movers and packers Gurgaon', 'bike transport service in Gurgaon']);
  const rows = [{ business_id: 'drs', keyword: 'car transport service in Gurgaon', active: 'yes' }, { business_id: 'drs', keyword: 'x', active: 'no' }, { business_id: 'amex', keyword: 'y' }];
  assert.deepEqual(keywordsFor(drs, rows).map(k => k.keyword), ['car transport service in Gurgaon']);
  assert.deepEqual(checksFor({}, drs), { web: true, maps: false });
  assert.deepEqual(checksFor({}, amex81), { web: true, maps: true });
  assert.deepEqual(checksFor({ check: 'maps' }, drs), { web: false, maps: true });
  assert.equal(locationFor('Gurgaon'), 'Gurugram, Haryana, India');
});

test('report: start vs now, movement and wrong-page flag', () => {
  const h = { location: 'Gurugram, Haryana, India', checks: [
    { date: '2026-12-08', keyword: 'a', web: 27, target_url: 'https://defencerelocationservices.in/packers-and-movers-palam-vihar/' },
    { date: '2026-12-15', keyword: 'a', web: 9, web_url: 'https://defencerelocationservices.in/packers-and-movers-palam-vihar/', target_url: 'https://defencerelocationservices.in/packers-and-movers-palam-vihar/' },
    { date: '2026-12-08', keyword: 'b', web: null },
    { date: '2026-12-15', keyword: 'b', web: 40, web_url: 'https://defencerelocationservices.in/blogs/x/', target_url: 'https://defencerelocationservices.in/' },
  ] };
  const [a, b] = summarize(h);
  assert.equal(a.keyword, 'a'); assert.equal(move(a.web_start, a.web_now), '+18'); assert.equal(a.wrong_page, false);
  assert.equal(move(b.web_start, b.web_now), 'new'); assert.equal(b.wrong_page, true);
  assert.equal(move(5, null), 'lost'); assert.equal(move(5, 8), '-3');
  const md = resultsMarkdown(drs, h);
  assert.match(md, /1 on page 1 of Google/);
  assert.match(md, /\| a \|  \| 27 \| 9 \| \+18 \| 9 \|/);
  assert.match(md, /not the target page/);
});

test('on-page audit: keyword in title, H1, first words; Gurugram = Gurgaon; noindex fails', async () => {
  const { auditPage, covers } = await import('../src/audit.js');
  assert.ok(covers('Bike Transport Services in Gurugram', 'bike transport service in Gurgaon'));
  assert.ok(!covers('Car transport in Gurgaon', 'bike transport service in Gurgaon'));
  const good = `<html><head><title>Bike Transport Service in Gurgaon | DRS</title><meta name="description" content="Bike transport service in Gurgaon with door pickup.">
  <link rel="canonical" href="https://x.in/bike/"><script type="application/ld+json">{"@type":"FAQPage","x":{"@type":"MovingCompany"},"y":{"@type":"BreadcrumbList"}}</script></head>
  <body><main><h1>Bike Transport Service in Gurgaon</h1><p>Our bike transport service in Gurgaon ${'word '.repeat(700)}</p><h2>How is bike transport service in Gurgaon priced?</h2><h2>What documents are needed?</h2></main></body></html>`;
  assert.equal(auditPage(good, 'bike transport service in Gurgaon', 'https://x.in/bike/').score, 100);
  const bad = auditPage(good.replace('<head>', '<head><meta name="robots" content="noindex">'), 'car transport service in Gurgaon', 'https://x.in/bike/');
  assert.ok(bad.score < 50);
  assert.ok(bad.checks.find(c => c.name.startsWith('Indexable')).ok === false);
});

test('two profiles on one website: Maps matched by cid', async () => {
  const { pickOwnPlace, cidOf } = await import('../src/rank.js');
  const places = [{ title: 'American Express Packers And Movers', cid: '111', website: 'https://americanpackersncr.in/', latitude: 28.5, longitude: 77 },
    { title: 'American Express Packers And Movers', cid: '8183579467764390471', website: 'https://americanpackersncr.in/', latitude: 28.4, longitude: 76.9, position: 2 }];
  const a81 = { ...amex81, gbp_profile_url: 'https://www.google.com/maps?cid=8183579467764390471' };
  assert.equal(cidOf(a81.gbp_profile_url), '8183579467764390471');
  assert.equal(findPlace(places, a81), 2);
  assert.equal(findPlace(places, { ...amex81, cid: '111' }), 1);
  assert.equal(pickOwnPlace(places, a81).lat, 28.4);
  assert.equal(pickOwnPlace(places, { name: 'American Express Packers and Movers' }).cid, '111');
});

test('credit saving: full depth on the first check of a month, else 10 past the last position', async () => {
  const { depthFor } = await import('../src/rank.js');
  assert.equal(depthFor(null, '2026-12-14'), 50);
  assert.equal(depthFor({ date: '2026-11-30', web: 3 }, '2026-12-07'), 50);
  assert.equal(depthFor({ date: '2026-12-07', web: 27 }, '2026-12-14'), 40);
  assert.equal(depthFor({ date: '2026-12-07', web: 4 }, '2026-12-14'), 20);
  assert.equal(depthFor({ date: '2026-12-07', web: null }, '2026-12-14'), 20);
  assert.equal(depthFor({ date: '2026-12-07', web: 48 }, '2026-12-14'), 50);
});

test('repo keyword file adds rows, sheet rows win', async () => {
  const { mergeKeywordRows } = await import('../src/rank.js');
  const tsv = 'business_id\tkeyword\ttarget_url\tcheck\nx\tA b\thttps://f/\tweb\nx\tc d\t\tboth\n';
  const out = mergeKeywordRows([{ business_id: 'x', keyword: 'a  B', target_url: 'https://s/' }], tsv);
  assert.equal(out.length, 2);
  assert.equal(out[0].target_url, 'https://s/');
  assert.equal(out[1].keyword, 'c d');
});

test('weekly line: new keywords are not counted as a gain, real moves are named', async () => {
  const { rankLine } = await import('../src/rank.js');
  const line = rankLine([
    { date: '2026-12-14', keyword: 'a', web: 38 }, { date: '2026-12-14', keyword: 'b', web: null },
    { date: '2026-12-21', keyword: 'a', web: 20 }, { date: '2026-12-21', keyword: 'b', web: null }, { date: '2026-12-21', keyword: 'c', web: 5 },
  ]);
  assert.match(line, /3 keywords\): top 3: 0 \(\+0\), top 10: 1 \(\+0\), top 50: 2 \(\+0\)/);
  assert.match(line, /2 keyword\(s\) also checked on 2026-12-14, 1 checked for the first time/);
  assert.match(line, /"a" 38 -> 20/);
});
