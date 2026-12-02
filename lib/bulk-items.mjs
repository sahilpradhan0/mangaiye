// Turns a pasted list into menu items, for shops with many items.
// Accepts, one item per line:
//   Samosa 20            Samosa - 20        Samosa, 20        Samosa: Rs. 20
//   Samosa<TAB>20<TAB>Crispy and hot      (what you get when you copy cells from Excel or Google Sheets)
//   Chocolate Cake | 500 g = 650 | 1 kg = 1200 -- Rich dark chocolate     (the shop-file format, with sizes)
//   !Cupcakes | 280                       (a leading ! marks it sold out)
// Every line is judged on its own, so one bad line never blocks the others.
import { parseShopText } from "./menu-text.mjs";

export const MAX_BULK_ITEMS = 500;

// name, then a separator (space, comma, dash, colon), then the price at the end of the line.
const NAME_PRICE =
  /^(.*?)[\s,:\-–—]*((?:₹|rs\.?|inr)\s*)?(\d[\d,]*(?:\.\d+)?)\s*(?:\/-|rs\.?)?$/i;
const HEADER =
  /^(item|items|name|product|dish|menu)\b.*\b(price|rate|cost|mrp|amount)\b/i;
const PRICE_ONLY =
  /^\s*(?:₹|rs\.?|inr)?\s*\d[\d,]*(?:\.\d+)?\s*(?:\/-|rs\.?)?\s*$/i;

// One pasted line -> a line in the shop-file item format ("Name | price -- description"), or an error.
function toItemLine(raw) {
  const line = raw.trim();
  if (line.includes("|")) return { text: line };

  const cols = raw.split("\t").map((c) => c.trim());
  if (cols.length >= 2) {
    const [name, price, ...rest] = cols;
    if (!name) return { error: "This line has no item name." };
    if (!PRICE_ONLY.test(price))
      return {
        error: `"${price}" is not a price. Put just the number in the second column, like 120.`,
      };
    const desc = rest.filter(Boolean).join(" ");
    return { text: `${name} | ${price}${desc ? ` -- ${desc}` : ""}` };
  }

  const m = line.match(NAME_PRICE);
  const name = m && m[1].replace(/[\s,:\-–—]+$/, "").trim();
  if (!m || !name)
    return {
      error: 'No price found. Write the price at the end, like "Samosa 20".',
    };
  return { text: `${name} | ${m[3]}` };
}

const keyOf = (it) => (it.name.en || it.name.hi || "").trim().toLowerCase();

// An item nobody has typed anything into (the blank one a new shop starts with).
export function isUntouchedItem(it) {
  const empty = (o) =>
    !String(o?.en ?? "").trim() && !String(o?.hi ?? "").trim();
  return (
    empty(it.name) &&
    empty(it.desc) &&
    !it.emoji &&
    !it.image &&
    (it.variants || []).every(
      (v) => empty(v.label) && !String(v.price ?? "").trim(),
    )
  );
}

// text -> { items (ready to add to the editor), errors [{line, text, message}], duplicates [{line, name}] }
export function parseBulkItems(text, { uid, existing = [] }) {
  const items = [],
    errors = [],
    duplicates = [];
  const seen = new Set(existing.map(keyOf).filter(Boolean));
  const lines = String(text || "")
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/);
  let kept = 0;

  lines.forEach((raw, idx) => {
    const n = idx + 1;
    if (!raw.trim() || raw.trim().startsWith("#") || HEADER.test(raw.trim()))
      return;
    const bad = (message) =>
      errors.push({ line: n, text: raw.trim(), message });
    if (kept >= MAX_BULK_ITEMS) {
      bad(
        `Add up to ${MAX_BULK_ITEMS} items at a time. Add this one in the next batch.`,
      );
      return;
    }

    const prepared = toItemLine(raw);
    if (prepared.error) {
      bad(prepared.error);
      return;
    }
    let parsed;
    try {
      // The shop-file parser already knows sizes, bilingual names, "!" and "-- description".
      parsed = parseShopText(
        `name: x\nwhatsapp: 9876543210\n${prepared.text}`,
        "x",
      ).shop.items[0];
    } catch (e) {
      bad(String(e.message).replace(/^line \d+:\s*/, ""));
      return;
    }
    const item = {
      id: uid(),
      name: parsed.name,
      desc: parsed.desc,
      emoji: "",
      image: "",
      available: parsed.available,
      variants: parsed.variants.map((v) => ({
        id: uid(),
        label: v.label,
        price: String(v.price),
      })),
    };
    const key = keyOf(item);
    if (seen.has(key)) {
      duplicates.push({ line: n, name: item.name.en || item.name.hi });
      return;
    }
    seen.add(key);
    items.push(item);
    kept++;
  });
  return { items, errors, duplicates };
}
