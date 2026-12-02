// Helpers for the dashboard's menu editor. Pure functions, no browser code, so they can be tested.
// The editor works on a "draft": the same shape as a shop, but numbers are kept as the text the
// owner typed, so a half-typed price never turns into 0 by accident.
import { parsePrice, normalizeWhatsappNumber, ParseError } from './menu-text.mjs';
import { normalizeShop, StoreError, cleanDigits } from './shop-model.mjs';
import { slugify } from './text.mjs';

export const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,60}$/;

const bi = () => ({ en: '', hi: '' });
export const blankVariant = (uid) => ({ id: uid(), label: bi(), price: '' });
export const blankItem = (uid) => ({ id: uid(), name: bi(), desc: bi(), emoji: '', image: '', available: true, variants: [blankVariant(uid)] });
export const blankShop = (uid) => ({
  slug: '', demo: false, name: '', tagline: bi(), whatsapp: '', messageLang: 'en', currency: '₹', themeColor: '#c2410c', image: '',
  deliveryFee: '', minOrder: '', acceptingOrders: true, customField: { enabled: false, label: bi() },
  items: [blankItem(uid)],
});

// Shop -> draft (numbers become text; the number is shown with a + so it is read back as international).
export function toDraft(shop) {
  const copy = JSON.parse(JSON.stringify(shop));
  return {
    ...copy,
    whatsapp: copy.whatsapp ? `+${cleanDigits(copy.whatsapp)}` : '',
    deliveryFee: copy.deliveryFee ? String(copy.deliveryFee) : '',
    minOrder: copy.minOrder ? String(copy.minOrder) : '',
    items: copy.items.map((it) => ({ ...it, variants: it.variants.map((v) => ({ ...v, price: String(v.price) })) })),
  };
}

// A web address for a new shop that nobody else is using.
export function uniqueSlug(name, taken) {
  const used = new Set(taken);
  const base = slugify(name, 'shop');
  let slug = base, n = 2;
  while (used.has(slug)) slug = `${base}-${n++}`;
  return slug;
}

// Checks a draft. `errors` stop the save; `warnings` are shown after it. When there are no errors,
// `shop` is the cleaned shop (numbers are numbers, the WhatsApp number is digits only).
export function validateDraft(draft, uid) {
  const errors = [], warnings = [];
  const money = (raw, what) => {
    const t = String(raw ?? '').trim();
    if (!t) return 0;
    try { return parsePrice(t, null, what); } catch (e) { errors.push(e.message); return 0; }
  };

  if (!String(draft.name || '').trim()) errors.push('Give the shop a name.');

  let whatsapp = '';
  if (String(draft.whatsapp || '').trim()) {
    try { whatsapp = normalizeWhatsappNumber(draft.whatsapp, '91'); } catch (e) { errors.push(e instanceof ParseError ? e.message : 'That WhatsApp number does not look right.'); }
  }
  const deliveryFee = money(draft.deliveryFee, 'the delivery charge');
  const minOrder = money(draft.minOrder, 'the minimum order');
  if (draft.customField?.enabled && !(draft.customField.label?.en || '').trim() && !(draft.customField.label?.hi || '').trim()) {
    errors.push('Name the extra question you ask customers (for example "Message on cake"), or switch it off.');
  }

  const items = (draft.items || []).map((it, i) => {
    const nm = (it.name?.en || '').trim() || (it.name?.hi || '').trim();
    const where = `Item ${i + 1}${nm ? ` (${nm})` : ''}`;
    if (!nm) errors.push(`${where} needs a name.`);
    const variants = it.variants || [];
    if (!variants.length) errors.push(`${where} needs a price.`);
    const outVariants = variants.map((v, j) => {
      const label = (v.label?.en || '').trim() || (v.label?.hi || '').trim();
      if (variants.length > 1 && !label) errors.push(`${where}: size ${j + 1} needs a name, like "500 g".`);
      const t = String(v.price ?? '').trim();
      let price = 0;
      if (!t) errors.push(`${where}: enter a price${variants.length > 1 ? ` for ${label || `size ${j + 1}`}` : ''}.`);
      else {
        try { price = parsePrice(t, null, `${where}`); } catch (e) { errors.push(e.message); }
        if (price === 0 && /^[\d,.]+$/.test(t)) warnings.push(`${where} is priced at 0.`);
      }
      return { ...v, price };
    });
    return { ...it, variants: outVariants };
  });

  if (!whatsapp) warnings.push('Customers cannot order until you add a WhatsApp number.');
  else if (!items.some((it) => it.available !== false)) warnings.push('Customers cannot order until at least one item is available.');

  if (errors.length) return { errors, warnings, shop: null };
  try {
    const shop = normalizeShop({ ...draft, whatsapp, deliveryFee, minOrder, items }, uid);
    return { errors, warnings, shop };
  } catch (e) {
    if (e instanceof StoreError) return { errors: [e.message], warnings, shop: null };
    throw e;
  }
}
// ---- half-finished items ----
const emptyText = (o) => !String(o?.en ?? '').trim() && !String(o?.hi ?? '').trim();

// What still has to be filled in before an item can be kept, as sentences for the owner.
export function itemProblems(it) {
  const out = [];
  const sizes = it.variants || [];
  if (emptyText(it.name)) out.push('Add a name.');
  if (!sizes.length || sizes.some((v) => !String(v.price ?? '').trim())) out.push(sizes.length > 1 ? 'Add a price for each size.' : 'Add a price.');
  if (sizes.length > 1 && sizes.some((v) => emptyText(v.label))) out.push('Give each size a name, like "500 g".');
  return out;
}
