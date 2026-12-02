// ---------------------------------------------------------------------------
// Mangaiye data layer.
//
// Every screen talks to this interface and nothing else. Today it keeps data in the
// browser's own storage (demo mode: each browser has its own copy). For production, write a
// second implementation with the SAME async methods backed by a real database (for example
// Supabase) and swap it in lib/db.js. No screen needs to change.
//
// "Shipped" shops (the demos in lib/seed.mjs plus the client files in clients/) travel inside the
// site, so their links work on every customer's phone. They are copied into the browser's storage on first
// visit, refreshed automatically whenever their content changes, and removed when they are deleted from code.
// ---------------------------------------------------------------------------
import { demoShops } from './seed.mjs';
import { clientShops } from './clients.generated.mjs';
import { StoreError, normalizeShop } from './shop-model.mjs';

export { StoreError, cleanDigits, isShopReady, normalizeShop } from './shop-model.mjs';

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,60}$/;
const K = { shops: 'mangaiye:shops', seedVersion: 'mangaiye:seedVersion', shippedSlugs: 'mangaiye:shippedSlugs' };
const LEGACY_KEYS = {
  [K.shops]: 'orderji:shops',
  [K.seedVersion]: 'orderji:seedVersion',
  [K.shippedSlugs]: 'orderji:shippedSlugs',
};

export const defaultShipped = [...demoShops, ...clientShops];

const defaultUid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// Small content hash: when any shipped shop changes, this changes, and browsers refresh their copy.
export function versionOf(shipped) {
  const str = JSON.stringify(shipped);
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}

export function createStore(storage, { uid = defaultUid, seed = true, shipped = defaultShipped } = {}) {
  const version = versionOf(shipped);

  const read = (key, fallback) => {
    try {
      let raw = storage.getItem(key);
      if (raw == null && LEGACY_KEYS[key]) {
        raw = storage.getItem(LEGACY_KEYS[key]);
        if (raw != null) {
          try { storage.setItem(key, raw); } catch {}
        }
      }
      if (raw == null) return fallback;
      const v = JSON.parse(raw);
      if (typeof fallback === 'object') return v && typeof v === 'object' && !Array.isArray(v) ? v : fallback;
      return typeof v === typeof fallback ? v : fallback;
    } catch { return fallback; } // corrupted or unreadable storage: start clean instead of crashing
  };
  const write = (key, value) => {
    try { storage.setItem(key, JSON.stringify(value)); }
    catch { throw new StoreError('storage_full', 'Browser storage is full or blocked. Free some space and try again.'); }
  };

  let seeding = null;
  const ready = () => {
    if (!seeding) seeding = Promise.resolve().then(() => {
      if (!seed) return;
      const shops = read(K.shops, {});
      if (read(K.seedVersion, '') === version && shipped.every((d) => shops[d.slug])) return;
      const before = read(K.shippedSlugs, {});
      for (const slug of Object.keys(before)) {
        if (!shipped.some((d) => d.slug === slug)) delete shops[slug]; // deleted from code: remove the stale copy
      }
      for (const d of shipped) shops[d.slug] = normalizeShop(d, uid); // refresh shipped shops only
      write(K.shops, shops);
      write(K.shippedSlugs, Object.fromEntries(shipped.map((d) => [d.slug, true])));
      write(K.seedVersion, version);
    }).catch(() => {}); // seeding is best effort; getShopBySlug still serves shipped shops from code
    return seeding;
  };

  return {
    // Public: anyone with the link can read a shop. Returns null when there is no such shop.
    async getShopBySlug(slug) {
      await ready();
      let raw = read(K.shops, {})[slug];
      if (!raw && seed) raw = shipped.find((d) => d.slug === slug); // storage blocked or cleared
      if (!raw) return null;
      try { return normalizeShop(raw, uid); } catch { return null; } // damaged record: treat as missing
    },

    // Dashboard: every shop in this browser, with a flag for the ones that ship inside the site.
    async listShops() {
      await ready();
      const shops = read(K.shops, {}), shippedNow = read(K.shippedSlugs, {});
      const out = [];
      for (const [slug, raw] of Object.entries(shops)) {
        try { out.push({ ...normalizeShop({ ...raw, slug }, uid), shipped: !!shippedNow[slug] || shipped.some((d) => d.slug === slug) }); }
        catch { /* skip damaged records */ }
      }
      return out.sort((a, b) => a.name.localeCompare(b.name));
    },

    // Dashboard: create or update a shop (the slug decides which). Throws a StoreError with a readable message.
    async saveShop(shop) {
      await ready();
      const clean = normalizeShop(shop, uid);
      if (!SLUG_RE.test(clean.slug)) throw new StoreError('invalid_slug', 'The shop link is not valid.');
      const shops = read(K.shops, {});
      shops[clean.slug] = clean;
      write(K.shops, shops);
      return clean;
    },

    async deleteShop(slug) {
      await ready();
      if (shipped.some((d) => d.slug === slug) || read(K.shippedSlugs, {})[slug]) {
        throw new StoreError('shipped_shop', 'This shop is built into the site. To remove it, delete its file from the clients folder.');
      }
      const shops = read(K.shops, {});
      delete shops[slug];
      write(K.shops, shops);
    },
  };
}
