const escapeXml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

function wrapText(value, maxLength) {
  const words = String(value ?? '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    if (line && `${line} ${word}`.length > maxLength) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

function textLines(lines, x, y, className, lineHeight, anchor = '') {
  return `<text class="${className}" x="${x}" y="${y}"${anchor ? ` text-anchor="${anchor}"` : ''}>${lines
    .map(
      (line, index) =>
        `<tspan x="${x}" dy="${index === 0 ? 0 : lineHeight}">${escapeXml(line)}</tspan>`,
    )
    .join('')}</text>`;
}

const languagePair = (value) =>
  [value?.en, value?.hi].filter(Boolean).join(' · ');

function mixColors(color, background, amount) {
  const toChannels = (hex) =>
    [0, 2, 4].map((index) => parseInt(hex.slice(index + 1, index + 3), 16));
  const foreground = toChannels(color);
  const base = toChannels(background);
  return `#${foreground
    .map((channel, index) =>
      Math.round(channel * amount + base[index] * (1 - amount))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

function imageTile(item, x, y, size, index, accent, softAccent) {
  const clipId = `item-image-${index}`;
  if (item.image?.startsWith('data:image/')) {
    return `<defs><clipPath id="${clipId}"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="18"/></clipPath></defs><image href="${escapeXml(item.image)}" x="${x}" y="${y}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>`;
  }
  const label = item.emoji || [...(languagePair(item.name) || '?')][0] || '?';
  return `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="18" fill="${escapeXml(softAccent)}"/><text class="${item.emoji ? 'tile-emoji' : 'tile-initial'}" x="${x + size / 2}" y="${y + size / 2 + (item.emoji ? 17 : 22)}" text-anchor="middle" fill="${escapeXml(accent)}">${escapeXml(label)}</text>`;
}

function shopBadge(shop, initial, onAccent) {
  if (!shop.image?.startsWith('data:image/')) {
    return `<text class="brand-initial" x="88" y="81" text-anchor="middle" fill="${escapeXml(onAccent)}">${escapeXml(initial)}</text>`;
  }
  return `<defs><clipPath id="shop-image"><circle cx="88" cy="72" r="24"/></clipPath></defs><image href="${escapeXml(shop.image)}" x="64" y="48" width="48" height="48" preserveAspectRatio="xMidYMid slice" clip-path="url(#shop-image)"/>`;
}

function heroItemCircle(item, cx, cy, size, index, softAccent) {
  const radius = size / 2;
  const innerRadius = radius - 7;
  const imageId = `hero-item-image-${index}`;
  const content = item.image?.startsWith('data:image/')
    ? `<defs><clipPath id="${imageId}"><circle cx="${cx}" cy="${cy}" r="${innerRadius}"/></clipPath></defs><image href="${escapeXml(item.image)}" x="${cx - innerRadius}" y="${cy - innerRadius}" width="${innerRadius * 2}" height="${innerRadius * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${imageId})"/>`
    : `<circle cx="${cx}" cy="${cy}" r="${innerRadius}" fill="${escapeXml(softAccent)}"/><text class="${item.emoji ? 'hero-emoji' : 'hero-item-initial'}" x="${cx}" y="${cy + (item.emoji ? size * 0.13 : size * 0.15)}" text-anchor="middle">${escapeXml(item.emoji || [...(languagePair(item.name) || '?')][0] || '?')}</text>`;
  return `<g filter="url(#hero-item-shadow)"><circle cx="${cx}" cy="${cy}" r="${radius}" fill="#fffdf9"/>${content}</g>`;
}

export function shopToMenuSvg(shop) {
  const items = shop.items || [];
  const accent = /^#[0-9a-f]{6}$/i.test(shop.themeColor || '')
    ? shop.themeColor
    : '#c2410c';
  const paper = mixColors(accent, '#fbf6ec', 0.07);
  const softAccent = mixColors(accent, '#fffdf9', 0.14);
  const nameLines = wrapText(shop.name || 'Shop menu', 12);
  const tagline = languagePair(shop.tagline);
  const taglineLines = tagline ? wrapText(tagline, 44).slice(0, 2) : [];
  const acceptingOrders = shop.acceptingOrders !== false;
  const width = 1200;
  const padding = 54;
  const gap = 18;
  const columns = items.length > 6 ? 2 : 1;
  const cardWidth = (width - padding * 2 - gap * (columns - 1)) / columns;
  const nameY = 242;
  const taglineY = nameY + nameLines.length * 70 + 8;
  const factsY = taglineLines.length
    ? taglineY + taglineLines.length * 30 + 30
    : taglineY + 30;
  const headerHeight = Math.max(410, factsY + 36);
  const contentTop = headerHeight + 84;
  const cardData = items.map((item, index) => {
    const itemName = languagePair(item.name) || 'Menu item';
    const titleLines = wrapText(itemName, columns === 2 ? 24 : 38);
    const description = languagePair(item.desc);
    const descriptionLines = description
      ? wrapText(description, columns === 2 ? 38 : 70).slice(0, 2)
      : [];
    const variants = item.variants || [];
    const height = Math.max(
      148,
      32 +
        titleLines.length * 28 +
        descriptionLines.length * 21 +
        variants.length * 25 +
        22,
    );
    return { item, index, titleLines, descriptionLines, variants, height };
  });

  let nextY = contentTop;
  const cardMarkup = [];
  for (let index = 0; index < cardData.length; index += columns) {
    const row = cardData.slice(index, index + columns);
    const rowHeight = Math.max(...row.map((card) => card.height));
    row.forEach((card, column) => {
      const { item, titleLines, descriptionLines, variants } = card;
      const x = padding + column * (cardWidth + gap);
      const y = nextY;
      const tileSize = 104;
      const contentX = x + 136;
      const contentWidth = cardWidth - 160;
      let textY = y + 36;
      const titleSvg = textLines(titleLines, contentX, textY, 'item-title', 28);
      textY += titleLines.length * 28;
      const descriptionSvg = descriptionLines.length
        ? textLines(descriptionLines, contentX, textY + 1, 'item-description', 21)
        : '';
      textY += descriptionLines.length * 21 + 4;
      const variantSvg = variants
        .map((variant) => {
          const label =
            languagePair(variant.label) ||
            (variants.length === 1 ? '' : 'Regular');
          const price = `${shop.currency || '₹'}${Number(variant.price || 0).toLocaleString('en-IN')}`;
          const text = `<text class="variant" x="${contentX}" y="${textY}">${escapeXml(label)}</text><text class="price" x="${x + cardWidth - 18}" y="${textY}" text-anchor="end">${escapeXml(price)}</text>`;
          textY += 25;
          return text;
        })
        .join('');
      const tile = imageTile(
        item,
        x + 16,
        y + 20,
        tileSize,
        card.index,
        accent,
        softAccent,
      );
      const soldOut =
        item.available === false
          ? `<text class="sold-out" x="${x + cardWidth - 18}" y="${y + 22}" text-anchor="end">SOLD OUT</text>`
          : '';
      cardMarkup.push(
        `<g><rect x="${x}" y="${y}" width="${cardWidth}" height="${rowHeight}" rx="24" fill="#fffdf9" stroke="#2a1d17" stroke-opacity=".14"/>${tile}${titleSvg}${descriptionSvg}${variantSvg}${soldOut}</g>`,
      );
    });
    nextY += rowHeight + 18;
  }

  const footerTop = nextY + 10;
  const height = shop.whatsapp ? footerTop + 72 : nextY + 30;
  const menuCount = `${items.length} ${items.length === 1 ? 'item' : 'items'}`;
  const initial = [...(shop.name || '?')][0]?.toUpperCase() || '?';
  const deliveryFact =
    shop.deliveryFee > 0
      ? `Delivery ${shop.currency || '₹'}${Number(shop.deliveryFee).toLocaleString('en-IN')}`
      : '';
  const minimumFact =
    shop.minOrder > 0
      ? `Minimum ${shop.currency || '₹'}${Number(shop.minOrder).toLocaleString('en-IN')}`
      : '';
  const facts = [deliveryFact, minimumFact].filter(Boolean).join('     ·     ');
  const taglineSvg = taglineLines.length
    ? textLines(taglineLines, 64, taglineY, 'tagline', 30)
    : '';
  const heroName = textLines(nameLines, 64, nameY, 'shop-name', 70);
  const featureSlots =
    items.length === 1
      ? [[1000, 218, 210]]
      : [
          [870, 170, 112],
          [1010, 128, 150],
          [930, 304, 120],
          [1080, 300, 132],
        ];
  const collage = items.length
    ? `<ellipse cx="985" cy="226" rx="250" ry="206" fill="url(#hero-glow)"/>${items
        .slice(0, 4)
        .map((item, index) =>
          heroItemCircle(item, ...featureSlots[index], index, softAccent),
        )
        .join('')}`
    : `<ellipse cx="985" cy="226" rx="250" ry="206" fill="url(#hero-glow)"/><circle cx="1000" cy="218" r="105" fill="#fffdf9" filter="url(#hero-item-shadow)"/><circle cx="1000" cy="218" r="98" fill="${escapeXml(softAccent)}"/><text class="hero-initial" x="1000" y="244" text-anchor="middle">${escapeXml(initial)}</text>`;
  const statusLabel = acceptingOrders ? 'OPEN FOR ORDERS' : 'CLOSED RIGHT NOW';
  const luminance = (() => {
    const hex = accent.slice(1);
    const channels = [0, 2, 4].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
    const linear = channels.map((channel) =>
      channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
    );
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  })();
  const onAccent = luminance > 0.4 ? '#1d1b19' : '#ffffff';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="hero-wash" x1="0" x2="1" y1="0" y2="1"><stop stop-color="${escapeXml(paper)}"/><stop offset=".58" stop-color="${escapeXml(paper)}"/><stop offset="1" stop-color="${escapeXml(softAccent)}"/></linearGradient>
    <radialGradient id="hero-glow"><stop stop-color="${escapeXml(accent)}" stop-opacity=".28"/><stop offset="1" stop-color="${escapeXml(accent)}" stop-opacity="0"/></radialGradient>
    <filter id="hero-item-shadow" x="-.35" y="-.35" width="1.7" height="1.7"><feDropShadow dx="0" dy="10" stdDeviation="9" flood-color="#3b2e28" flood-opacity=".2"/></filter>
  </defs>
  <rect width="${width}" height="${height}" fill="${escapeXml(paper)}"/>
  <path d="M0 0h${width}v${headerHeight}H0z" fill="url(#hero-wash)"/>
  <rect x="64" y="48" width="48" height="48" rx="24" fill="${escapeXml(accent)}"/>
  ${shopBadge(shop, initial, onAccent)}
  <text class="brand-name" x="128" y="79">${escapeXml(shop.name || 'Shop menu')}</text>
  <rect x="64" y="126" width="238" height="38" rx="19" fill="#fffdf9" stroke="#2a1d17" stroke-opacity=".14"/>
  <circle cx="86" cy="145" r="5" fill="${acceptingOrders ? '#1f9d55' : '#b4572a'}"/>
  <text class="status" x="102" y="151">${statusLabel}</text>
  ${heroName}
  ${taglineSvg}
  ${facts ? `<text class="facts" x="64" y="${factsY}">${escapeXml(facts)}</text>` : ''}
  ${collage}
  <text class="menu-title" x="64" y="${headerHeight + 38}">The menu</text>
  <text class="menu-count" x="1136" y="${headerHeight + 32}" text-anchor="end">${escapeXml(menuCount)}</text>
  <path d="M64 ${headerHeight + 54}H1136" stroke="#2a1d17" stroke-opacity=".16"/>
  ${cardMarkup.join('')}
  ${shop.whatsapp ? `<text class="footer" x="600" y="${footerTop + 42}" text-anchor="middle">Order on WhatsApp  ·  +${escapeXml(shop.whatsapp)}</text>` : ''}
  <style>
    text{font-family:Mukta,"Noto Sans Devanagari",Arial,sans-serif}
    .brand-initial{font-family:"Instrument Serif","Tiro Devanagari Hindi",Georgia,serif;font-size:28px}
    .brand-name{font-size:23px;font-weight:700;fill:#2a1d17}
    .status{font-size:15px;font-weight:700;letter-spacing:1px;fill:#2a1d17}
    .shop-name,.hero-initial{font-family:"Instrument Serif","Tiro Devanagari Hindi",Georgia,serif;font-size:76px;font-weight:400;fill:#2a1d17}
    .tagline{font-size:22px;fill:#7a6a60}
    .facts{font-size:17px;fill:#7a6a60}
    .menu-title{font-family:"Instrument Serif","Tiro Devanagari Hindi",Georgia,serif;font-size:48px;fill:#2a1d17}
    .menu-count{font-size:17px;font-weight:600;fill:#7a6a60}
    .tile-emoji{font-size:42px}
    .tile-initial{font-family:"Instrument Serif","Tiro Devanagari Hindi",Georgia,serif;font-size:48px}
    .hero-emoji{font-size:48px}
    .hero-item-initial{font-family:"Instrument Serif","Tiro Devanagari Hindi",Georgia,serif;font-size:58px;fill:#14864d}
    .item-title{font-size:21px;font-weight:700;fill:#2a1d17}
    .item-description{font-size:15px;fill:#7a6a60}
    .variant{font-size:15px;fill:#7a6a60}
    .price{font-size:17px;font-weight:700;fill:#2a1d17}
    .sold-out{font-size:11px;font-weight:700;letter-spacing:1px;fill:#b91c1c}
    .footer{font-size:18px;font-weight:700;fill:#2a1d17}
  </style>
</svg>`;
}
