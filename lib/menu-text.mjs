// Turns a plain-text shop file into a shop. Written for people who are not programmers:
// every mistake produces a message that says what is wrong, on which line, and how to fix it.
import { slugify } from './text.mjs';

export class ParseError extends Error {
  constructor(message, line) { super(line ? `line ${line}: ${message}` : message); this.line = line || null; }
}

const SETTINGS = ['name', 'tagline', 'whatsapp', 'country', 'language', 'delivery', 'minimum', 'color', 'custom', 'paused', 'currency'];
const isDevanagari = (s) => /[ऀ-ॿ]/.test(s);

function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
const closest = (word) => SETTINGS.find((s) => editDistance(word, s) <= 2);

// "Chocolate Cake / चॉकलेट केक" -> { en, hi }. The script of each part decides which is which.
export function bilingual(text, line) {
  const parts = String(text || '').split(/\s+\/\s+/).map((p) => p.trim()).filter(Boolean);
  if (parts.length > 2) throw new ParseError('Use only one " / " to separate the English from the Hindi', line);
  if (parts.length === 0) return { en: '', hi: '' };
  if (parts.length === 1) return isDevanagari(parts[0]) ? { en: '', hi: parts[0] } : { en: parts[0], hi: '' };
  const [a, b] = parts;
  return isDevanagari(a) && !isDevanagari(b) ? { en: b, hi: a } : { en: a, hi: b };
}

// Accepts 650, ₹650, Rs. 650, 1,200, 650/-
export function parsePrice(raw, line, what) {
  const m = String(raw).trim().match(/^(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(?:\/-|rs\.?)?$/i);
  if (!m) throw new ParseError(`"${String(raw).trim()}" is not a price${what ? ` for ${what}` : ''}. Write just the number, like 650`, line);
  return Number(m[1].replace(/,/g, ''));
}

// 98765 43210 -> 919876543210.
// A number written with a leading + (or 00) is taken as international and left alone.
// Otherwise it is a local number: a leading 0 is dropped, and up to 10 digits get the country code (default 91, India).
export function normalizeWhatsappNumber(raw, country = '91', line) {
  const text = String(raw || '').trim();
  const c = String(country || '').replace(/\D/g, '') || '91';
  let d = text.replace(/\D/g, '');
  if (text.startsWith('+')) { /* already international */ }
  else if (d.startsWith('00')) d = d.slice(2);
  else {
    if (d.startsWith('0')) d = d.slice(1);
    if (d.length <= 10) d = c + d;
  }
  if (d.length < 8 || d.length > 15) {
    throw new ParseError(`"${text}" does not look like a WhatsApp number. Write it like 98765 43210, or start with + for another country, like +971 50 123 4567`, line);
  }
  return d;
}

export function parseShopText(text, slug) {
  const lines = String(text).replace(/^﻿/, '').split(/\r?\n/);
  const settings = {}, settingLine = {}, rawItems = [];

  lines.forEach((raw, idx) => {
    const n = idx + 1, line = raw.trim();
    if (!line || line.startsWith('#')) return;
    const m = line.match(/^([A-Za-z]+)\s*:\s*(.*)$/);
    if (m && SETTINGS.includes(m[1].toLowerCase())) {
      const key = m[1].toLowerCase();
      if (key in settings) throw new ParseError(`"${key}" is written twice (first on line ${settingLine[key]})`, n);
      settings[key] = m[2].trim(); settingLine[key] = n;
      return;
    }
    if (!line.includes('|')) {
      const guess = m && closest(m[1].toLowerCase());
      if (m) throw new ParseError(`Unknown setting "${m[1]}".${guess ? ` Did you mean "${guess}"?` : ` Settings are: ${SETTINGS.join(', ')}`}`, n);
      throw new ParseError(`Cannot read "${line}". Settings look like "name: My Shop". Menu items look like "Cake | 1 kg = 500".`, n);
    }
    rawItems.push({ line, n });
  });

  if (!settings.name) throw new ParseError('Add a name line, for example "name: Rita\'s Cakes"');
  if (!settings.whatsapp) throw new ParseError('Add a whatsapp line, for example "whatsapp: 98765 43210"');

  const warnings = [];
  const langRaw = (settings.language || 'en').toLowerCase();
  const langMap = { en: 'en', english: 'en', hi: 'hi', hindi: 'hi' };
  if (!langMap[langRaw]) throw new ParseError('language must be "en" (English) or "hi" (Hindi)', settingLine.language);
  const messageLang = langMap[langRaw];

  const money = (key) => (settings[key] ? parsePrice(settings[key], settingLine[key], `"${key}"`) : 0);
  const deliveryFee = money('delivery'), minOrder = money('minimum');

  if (settings.color && !/^#[0-9a-f]{6}$/i.test(settings.color)) {
    throw new ParseError('color must look like #c2410c (a # and 6 letters or numbers)', settingLine.color);
  }
  let acceptingOrders = true;
  if (settings.paused) {
    const p = settings.paused.toLowerCase();
    if (['yes', 'true', '1'].includes(p)) acceptingOrders = false;
    else if (!['no', 'false', '0'].includes(p)) throw new ParseError('paused must be "yes" or "no"', settingLine.paused);
  }

  const usedIds = new Set();
  const unique = (base, set) => { let id = base, i = 2; while (set.has(id)) id = `${base}-${i++}`; set.add(id); return id; };
  const items = [];
  const seenNames = new Set();

  rawItems.forEach(({ line, n }, i) => {
    let body = line, desc = '';
    const di = body.search(/\s--\s/);
    if (di >= 0) { desc = body.slice(di).replace(/^\s--\s/, '').trim(); body = body.slice(0, di); }
    const parts = body.split('|').map((p) => p.trim());
    let namePart = parts.shift();
    let available = true;
    if (namePart.startsWith('!')) { available = false; namePart = namePart.slice(1).trim(); }
    if (!namePart) throw new ParseError('This item has no name', n);
    const sizeParts = parts.filter(Boolean);
    if (!sizeParts.length) throw new ParseError(`"${namePart}" needs a price, for example "${namePart} | 1 kg = 500"`, n);
    if (sizeParts.length > 1 && sizeParts.some((p) => !p.includes('='))) {
      throw new ParseError(`"${namePart}" has several prices, so each one needs a size label, like "1 kg = 500"`, n);
    }
    const name = bilingual(namePart, n);
    const usedV = new Set();
    const variants = sizeParts.map((p) => {
      const eq = p.lastIndexOf('=');
      const labelText = eq >= 0 ? p.slice(0, eq).trim() : '';
      const price = parsePrice(eq >= 0 ? p.slice(eq + 1) : p, n, `"${namePart}"`);
      const label = labelText ? bilingual(labelText, n) : { en: 'Regular', hi: '' };
      if (price === 0) warnings.push({ line: n, message: `the price of "${namePart}" is 0` });
      return { id: unique(slugify(label.en, 'size'), usedV), label, price };
    });
    const key = (name.en || name.hi).toLowerCase();
    if (seenNames.has(key)) warnings.push({ line: n, message: `"${namePart}" appears more than once` });
    seenNames.add(key);
    items.push({ id: unique(slugify(name.en, `item-${i + 1}`), usedIds), name, desc: bilingual(desc, n), variants, available, emoji: '' });
  });

  if (!items.length) warnings.push({ line: null, message: 'no menu items yet, so the page will say it is still setting up' });
  if (messageLang === 'hi') {
    const missing = items.filter((it) => !it.name.hi).length;
    if (missing) warnings.push({ line: null, message: `order messages are set to Hindi but ${missing} item${missing === 1 ? ' has' : 's have'} no Hindi name; those will appear in English` });
  }

  return {
    shop: {
      slug, name: settings.name,
      tagline: bilingual(settings.tagline, settingLine.tagline),
      whatsapp: normalizeWhatsappNumber(settings.whatsapp, settings.country, settingLine.whatsapp),
      messageLang, currency: settings.currency || '₹', themeColor: settings.color || '#2F4BA0',
      deliveryFee, minOrder, acceptingOrders,
      customField: settings.custom
        ? { enabled: true, label: bilingual(settings.custom, settingLine.custom) }
        : { enabled: false, label: { en: 'Special request', hi: 'विशेष अनुरोध' } },
      items,
    },
    warnings,
  };
}
