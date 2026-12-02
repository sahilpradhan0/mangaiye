import { pick } from './text.mjs';

function safeText(value, field) {
  const text = String(value || '').trim();
  if (/[\r\n|]/.test(text) || text.includes(' / ') || text.includes(' -- ')) {
    throw new Error(`${field} contains a separator that the client menu file format cannot represent`);
  }
  return text;
}

function bilingual(value, field) {
  const en = safeText(value?.en, field);
  const hi = safeText(value?.hi, field);
  if (en && hi) return `${en} / ${hi}`;
  return en || hi;
}

export function exportShopText(shop) {
  if (!shop.name?.trim()) throw new Error('Shop name is required before downloading the menu file');
  if (String(shop.whatsapp || '').replace(/\D/g, '').length < 8) {
    throw new Error('Add a valid WhatsApp number before downloading the menu file');
  }
  const lines = [
    `name: ${safeText(shop.name, 'Shop name')}`,
    `tagline: ${bilingual(shop.tagline, 'Shop tagline')}`,
    `whatsapp: ${safeText(shop.whatsapp, 'WhatsApp number')}`,
    `language: ${shop.messageLang}`,
    `currency: ${safeText(shop.currency, 'Currency')}`,
    `color: ${shop.themeColor}`,
    `delivery: ${shop.deliveryFee}`,
    `minimum: ${shop.minOrder}`,
    `paused: ${shop.acceptingOrders ? 'no' : 'yes'}`,
  ];
  if (shop.customField.enabled) lines.push(`custom: ${bilingual(shop.customField.label, 'Custom field label')}`);
  for (const item of shop.items) {
    const name = bilingual(item.name, 'Item name');
    if (!name) throw new Error('Every item needs an English or Hindi name before downloading the menu file');
    if (!item.variants.length) throw new Error(`"${name}" needs at least one size or price`);
    const desc = bilingual(item.desc, 'Item description');
    const variants = item.variants.map((variant) => {
      const label = bilingual(variant.label, 'Size label');
      return `${label ? `${label} = ` : ''}${variant.price}`;
    }).join(' | ');
    lines.push(`${item.available ? '' : '!'}${name} | ${variants}${desc ? ` -- ${desc}` : ''}`);
  }
  return `${lines.join('\n')}\n`;
}
