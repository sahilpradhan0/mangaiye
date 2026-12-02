// Pure helpers: build the order text and the wa.me link.
// No server, no API key, no Meta approval needed: this is the free "click to chat" link.

export function cleanNumber(raw) {
  // wa.me wants digits only, with country code, no "+" or spaces.
  return String(raw || '').replace(/\D/g, '');
}

export function formatMoney(amount, currency = '₹') {
  return `${currency}${Number(amount).toLocaleString('en-IN')}`;
}

// lines: [{ name, variantLabel?, qty, price }]
export function buildOrderMessage({ shopName, customerName, mode, address, note, customText, customLabel, lines, deliveryFee = 0, currency = '₹', labels }) {
  const L = labels;
  const subtotal = lines.reduce((sum, l) => sum + l.qty * l.price, 0);
  const fee = mode === 'delivery' ? deliveryFee : 0;
  const total = subtotal + fee;

  const out = [];
  out.push(`*${L.newOrder} - ${shopName}*`);
  out.push(`${L.name}: ${customerName}`);
  out.push(`${L.type}: ${mode === 'delivery' ? L.delivery : L.pickup}`);
  if (mode === 'delivery' && address) out.push(`${L.address}: ${address}`);
  out.push('------------------');
  for (const l of lines) {
    const label = l.variantLabel ? ` (${l.variantLabel})` : '';
    out.push(`${l.qty} x ${l.name}${label} = ${formatMoney(l.qty * l.price, currency)}`);
  }
  out.push('------------------');
  out.push(`${L.subtotal}: ${formatMoney(subtotal, currency)}`);
  if (mode === 'delivery' && deliveryFee > 0) out.push(`${L.deliveryFee}: ${formatMoney(fee, currency)}`);
  out.push(`*${L.total}: ${formatMoney(total, currency)}*`);
  if (customText) out.push(`${customLabel || L.cakeText}: ${customText}`);
  if (note) out.push(`${L.note}: ${note}`);

  return { text: out.join('\n'), subtotal, fee, total };
}

export function buildWhatsAppUrl(number, text) {
  return `https://wa.me/${cleanNumber(number)}?text=${encodeURIComponent(text)}`;
}
