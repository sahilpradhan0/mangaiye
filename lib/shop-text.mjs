// The reverse of menu-text.mjs: turns a shop into the plain-text file format used in clients/.
// Whatever this writes, parseShopText reads back to the same shop (apart from emojis and photos,
// which the text format does not carry).
import { cleanDigits } from './shop-model.mjs';

const oneLine = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
// Inside a setting value only " / " has a meaning (it separates English from Hindi).
const setting = (s) => oneLine(s).replace(/\s\/\s/g, ' - ');
// Inside a menu line the separators are " | ", "=", " -- ", " / " and a leading "!" or "#".
const item = (s) => setting(s).replace(/\|/g, '-').replace(/=/g, '-').replace(/\s--\s/g, ' - ').replace(/^[!#\s]+/, '');

const pair = (o, clean) => {
  const en = clean(o?.en), hi = clean(o?.hi);
  return en && hi ? `${en} / ${hi}` : en || hi;
};

function variantText(v, single) {
  const label = pair(v.label, item);
  const price = Math.round(Number(v.price) || 0);
  if (single && (!label || (oneLine(v.label?.en) === 'Regular' && !oneLine(v.label?.hi)))) return String(price);
  return `${label || 'Regular'} = ${price}`;
}

export function shopToText(shop) {
  const lines = [`# Menu file for ${oneLine(shop.name)}. Save it in the clients folder as ${shop.slug || 'shop-name'}.txt`, ''];
  lines.push(`name: ${oneLine(shop.name)}`);
  const tagline = pair(shop.tagline, setting);
  if (tagline) lines.push(`tagline: ${tagline}`);
  const digits = cleanDigits(shop.whatsapp);
  lines.push(`whatsapp: ${digits ? '+' + digits : ''}`); // a leading + keeps the number as written
  if (shop.messageLang === 'hi') lines.push('language: hi');
  if (shop.deliveryFee > 0) lines.push(`delivery: ${Math.round(shop.deliveryFee)}`);
  if (shop.minOrder > 0) lines.push(`minimum: ${Math.round(shop.minOrder)}`);
  if (/^#[0-9a-f]{6}$/i.test(shop.themeColor || '')) lines.push(`color: ${shop.themeColor}`);
  if (shop.customField?.enabled) lines.push(`custom: ${pair(shop.customField.label, setting) || 'Special request'}`);
  if (shop.acceptingOrders === false) lines.push('paused: yes');
  if (shop.currency && shop.currency !== '₹') lines.push(`currency: ${oneLine(shop.currency)}`);
  lines.push('');
  for (const it of shop.items || []) {
    const variants = it.variants || [];
    const parts = [`${it.available === false ? '!' : ''}${pair(it.name, item) || 'Item'}`, ...variants.map((v) => variantText(v, variants.length === 1))];
    const desc = pair(it.desc, item);
    lines.push(parts.join(' | ') + (desc ? ` -- ${desc}` : ''));
  }
  return lines.join('\n') + '\n';
}


// What the text file cannot carry, so the dashboard can tell the owner before they download it.
export function exportWarnings(shop) {
  const out = [];
  if (shop.image) out.push('The shop photo is not included in the file.');
  if ((shop.items || []).some((i) => i.image)) out.push('Item photos are not included in the file.');
  if ((shop.items || []).some((i) => i.emoji)) out.push('Item emojis are not included in the file.');
  return out;
}
