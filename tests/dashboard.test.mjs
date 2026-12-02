import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, StoreError } from '../lib/store.mjs';
import { demoShops } from '../lib/seed.mjs';
import { parseShopText } from '../lib/menu-text.mjs';
import { shopToText, exportWarnings } from '../lib/shop-text.mjs';
import { blankShop, blankItem, toDraft, validateDraft, uniqueSlug } from '../lib/shop-edit.mjs';
import { normalizeShop } from '../lib/shop-model.mjs';

const memory = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
let n = 0; const uid = () => `id${++n}`;

// Compare what matters (ids are generated, emojis/photos are not in the text format)
const essence = (s) => ({
  name: s.name, tagline: s.tagline, whatsapp: s.whatsapp, messageLang: s.messageLang, currency: s.currency, themeColor: s.themeColor,
  deliveryFee: s.deliveryFee, minOrder: s.minOrder, acceptingOrders: s.acceptingOrders,
  customField: s.customField.enabled ? s.customField : { enabled: false },
  items: s.items.map((i) => ({ name: i.name, desc: i.desc, available: i.available, variants: i.variants.map((v) => ({ label: v.label, price: v.price })) })),
});

test('shop -> text -> shop round-trips for both demo shops', () => {
  for (const d of demoShops) {
    const shop = normalizeShop({ ...d, whatsapp: '919876543210' }, uid);
    const back = normalizeShop(parseShopText(shopToText(shop), shop.slug).shop, uid);
    assert.deepEqual(essence(back), essence(shop), d.slug);
  }
});

test('round-trip survives awkward characters, paused shops, Hindi, odd numbers', () => {
  const shop = normalizeShop({
    slug: 'x', name: 'A | B = C', tagline: { en: 'Fresh / hot', hi: 'ताज़ा' }, whatsapp: '971501234567', messageLang: 'hi',
    currency: '$', themeColor: '#112233', deliveryFee: 25, minOrder: 100, acceptingOrders: false,
    customField: { enabled: true, label: { en: 'Note', hi: 'नोट' } },
    items: [
      { name: { en: '!Spicy | Hot = 2 -- x', hi: 'तीखा' }, desc: { en: 'a -- b', hi: '' }, available: false, variants: [{ label: { en: '', hi: '' }, price: 1200 }] },
      { name: { en: '', hi: 'चाय' }, variants: [{ label: { en: 'Small / S', hi: '' }, price: 10 }, { label: { en: 'Big', hi: 'बड़ा' }, price: 20 }] },
    ],
  }, uid);
  const text = shopToText(shop);
  const back = normalizeShop(parseShopText(text, 'x').shop, uid);
  assert.equal(back.whatsapp, '971501234567');
  assert.equal(back.items.length, 2);
  assert.equal(back.items[0].available, false);
  assert.equal(back.items[0].variants[0].price, 1200);
  assert.deepEqual(back.items[1].variants.map((v) => v.price), [10, 20]);
  assert.equal(back.acceptingOrders, false);
  assert.equal(back.messageLang, 'hi');
  assert.equal(back.currency, '$');
  assert.equal(back.deliveryFee, 25);
});

test('export warns about photos and emojis only when present', () => {
  assert.deepEqual(exportWarnings({ items: [{ name: { en: 'a' } }] }), []);
  assert.equal(exportWarnings({ items: [{ emoji: '🍰' }, { image: 'data:image/png;base64,xx' }] }).length, 2);
});

test('validateDraft: clear errors for the usual mistakes', () => {
  const d = blankShop(uid);
  let r = validateDraft(d, uid);
  assert.ok(r.errors.includes('Give the shop a name.'));
  assert.ok(r.errors.some((e) => /Item 1 needs a name/.test(e)));
  assert.ok(r.errors.some((e) => /Item 1: enter a price/.test(e)));
  d.name = 'Rita'; d.items[0].name.en = 'Cake'; d.items[0].variants[0].price = 'abc';
  r = validateDraft(d, uid);
  assert.ok(r.errors.some((e) => /"abc" is not a price/.test(e)));
  d.items[0].variants[0].price = '1,200'; d.whatsapp = '12';
  r = validateDraft(d, uid);
  assert.ok(r.errors.some((e) => /WhatsApp number/.test(e)));
  d.whatsapp = '98765 43210'; d.deliveryFee = 'free';
  assert.ok(validateDraft(d, uid).errors.some((e) => /delivery charge/.test(e)));
  d.deliveryFee = '40';
  r = validateDraft(d, uid);
  assert.deepEqual(r.errors, []);
  assert.equal(r.shop.whatsapp, '919876543210');
  assert.equal(r.shop.items[0].variants[0].price, 1200);
  assert.equal(r.shop.deliveryFee, 40);
});

test('validateDraft: several sizes each need a name; extra question needs a label; warnings', () => {
  const d = blankShop(uid); d.name = 'R'; d.items[0].name.en = 'Cake';
  d.items[0].variants = [{ id: 'a', label: { en: '', hi: '' }, price: '5' }, { id: 'b', label: { en: '1 kg', hi: '' }, price: '9' }];
  assert.ok(validateDraft(d, uid).errors.some((e) => /size 1 needs a name/.test(e)));
  d.items[0].variants[0].label.en = '500 g';
  d.customField.enabled = true;
  assert.ok(validateDraft(d, uid).errors.some((e) => /extra question/.test(e)));
  d.customField.enabled = false;
  const r = validateDraft(d, uid);
  assert.deepEqual(r.errors, []);
  assert.ok(r.warnings.some((w) => /WhatsApp number/.test(w)));
  d.whatsapp = '9876543210'; d.items[0].available = false;
  assert.ok(validateDraft(d, uid).warnings.some((w) => /at least one item is available/.test(w)));
});

test('toDraft keeps prices as text and numbers international', () => {
  const draft = toDraft(normalizeShop({ ...demoShops[0], whatsapp: '919876543210' }, uid));
  assert.equal(draft.whatsapp, '+919876543210');
  assert.equal(typeof draft.items[0].variants[0].price, 'string');
  assert.equal(draft.deliveryFee, '50');
  assert.deepEqual(validateDraft(draft, uid).errors, []);
});

test('uniqueSlug avoids taken addresses and handles Hindi-only names', () => {
  assert.equal(uniqueSlug("Priya's Cakes", []), 'priyas-cakes');
  assert.equal(uniqueSlug("Priya's Cakes", ['priyas-cakes']), 'priyas-cakes-2');
  assert.equal(uniqueSlug("Priya's Cakes", ['priyas-cakes', 'priyas-cakes-2']), 'priyas-cakes-3');
  assert.equal(uniqueSlug('चाय घर', []), 'shop');
});

test('store: list, create, edit, delete; edits are what the order page reads', async () => {
  const st = memory(); const store = createStore(st, { uid });
  const list = await store.listShops();
  assert.deepEqual(list.map((s) => s.slug).sort(), ['sweet-bakery', 'tiffin-house']);
  assert.ok(list.every((s) => s.shipped));

  const d = blankShop(uid); d.name = 'Rita'; d.slug = 'rita'; d.whatsapp = '919876543210';
  d.items[0].name.en = 'Cake'; d.items[0].variants[0].price = '500';
  const { shop } = validateDraft(d, uid);
  await store.saveShop(shop);
  assert.equal((await store.getShopBySlug('rita')).items[0].variants[0].price, 500);
  assert.equal((await store.listShops()).find((s) => s.slug === 'rita').shipped, false);

  d.items[0].variants[0].price = '550';
  await store.saveShop(validateDraft(d, uid).shop);
  assert.equal((await createStore(st, { uid }).getShopBySlug('rita')).items[0].variants[0].price, 550);

  await store.deleteShop('rita');
  assert.equal(await store.getShopBySlug('rita'), null);
});

test('store: built-in shops cannot be deleted; edits to them stay until the site changes', async () => {
  const st = memory(); const store = createStore(st, { uid });
  await assert.rejects(() => store.deleteShop('sweet-bakery'), (e) => e instanceof StoreError && e.code === 'shipped_shop');
  const shop = await store.getShopBySlug('sweet-bakery');
  shop.name = 'Edited Bakery';
  await store.saveShop(shop);
  assert.equal((await createStore(st, { uid }).getShopBySlug('sweet-bakery')).name, 'Edited Bakery');
  // a new site version replaces the shipped copy again
  const changed = demoShops.map((x) => (x.slug === 'sweet-bakery' ? { ...x, tagline: { en: 'new', hi: '' } } : x));
  assert.equal((await createStore(st, { uid, shipped: changed }).getShopBySlug('sweet-bakery')).name, 'Sweet Bakery');
});

test('store: saving rejects a bad link and bad data', async () => {
  const store = createStore(memory(), { uid });
  await assert.rejects(() => store.saveShop({ slug: 'Bad Slug!', name: 'X', items: [] }), (e) => e.code === 'invalid_slug');
  await assert.rejects(() => store.saveShop({ slug: 'ok', name: '', items: [] }), (e) => e.code === 'invalid_name');
});

test('store: new shops stay when the site is rebuilt with new shipped shops', async () => {
  const st = memory(); const s1 = createStore(st, { uid });
  const d = blankShop(uid); d.name = 'Mine'; d.slug = 'mine'; d.items[0].name.en = 'A'; d.items[0].variants[0].price = '5';
  await s1.saveShop(validateDraft(d, uid).shop);
  const s2 = createStore(st, { uid, shipped: demoShops.slice(0, 1) });
  assert.ok(await s2.getShopBySlug('mine'));
  assert.equal(blankItem(uid).available, true);
});
