import { createStore } from './store.mjs';

// DEMO MODE: data lives in this browser's storage. To go to production, replace createStore(...)
// with a store backed by your real database (same methods), and nothing else needs to change.
function browserStorage() {
  try {
    const s = window.localStorage;
    s.setItem('mangaiye:probe', '1'); s.removeItem('mangaiye:probe');
    return s;
  } catch {
    // Storage blocked (private window, strict settings): keep data in memory for this visit.
    const m = new Map();
    return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } };
  }
}

let db;
export function getDb() {
  if (!db) db = createStore(browserStorage(), { seed: true });
  return db;
}
