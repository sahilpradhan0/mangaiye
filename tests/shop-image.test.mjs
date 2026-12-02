import test from "node:test";
import assert from "node:assert/strict";
import { normalizeShop } from "../lib/store.mjs";
import { blankShop, toDraft, validateDraft } from "../lib/shop-edit.mjs";
import { exportWarnings } from "../lib/shop-text.mjs";
import { shopToMenuSvg } from "../lib/menu-image.mjs";

let n = 0;
const uid = () => `u${++n}`;
const IMG = "data:image/jpeg;base64,AAAA";

function draftWith(image) {
  const d = blankShop(uid);
  d.name = "Test";
  d.whatsapp = "+919876543210";
  d.image = image;
  d.items[0].name.en = "Cake";
  d.items[0].variants[0].price = "100";
  return d;
}

test("a shop photo survives saving and editing", () => {
  const { shop, errors } = validateDraft(draftWith(IMG), uid);
  assert.deepEqual(errors, []);
  assert.equal(shop.image, IMG);
  assert.equal(toDraft(shop).image, IMG);
});

test("anything that is not an image data URL is dropped", () => {
  assert.equal(
    validateDraft(draftWith("https://evil.example/x.jpg"), uid).shop.image,
    "",
  );
  assert.equal(
    normalizeShop(
      { ...validateDraft(draftWith(IMG), uid).shop, image: undefined },
      uid,
    ).image,
    "",
  );
});

test("the text export warns that the shop photo is left out", () => {
  assert.ok(
    exportWarnings({ image: IMG, items: [] }).some((w) =>
      /shop photo/i.test(w),
    ),
  );
  assert.ok(
    !exportWarnings({ image: "", items: [] }).some((w) =>
      /shop photo/i.test(w),
    ),
  );
});

test("menu image SVG includes shop details, prices, and safely escaped text", () => {
  const svg = shopToMenuSvg({
    name: "A & B <Bakery>",
    tagline: { en: "Fresh cakes", hi: "ताज़ा केक" },
    whatsapp: "919876543210",
    currency: "₹",
    themeColor: "#50c35e",
    acceptingOrders: true,
    items: [
      {
        name: { en: "Cake <special>", hi: "" },
        desc: { en: "Chocolate & cream", hi: "" },
        available: true,
        variants: [{ label: { en: "1 kg", hi: "" }, price: 500 }],
      },
    ],
  });

  assert.match(svg, /^<svg/);
  assert.match(svg, /A &amp; B &lt;Bakery&gt;/);
  assert.match(svg, /Cake &lt;special&gt;/);
  assert.match(svg, /Chocolate &amp; cream/);
  assert.match(svg, /₹500/);
  assert.match(svg, /Order on WhatsApp\s+·\s+\+919876543210/);
  assert.doesNotMatch(svg, /A LITTLE SOMETHING GOOD|SEE THE MENU/);
  assert.doesNotMatch(svg, /Made with care|Mangaiye/);
  assert.doesNotMatch(svg, /transform="rotate/);
  assert.match(svg, /id="hero-wash"/);
  assert.match(svg, /id="hero-glow"/);
  assert.match(svg, /<circle cx="1000" cy="218" r="105" fill="#fffdf9"/);
  assert.ok(svg.indexOf("OPEN FOR ORDERS") < svg.indexOf('class="shop-name"'));
  assert.match(svg, /<text class="shop-name" x="64" y="242">/);
});

test("large menus use two columns and stay reasonably compact", () => {
  const svg = shopToMenuSvg({
    name: "Large Menu",
    themeColor: "#c2410c",
    items: Array.from({ length: 20 }, (_, index) => ({
      name: { en: `Item ${index + 1}`, hi: "" },
      desc: { en: "", hi: "" },
      variants: [{ label: { en: "Regular", hi: "" }, price: 100 }],
    })),
  });

  const height = Number(svg.match(/height="(\d+)"/)[1]);
  assert.ok(height < 2500, `expected a compact long-menu image, got ${height}px`);
  assert.match(svg, /<rect x="609" y="[^"]+" width="537" height="148"/);
  assert.match(svg, /20 items/);
});
