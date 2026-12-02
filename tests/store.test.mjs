import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, normalizeShop, isShopReady, StoreError, defaultShipped, versionOf } from '../lib/store.mjs';
import { demoShops } from '../lib/seed.mjs';

const memory = (initial = {}) => {
  const m = new Map(Object.entries(initial));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m };
};
const baseShop = () => ({ slug: 'x', name: 'X', whatsapp: '919876543210', items: [{ id: 'a', name: { en: 'Cake' }, variants: [{ id: 'v', label: { en: '1 kg' }, price: 500 }] }] });

test('fresh storage: demo shops are seeded and readable', async () => {
  const st = memory();
  const store = createStore(st);
  const shop = await store.getShopBySlug('sweet-bakery');
  assert.equal(shop.name, 'Sweet Bakery');
  assert.equal(shop.items.length, 5);
  assert.equal(shop.demo, true);
  assert.equal(JSON.parse(st.getItem('mangaiye:seedVersion')), versionOf(defaultShipped));
  assert.ok(JSON.parse(st.getItem('mangaiye:shops'))['tiffin-house']);
});

test('legacy browser data is copied to the Mangaiye storage keys', async () => {
  const st = memory({ 'orderji:shops': JSON.stringify({ 'my-shop': baseShop() }) });
  const shop = await createStore(st, { seed: false }).getShopBySlug('my-shop');
  assert.equal(shop.name, 'X');
  assert.equal(st.getItem('mangaiye:shops'), st.getItem('orderji:shops'));
});

test('unknown shop returns null', async () => {
  assert.equal(await createStore(memory()).getShopBySlug('nope'), null);
});

test('stored data is what the page reads (edits show up)', async () => {
  const st = memory();
  await createStore(st).getShopBySlug('sweet-bakery');
  const shops = JSON.parse(st.getItem('mangaiye:shops'));
  shops['sweet-bakery'].items[0].variants[1].price = 1300;
  st.setItem('mangaiye:shops', JSON.stringify(shops));
  const shop = await createStore(st).getShopBySlug('sweet-bakery');
  assert.equal(shop.items[0].variants[1].price, 1300);
});

test('new seed version refreshes demo shops but keeps other shops', async () => {
  const mine = { ...baseShop(), slug: 'my-shop' };
  const st = memory({
    'mangaiye:seedVersion': '0',
    'mangaiye:shops': JSON.stringify({ 'my-shop': mine, 'sweet-bakery': { ...demoShops[0], name: 'Old name' } }),
  });
  const store = createStore(st);
  assert.equal((await store.getShopBySlug('sweet-bakery')).name, 'Sweet Bakery');
  assert.equal((await store.getShopBySlug('my-shop')).name, 'X');
});

test('corrupted storage does not crash and demos still load', async () => {
  const st = memory({ 'mangaiye:shops': '{not json', 'mangaiye:seedVersion': 'banana' });
  const shop = await createStore(st).getShopBySlug('tiffin-house');
  assert.equal(shop.name, 'Maa Ka Tiffin');
});

test('blocked storage (writes throw) still serves demo shops', async () => {
  const blocked = { getItem: () => null, setItem: () => { throw new Error('denied'); }, removeItem: () => {} };
  assert.equal((await createStore(blocked).getShopBySlug('sweet-bakery')).name, 'Sweet Bakery');
});

test('a damaged stored shop is treated as missing, not a crash', async () => {
  const st = memory({ 'mangaiye:seedVersion': JSON.stringify(versionOf(defaultShipped)), 'mangaiye:shops': JSON.stringify({ ...Object.fromEntries(demoShops.map((d) => [d.slug, d])), broken: { slug: 'broken', name: '' } }) });
  assert.equal(await createStore(st).getShopBySlug('broken'), null);
});

test('normalizeShop cleans values', () => {
  const s = normalizeShop({ ...baseShop(), whatsapp: '+91 98765-43210', themeColor: 'red', deliveryFee: -5, minOrder: '250.4',
    items: [{ name: { en: ' Cake ' }, image: 'http://evil/x.png', variants: [{ label: {}, price: '-3' }] }] });
  assert.equal(s.whatsapp, '919876543210');
  assert.equal(s.themeColor, '#2F4BA0');
  assert.equal(s.deliveryFee, 0);
  assert.equal(s.minOrder, 250);
  assert.equal(s.items[0].name.en, 'Cake');
  assert.equal(s.items[0].image, '');
  assert.equal(s.items[0].variants[0].label.en, 'Regular');
  assert.equal(s.items[0].variants[0].price, 0);
  assert.ok(s.items[0].id && s.items[0].variants[0].id);
});

test('normalizeShop keeps real photo data URLs', () => {
  const img = 'data:image/png;base64,AAAA';
  assert.equal(normalizeShop({ ...baseShop(), items: [{ ...baseShop().items[0], image: img }] }).items[0].image, img);
});

test('normalizeShop rejects bad input with readable messages', () => {
  const err = (fn, code) => assert.throws(fn, (e) => e instanceof StoreError && e.code === code);
  err(() => normalizeShop({ ...baseShop(), name: '  ' }), 'invalid_name');
  err(() => normalizeShop({ ...baseShop(), whatsapp: '12345' }), 'invalid_whatsapp');
  err(() => normalizeShop({ ...baseShop(), whatsapp: '1'.repeat(16) }), 'invalid_whatsapp');
  err(() => normalizeShop({ ...baseShop(), items: [{ name: {}, variants: [{ price: 1 }] }] }), 'invalid_item');
  err(() => normalizeShop({ ...baseShop(), items: [{ name: { en: 'Cake' }, variants: [] }] }), 'invalid_item');
  err(() => normalizeShop(null), 'invalid_shop');
});

test('isShopReady needs a WhatsApp number and an available item', () => {
  assert.equal(isShopReady(normalizeShop(baseShop())), true);
  assert.equal(isShopReady(normalizeShop({ ...baseShop(), whatsapp: '' })), false);
  assert.equal(isShopReady(normalizeShop({ ...baseShop(), items: [] })), false);
  assert.equal(isShopReady(normalizeShop({ ...baseShop(), items: [{ ...baseShop().items[0], available: false }] })), false);
});

const clientShop = (price = 500) => ({ slug: 'ritas-cakes', name: "Rita's Cakes", whatsapp: '919876543210',
  items: [{ id: 'cake', name: { en: 'Cake' }, variants: [{ id: 'kg', label: { en: '1 kg' }, price }] }] });

test('a client shop shipped with the site is readable on a fresh browser', async () => {
  const shop = await createStore(memory(), { shipped: [...demoShops, clientShop()] }).getShopBySlug('ritas-cakes');
  assert.equal(shop.name, "Rita's Cakes");
  assert.equal(shop.demo, false);
});

test('changing a client shop refreshes browsers that already visited', async () => {
  const st = memory();
  assert.equal((await createStore(st, { shipped: [clientShop(500)] }).getShopBySlug('ritas-cakes')).items[0].variants[0].price, 500);
  assert.equal((await createStore(st, { shipped: [clientShop(550)] }).getShopBySlug('ritas-cakes')).items[0].variants[0].price, 550);
});

test('a shop deleted from the site disappears from browsers that had it; other shops stay', async () => {
  const st = memory();
  await createStore(st, { shipped: [clientShop(), ...demoShops] }).getShopBySlug('ritas-cakes');
  const shops = JSON.parse(st.getItem('mangaiye:shops'));
  shops['own-shop'] = { ...clientShop(), slug: 'own-shop', name: 'Not shipped' };   // e.g. created later by an owner
  st.setItem('mangaiye:shops', JSON.stringify(shops));
  const after = createStore(st, { shipped: demoShops });
  assert.equal(await after.getShopBySlug('ritas-cakes'), null);
  assert.equal((await after.getShopBySlug('own-shop')).name, 'Not shipped');
  assert.equal((await after.getShopBySlug('sweet-bakery')).name, 'Sweet Bakery');
});

test('versionOf changes when content changes and not otherwise', () => {
  assert.equal(versionOf([clientShop(500)]), versionOf([clientShop(500)]));
  assert.notEqual(versionOf([clientShop(500)]), versionOf([clientShop(501)]));
});
