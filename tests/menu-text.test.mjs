import test from 'node:test';
import assert from 'node:assert/strict';
import { parseShopText, parsePrice, bilingual, normalizeWhatsappNumber, ParseError } from '../lib/menu-text.mjs';

const FULL = `
# a note
name: Rita's Cakes
whatsapp: 98765 43210
language: hi
tagline: Fresh cakes baked to order / ऑर्डर पर बने ताज़े केक
delivery: 40
minimum: ₹300
color: #C2410C
custom: Message on cake / केक पर संदेश

Chocolate Cake / चॉकलेट केक | 500 g / 500 ग्राम = 650 | 1 kg / 1 किलो = 1,200 -- Rich dark chocolate / गहरी चॉकलेट
Brownies | box of 4 = 200
!Cupcakes | box of 6 = Rs. 280
Chai | 75/-
`;

test('parses a full shop file', () => {
  const { shop, warnings } = parseShopText(FULL, 'ritas-cakes');
  assert.equal(shop.slug, 'ritas-cakes');
  assert.equal(shop.name, "Rita's Cakes");
  assert.equal(shop.whatsapp, '919876543210');
  assert.equal(shop.messageLang, 'hi');
  assert.deepEqual(shop.tagline, { en: 'Fresh cakes baked to order', hi: 'ऑर्डर पर बने ताज़े केक' });
  assert.equal(shop.deliveryFee, 40);
  assert.equal(shop.minOrder, 300);
  assert.equal(shop.themeColor, '#C2410C');
  assert.deepEqual(shop.customField, { enabled: true, label: { en: 'Message on cake', hi: 'केक पर संदेश' } });
  assert.equal(shop.items.length, 4);
  const [cake, brownies, cupcakes, chai] = shop.items;
  assert.deepEqual(cake.name, { en: 'Chocolate Cake', hi: 'चॉकलेट केक' });
  assert.deepEqual(cake.variants.map((v) => v.price), [650, 1200]);
  assert.deepEqual(cake.variants[1].label, { en: '1 kg', hi: '1 किलो' });
  assert.deepEqual(cake.desc, { en: 'Rich dark chocolate', hi: 'गहरी चॉकलेट' });
  assert.equal(brownies.variants[0].price, 200);
  assert.equal(cupcakes.available, false);
  assert.equal(cupcakes.variants[0].price, 280);
  assert.equal(chai.variants[0].label.en, 'Regular');
  assert.equal(chai.variants[0].price, 75);
  assert.ok(warnings.some((w) => /Hindi name/.test(w.message)), 'warns that some items lack Hindi names');
});

test('minimal file works and defaults are sensible', () => {
  const { shop } = parseShopText('name: Tea Stall\nwhatsapp: 9876543210\nChai | 10', 'tea-stall');
  assert.equal(shop.messageLang, 'en');
  assert.equal(shop.deliveryFee, 0);
  assert.equal(shop.acceptingOrders, true);
  assert.equal(shop.customField.enabled, false);
  assert.equal(shop.themeColor, '#2F4BA0');
});

test('WhatsApp numbers are cleaned up', () => {
  const n = normalizeWhatsappNumber;
  assert.equal(n('98765 43210'), '919876543210');
  assert.equal(n('+91 98765-43210'), '919876543210');
  assert.equal(n('919876543210'), '919876543210');          // already has the country code
  assert.equal(n('098765 43210'), '919876543210');          // leading 0 dropped
  assert.equal(n('0091 9876543210'), '919876543210');
  assert.equal(n('9198765432'), '919198765432');            // a 10-digit Indian number that happens to start with 91
  assert.equal(n('+971 50 123 4567'), '971501234567');      // + means international: never prefixed
  assert.equal(n('050 123 4567', '971'), '971501234567');   // UAE with trunk 0 and country header
  assert.equal(n('50 123 4567', '971'), '971501234567');
  assert.equal(n('+65 9123 4567'), '6591234567');           // Singapore: only + keeps it from getting 91
  assert.equal(n('4155552671', '1'), '14155552671');
  assert.throws(() => n('12345'), ParseError);
  assert.throws(() => n('+1' + '2'.repeat(15)), ParseError);
  assert.throws(() => n('abc'), ParseError);
});

test('prices accept common ways of writing them', () => {
  for (const [raw, n] of [['650', 650], ['₹650', 650], ['Rs. 650', 650], ['rs650', 650], ['1,200', 1200], ['650/-', 650], [' 99.5 ', 99.5]]) assert.equal(parsePrice(raw), n, raw);
  for (const bad of ['', 'abc', '6 5', '-5', '12x']) assert.throws(() => parsePrice(bad, 3), ParseError, bad);
});

test('English and Hindi are told apart by script, in either order', () => {
  assert.deepEqual(bilingual('Cake / केक'), { en: 'Cake', hi: 'केक' });
  assert.deepEqual(bilingual('केक / Cake'), { en: 'Cake', hi: 'केक' });
  assert.deepEqual(bilingual('Cake'), { en: 'Cake', hi: '' });
  assert.deepEqual(bilingual('केक'), { en: '', hi: 'केक' });
  assert.deepEqual(bilingual('1/2 kg'), { en: '1/2 kg', hi: '' });
  assert.throws(() => bilingual('a / b / c'), ParseError);
});

const err = (text, pattern, line) => assert.throws(() => parseShopText(text, 's'), (e) => e instanceof ParseError && pattern.test(e.message) && (line === undefined || e.line === line), text);

test('mistakes get clear messages with line numbers', () => {
  err('whatsapp: 9876543210', /Add a name line/);
  err('name: X', /Add a whatsapp line/);
  err('name: X\nwhatsap: 9876543210', /Unknown setting "whatsap".*Did you mean "whatsapp"/, 2);
  err('name: X\nwhatsapp: 9876543210\nhello there', /Cannot read "hello there"/, 3);
  err('name: X\nname: Y\nwhatsapp: 9876543210', /written twice \(first on line 1\)/, 2);
  err('name: X\nwhatsapp: 123', /does not look like a WhatsApp number/, 2);
  err('name: X\nwhatsapp: 9876543210\nlanguage: french', /must be "en"/, 3);
  err('name: X\nwhatsapp: 9876543210\ncolor: red', /color must look like/, 3);
  err('name: X\nwhatsapp: 9876543210\npaused: maybe', /paused must be/, 3);
  err('name: X\nwhatsapp: 9876543210\ndelivery: lots', /not a price/, 3);
  err('name: X\nwhatsapp: 9876543210\nCake | 1 kg = five hundred', /not a price for "Cake"/, 3);
  err('name: X\nwhatsapp: 9876543210\nCake |', /needs a price/, 3);
  err('name: X\nwhatsapp: 9876543210\nCake | 500 g = 300 | 650', /needs a size label/, 3);
  err('name: X\nwhatsapp: 9876543210\n | 100', /no name/, 3);
});

test('warnings: zero price, duplicates, empty menu', () => {
  const w = parseShopText('name: X\nwhatsapp: 9876543210\nCake | 0\nCake | 50', 'x').warnings.map((x) => x.message);
  assert.ok(w.some((m) => /price of "Cake" is 0/.test(m)));
  assert.ok(w.some((m) => /appears more than once/.test(m)));
  assert.ok(parseShopText('name: X\nwhatsapp: 9876543210', 'x').warnings.some((x) => /no menu items/.test(x.message)));
});

test('ids are unique and stable; Hindi-only names get a position id', () => {
  const { shop } = parseShopText('name: X\nwhatsapp: 9876543210\nCake | 100\nCake | 200\nकेक | 300 | ', 'x');
  assert.deepEqual(shop.items.map((i) => i.id), ['cake', 'cake-2', 'item-3']);
});

test('windows line endings, BOM, tabs and blank lines are fine', () => {
  const { shop } = parseShopText('﻿name: X\r\n\r\nwhatsapp:\t9876543210\r\nCake\t|\t1 kg = 100\r\n', 'x');
  assert.equal(shop.items[0].variants[0].price, 100);
});

test('paused yes stops orders', () => {
  assert.equal(parseShopText('name: X\nwhatsapp: 9876543210\npaused: yes', 'x').shop.acceptingOrders, false);
});
