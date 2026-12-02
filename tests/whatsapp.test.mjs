import test from 'node:test';
import assert from 'node:assert/strict';
import { buildOrderMessage, buildWhatsAppUrl, cleanNumber } from '../lib/whatsapp.mjs';

const labels = { newOrder: 'New Order', name: 'Name', type: 'Type', delivery: 'Delivery', pickup: 'Pickup',
  address: 'Address', subtotal: 'Subtotal', deliveryFee: 'Delivery charge', total: 'Total', cakeText: 'Message on cake', note: 'Note' };
const lines = [
  { name: 'Chocolate Truffle Cake', variantLabel: '1 kg', qty: 1, price: 1200 },
  { name: 'Fudge Brownies', variantLabel: 'Box of 4', qty: 2, price: 200 },
];

test('cleanNumber strips +, spaces and dashes', () => {
  assert.equal(cleanNumber('+91 98765-43210'), '919876543210');
});

test('delivery order adds fee and includes address, cake text, note', () => {
  const { text, subtotal, fee, total } = buildOrderMessage({
    shopName: 'Sweet Bakery', customerName: 'Asha', mode: 'delivery', address: '12 MG Road',
    note: 'Ring bell', customText: 'Happy Birthday Riya', lines, deliveryFee: 50, labels });
  assert.equal(subtotal, 1600);
  assert.equal(fee, 50);
  assert.equal(total, 1650);
  assert.match(text, /1 x Chocolate Truffle Cake \(1 kg\) = ₹1,200/);
  assert.match(text, /2 x Fudge Brownies \(Box of 4\) = ₹400/);
  assert.match(text, /\*Total: ₹1,650\*/);
  assert.match(text, /Address: 12 MG Road/);
  assert.match(text, /Message on cake: Happy Birthday Riya/);
});

test('pickup order has no fee and no address line', () => {
  const { text, total } = buildOrderMessage({
    shopName: 'Sweet Bakery', customerName: 'Asha', mode: 'pickup', address: 'ignored', lines, deliveryFee: 50, labels });
  assert.equal(total, 1600);
  assert.doesNotMatch(text, /Address:/);
  assert.doesNotMatch(text, /Delivery charge/);
});

test('URL round-trips special characters, Hindi text and newlines', () => {
  const text = 'नया ऑर्डर & more\n100% ok #1';
  const url = buildWhatsAppUrl('+91 99999 99999', text);
  assert.ok(url.startsWith('https://wa.me/919999999999?text='));
  assert.equal(decodeURIComponent(url.split('?text=')[1]), text);
  assert.ok(!url.includes('\n') && !url.includes(' '));
});

test('custom field uses the shop own label, falling back to the default label', () => {
  const base = { shopName: 'S', customerName: 'A', mode: 'pickup', lines, labels };
  assert.match(buildOrderMessage({ ...base, customText: 'Size 38', customLabel: 'Blouse size' }).text, /Blouse size: Size 38/);
  assert.match(buildOrderMessage({ ...base, customText: 'Hi' }).text, /Message on cake: Hi/);
});

test('empty custom text adds no line', () => {
  const { text } = buildOrderMessage({ shopName: 'S', customerName: 'A', mode: 'pickup', lines, labels, customText: '', customLabel: 'Message on cake' });
  assert.doesNotMatch(text, /Message on cake/);
});
