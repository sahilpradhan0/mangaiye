// Pick the best available text from a { en, hi } object.
export const pick = (obj, lang) => (obj && (obj[lang] || obj.en || obj.hi)) || '';

// Lowercase ASCII slug ("Rita's Cakes!" -> "ritas-cakes"). Returns the fallback when nothing is left (for example a Hindi-only name).
export function slugify(text, fallback = 'item') {
  const s = String(text || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return s || fallback;
}
