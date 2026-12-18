import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createVerify } from 'node:crypto';
import { serviceJwt, propertyFor, gscMarkdown } from '../src/gsc.js';

test('service account JWT is RS256-signed with the right claims', () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwt = serviceJwt({ client_email: 'a@b.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) }, 1000);
  const [h, c, s] = jwt.split('.');
  const claim = JSON.parse(Buffer.from(c, 'base64url'));
  assert.equal(claim.iss, 'a@b.iam.gserviceaccount.com');
  assert.equal(claim.exp, 4600);
  assert.match(claim.scope, /webmasters\.readonly/);
  const v = createVerify('RSA-SHA256'); v.update(`${h}.${c}`);
  assert.ok(v.verify(publicKey, Buffer.from(s, 'base64url')));
});

test('property: domain property first, else URL prefix; unverified ignored', () => {
  const e = [{ siteUrl: 'https://www.storagewale.com/', permissionLevel: 'siteRestrictedUser' }, { siteUrl: 'sc-domain:x.in', permissionLevel: 'siteUnverifiedUser' }, { siteUrl: 'https://x.in/', permissionLevel: 'siteFullUser' }];
  assert.equal(propertyFor(e, 'storagewale.com'), 'https://www.storagewale.com/');
  assert.equal(propertyFor(e, 'x.in'), 'https://x.in/');
  assert.equal(propertyFor(e, 'y.in'), '');
});

test('report lists position 8-20 queries as quick wins and pages not indexed', () => {
  const md = gscMarkdown({ label: 'x.in', property: 'sc-domain:x.in', from: 'a', to: 'b', totals: { clicks: 5, impressions: 100, position: 14 },
    queries: [{ keys: ['packers sector 56'], clicks: 1, impressions: 40, ctr: 0.025, position: 11.2 }, { keys: ['far'], clicks: 0, impressions: 9, ctr: 0, position: 45 }],
    pages: [{ keys: ['https://x.in/a/'], clicks: 1, impressions: 40, position: 11 }],
    inspected: [{ url: 'https://x.in/a/', verdict: 'PASS' }, { url: 'https://x.in/b/', verdict: 'NEUTRAL', coverageState: 'Discovered - currently not indexed' }] });
  assert.match(md, /\| packers sector 56 \| 40 \| 1 \| 11\.2 \|/);
  assert.doesNotMatch(md.split('## Top queries')[0], /\| far \|/);
  assert.match(md, /1 of 2 sitemap pages indexed/);
  assert.match(md, /Discovered - currently not indexed/);
});

test('web app client sends the token and action, and surfaces errors', async () => {
  const { webAppClient } = await import('../src/gsc.js');
  const sent = [];
  const fake = async (url, opt) => { const b = JSON.parse(opt.body); sent.push(b); return { status: 200, json: async () => (b.action === 'gsc-sites' ? { ok: true, sites: [{ siteUrl: 'sc-domain:x.in' }] } : { ok: false, error: '403 no access' }) }; };
  const c = webAppClient('https://w', 'T', fake);
  assert.deepEqual(await c.sites(), [{ siteUrl: 'sc-domain:x.in' }]);
  assert.equal(sent[0].token, 'T');
  await assert.rejects(c.query('sc-domain:x.in', {}), /403 no access/);
});

test('keyword plan: groups the same intent, keeps different places apart, picks the action', async () => {
  const { keywordPlan, sameIntent, blogIdeas } = await import('../src/gscplan.js');
  assert.ok(sameIntent('bilty meaning', 'bilti meaning'));
  assert.ok(!sameIntent('packers and movers gurgaon', 'corporate relocation in faridabad'));
  const rows = [
    { q: 'packers and movers sector 57 gurgaon', page: 'https://x.in/packers-and-movers-sector-57-gurgaon/', c: 0, i: 7, p: 8.7 },
    { q: 'bilty meaning', page: 'https://x.in/documents/', c: 0, i: 5, p: 46 },
    { q: 'bilti meaning', page: 'https://x.in/documents/', c: 0, i: 4, p: 63 },
    { q: 'factory relocation services in gurgaon', page: 'https://x.in/', c: 0, i: 28, p: 67 },
    { q: 'corporate relocation in gurgaon', page: 'https://x.in/corporate-relocation-services-gurgaon/', c: 0, i: 6, p: 50 },
    { q: 'courier from gurgaon to mumbai', page: 'https://x.in/', c: 0, i: 9, p: 50 },
  ];
  const t = keywordPlan(rows);
  const by = Object.fromEntries(t.map(x => [x.topic, x]));
  assert.equal(by['packers and movers sector 57 gurgaon'].action, 'quick-win');
  assert.equal(by['bilty meaning'].impressions, 9);
  assert.equal(by['bilty meaning'].kind, 'blog');
  assert.equal(by['factory relocation services in gurgaon'].action, 'new-page');
  assert.equal(by['corporate relocation in gurgaon'].action, 'deepen');
  assert.ok(!by['courier from gurgaon to mumbai']);
  assert.deepEqual(blogIdeas(t), ['bilty meaning']);
});

test('blog prompt offers Search Console ideas, minus area names and topics that have a blog', async () => {
  const { searchIdeas } = await import('../src/blogs.js');
  const out = searchIdeas(['bilty meaning', 'packers in palam vihar', 'office move over weekend'], new Map([['palam vihar', 1]]), ['Weekend office move plan (keyword: office move over weekend)']);
  assert.equal(out.length, 1);
  assert.match(out[0], /"bilty meaning"/);
  assert.doesNotMatch(out[0], /palam|weekend/);
});
