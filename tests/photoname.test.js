import { test } from 'node:test';
import assert from 'node:assert/strict';
import { photoMeta, namePhotos, slugify } from '../src/photoname.js';

const biz = { name: 'American Express Packers and Movers', primary_keyword: 'packers and movers in Gurgaon', widget: { city: 'Gurgaon' } };

test('photoMeta: photo description + the post keyword, city added once', () => {
  assert.deepEqual(photoMeta(biz, { topic: 'sofa packing for house shifting' }, { alt: 'packing team wrapping a sofa' }),
    { alt: 'Packing team wrapping a sofa – sofa packing for house shifting in Gurgaon', file: 'sofa-packing-for-house-shifting-in-gurgaon' });
  assert.deepEqual(photoMeta(biz, { keyword: 'what affects house shifting cost in gurgaon' }, { alt: '' }),
    { alt: 'What affects house shifting cost in Gurgaon – American Express Packers and Movers', file: 'what-affects-house-shifting-cost-in-gurgaon' });
  assert.equal(photoMeta(biz, { topic: 'parking rules in sector 57 gurgaon' }).alt, 'Parking rules in Sector 57 Gurgaon – American Express Packers and Movers');
  assert.equal(photoMeta(biz, { topic: 'office shifting' }, { alt: 'loaded truck (3)' }).alt, 'Loaded truck – office shifting in Gurgaon');
  assert.equal(photoMeta(biz, { topic: 'office shifting' }, { alt: 'movers in gurgaon (3)' }).alt, 'Movers in Gurgaon – office shifting in Gurgaon');
  assert.equal(photoMeta(biz, { title: 'Moving before Diwali?' }).file, 'moving-before-diwali-in-gurgaon');
});

test('namePhotos: unique file per business, extension from the URL, posts without photo untouched', () => {
  const items = [
    { date: '2026-12-01', topic: 'office shifting', image: 'https://x/p/a.png' },
    { date: '2026-12-02', topic: 'office shifting', image: 'https://x/p/b.jpg' },
    { date: '2026-12-03', topic: 'office shifting', image: '' },
  ];
  namePhotos(biz, items, []);
  assert.equal(items[0].image_file, 'office-shifting-in-gurgaon.png');
  assert.equal(items[1].image_file, 'office-shifting-in-gurgaon-20261202.jpg');
  assert.equal(items[2].image_file, undefined);
  assert.equal(slugify('Café & Co. — Sector 57'), 'cafe-co-sector-57');
});

test('photoMeta: an upload named like a keyword is not used as the description', async () => {
  const b = { ...biz, primary_keyword: 'best packers in Gurgaon', secondary_keyword: 'movers in Gurgaon' };
  assert.equal(photoMeta(b, { topic: 'sofa packing' }, { alt: 'BEST PACKERS IN GURUGRAM' }).alt, 'Sofa packing in Gurgaon – American Express Packers and Movers');
  assert.equal(photoMeta(b, { topic: 'sofa packing' }, { alt: 'crew wrapping a wardrobe' }).alt, 'Crew wrapping a wardrobe – sofa packing in Gurgaon');
});

test('fillPhotos: empty posts get pool photos in date order, kept on the next sync, offers left alone', async () => {
  const { fillPhotos } = await import('../src/photoname.js');
  const photos = [{ id: 'a', url: 'ua' }, { id: 'b', url: 'ub' }];
  const posts = [{ id: 'x2', date: '2026-12-02', image: '' }, { id: 'x1', date: '2026-12-01', image: '' }, { id: 'o', date: '2026-12-03', image: '', type: 'offer' }];
  assert.equal(fillPhotos(posts, photos), 2);
  assert.equal(posts.find(p => p.id === 'x1').image, 'ub'); // newest upload first
  assert.equal(posts.find(p => p.id === 'x2').image, 'ua');
  assert.equal(posts.find(p => p.id === 'o').image, '');
  const again = [{ id: 'x1', date: '2026-12-01', image: '' }];
  fillPhotos(again, [...photos, { id: 'c', url: 'uc' }], [], posts);
  assert.equal(again[0].image, 'ub'); // same photo as before, not the new upload
});
