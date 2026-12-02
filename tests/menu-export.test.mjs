import test from 'node:test';
import assert from 'node:assert/strict';
import { exportShopText } from '../lib/menu-export.mjs';
import { parseShopText } from '../lib/menu-text.mjs';
import { demoShops } from '../lib/seed.mjs';

test('downloaded menu file can be parsed and preserves shop settings and menu', () => {
  const original = { ...demoShops[0], slug: 'sweet-bakery' };
  const { shop } = parseShopText(exportShopText(original), original.slug);
  assert.equal(shop.name, original.name);
  assert.equal(shop.whatsapp, original.whatsapp);
  assert.equal(shop.deliveryFee, original.deliveryFee);
  assert.equal(shop.minOrder, original.minOrder);
  assert.equal(shop.customField.enabled, original.customField.enabled);
  assert.equal(shop.items.length, original.items.length);
  assert.equal(shop.items[0].name.en, original.items[0].name.en);
  assert.equal(shop.items[0].variants[1].price, original.items[0].variants[1].price);
});

test('downloaded menu file keeps sold-out state and bilingual labels', () => {
  const original = {
    name: 'Shop', whatsapp: '919876543210', messageLang: 'hi', currency: '₹',
    themeColor: '#c2410c', deliveryFee: 0, minOrder: 0, acceptingOrders: true,
    tagline: { en: 'Fresh food', hi: 'ताज़ा खाना' },
    customField: { enabled: false, label: { en: '', hi: '' } },
    items: [{
      name: { en: 'Cake', hi: 'केक' }, desc: { en: '', hi: '' }, available: false,
      variants: [{ label: { en: '1 kg', hi: '1 किलो' }, price: 500 }],
    }],
  };
  const { shop } = parseShopText(exportShopText(original), 'shop');
  assert.equal(shop.items[0].available, false);
  assert.deepEqual(shop.items[0].name, original.items[0].name);
  assert.deepEqual(shop.items[0].variants[0].label, original.items[0].variants[0].label);
});

test('menu download reports unsupported separators instead of producing a broken file', () => {
  const shop = {
    ...demoShops[0],
    items: [{ ...demoShops[0].items[0], name: { en: 'Cake | pastry', hi: '' } }],
  };
  assert.throws(() => exportShopText(shop), /separator/);
});
