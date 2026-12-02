// What a shop is, and how to check one. No storage or browser code here, so command-line tools can use it too.

export class StoreError extends Error {
  constructor(code, message) { super(message || code); this.code = code; }
}

const defaultUid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const cleanDigits = (v) => String(v || '').replace(/\D/g, '');

// A shop can take orders only once it has a WhatsApp number and something to sell.
export function isShopReady(shop) {
  return cleanDigits(shop.whatsapp).length >= 8 && shop.items.some((i) => i.available);
}

// Validate and clean a shop. Throws a StoreError whose message can be shown to the owner as-is.
export function normalizeShop(s, uid = defaultUid) {
  if (!s || typeof s !== 'object') throw new StoreError('invalid_shop', 'Shop data is missing');
  const num = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0; };
  const bi = (o) => ({ en: String(o?.en ?? '').trim(), hi: String(o?.hi ?? '').trim() });
  const name = String(s.name || '').trim();
  if (!name) throw new StoreError('invalid_name', 'Shop name is required');
  const whatsapp = cleanDigits(s.whatsapp);
  if (whatsapp && (whatsapp.length < 8 || whatsapp.length > 15)) {
    throw new StoreError('invalid_whatsapp', 'WhatsApp number needs the country code and 8 to 15 digits, for example 919876543210');
  }
  const items = (Array.isArray(s.items) ? s.items : []).map((it) => {
    const nm = bi(it?.name);
    if (!nm.en && !nm.hi) throw new StoreError('invalid_item', 'Every item needs a name');
    const variants = (Array.isArray(it.variants) ? it.variants : []).map((v) => {
      const label = bi(v?.label);
      return { id: String(v?.id || uid()), label: { en: label.en || (label.hi ? '' : 'Regular'), hi: label.hi }, price: num(v?.price) };
    });
    if (!variants.length) throw new StoreError('invalid_item', `"${nm.en || nm.hi}" needs at least one price`);
    return {
      id: String(it.id || uid()), name: nm, desc: bi(it.desc), variants,
      emoji: String(it.emoji || '').slice(0, 4),
      image: typeof it.image === 'string' && it.image.startsWith('data:image/') ? it.image : '',
      available: it.available !== false,
    };
  });
  return {
    slug: String(s.slug || ''), demo: s.demo === true, name,
    tagline: bi(s.tagline), whatsapp,
    messageLang: s.messageLang === 'hi' ? 'hi' : 'en',
    currency: String(s.currency || '₹').slice(0, 3),
    themeColor: /^#[0-9a-f]{6}$/i.test(s.themeColor) ? s.themeColor : '#2F4BA0',
    image: typeof s.image === 'string' && s.image.startsWith('data:image/') ? s.image : '',
    deliveryFee: num(s.deliveryFee), minOrder: num(s.minOrder),
    acceptingOrders: s.acceptingOrders !== false,
    customField: { enabled: !!s.customField?.enabled, label: bi(s.customField?.label) },
    items,
  };
}
