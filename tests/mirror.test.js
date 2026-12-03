import { test } from 'node:test';
import assert from 'node:assert/strict';
import { outsideUrls, mirrorPath, applyMirror, RAW_BASE } from '../src/mirror.js';

const L = 'https://gcp.localo-user-content.com/user_content/x/abc';
const own = RAW_BASE + 'photos/offers/a.jpg';

test('finds only outside photo URLs', () => {
  const b = [{ posts: [{ image: L }, { image: own }, { image: '' }], photos: [{ url: L }], blogs: null }];
  assert.deepEqual(outsideUrls(b), [L]);
});

test('mirror path is stable and keeps the type', () => {
  assert.equal(mirrorPath(L, 'image/jpeg'), mirrorPath(L));
  assert.match(mirrorPath(L, 'image/png'), /^photos\/pool\/[0-9a-f]{16}\.png$/);
});

test('swaps mirrored URLs, leaves others', () => {
  const b = [{ posts: [{ image: L }, { image: own }], photos: [{ url: L }], blogs: [{ image: 'p01' }] }];
  assert.equal(applyMirror(b, { [L]: 'photos/pool/x.jpg' }), 2);
  assert.equal(b[0].posts[0].image, RAW_BASE + 'photos/pool/x.jpg');
  assert.equal(b[0].posts[1].image, own);
  assert.equal(b[0].photos[0].url, RAW_BASE + 'photos/pool/x.jpg');
  assert.equal(b[0].blogs[0].image, 'p01');
});
