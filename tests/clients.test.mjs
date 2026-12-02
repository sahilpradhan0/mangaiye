import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { syncClients, newShopTemplate } from '../lib/clients-sync.mjs';
import { parseShopText } from '../lib/menu-text.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SYNC = path.join(root, 'scripts', 'sync-clients.mjs');
const NEW = path.join(root, 'scripts', 'new-shop.mjs');

const GOOD = (name = "Rita's Cakes", price = 650) => `name: ${name}\nwhatsapp: 98765 43210\nCake | 1 kg = ${price}\n`;
function workspace(files = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mangaiye-'));
  const clients = path.join(dir, 'clients');
  fs.mkdirSync(clients);
  for (const [f, text] of Object.entries(files)) fs.writeFileSync(path.join(clients, f), text);
  return { dir, clients, out: path.join(dir, 'clients.generated.mjs') };
}
const load = async (out) => (await import(pathToFileURL(out).href + '?v=' + Math.random())).clientShops;
const sync = (w, extra = {}) => syncClients({ clientsDir: w.clients, outFile: w.out, ...extra });

test('a valid file becomes a shop; the web address comes from the file name', async () => {
  const w = workspace({ 'ritas-cakes.txt': GOOD() });
  const r = sync(w);
  assert.equal(r.ok, true);
  const shops = await load(w.out);
  assert.equal(shops.length, 1);
  assert.equal(shops[0].slug, 'ritas-cakes');
  assert.equal(shops[0].name, "Rita's Cakes");
  assert.equal(shops[0].whatsapp, '919876543210');
  assert.equal(shops[0].items[0].variants[0].price, 650);
});

test('a mistake stops everything and says which file and line; nothing is written', () => {
  const w = workspace({ 'bad.txt': 'name: X\nwhatsapp: 98765 43210\nCake | 1 kg = lots\n' });
  fs.writeFileSync(w.out, 'ORIGINAL');
  const r = sync(w);
  assert.equal(r.ok, false);
  assert.equal(r.errors[0].file, 'clients/bad.txt');
  assert.equal(r.errors[0].line, 3);
  assert.match(r.errors[0].message, /not a price/);
  assert.equal(fs.readFileSync(w.out, 'utf8'), 'ORIGINAL');
});

test('one bad file blocks the whole run, so a good shop is not half-published', () => {
  const w = workspace({ 'a-good.txt': GOOD('Good'), 'b-bad.txt': 'name: Bad\n' });
  fs.writeFileSync(w.out, 'ORIGINAL');
  const r = sync(w);
  assert.equal(r.ok, false);
  assert.equal(r.errors.length, 1);
  assert.match(r.errors[0].message, /Add a whatsapp line/);
  assert.equal(fs.readFileSync(w.out, 'utf8'), 'ORIGINAL');
});

test('every bad file is reported at once, not one per run', () => {
  const w = workspace({ 'one.txt': 'name: A\n', 'two.txt': 'whatsapp: 98765 43210\n' });
  assert.equal(sync(w).errors.length, 2);
});

test('bad file names are rejected because they become web addresses', () => {
  for (const f of ['Ritas Cakes.txt', 'RITAS.txt', 'rita%s.txt', '-x.txt']) {
    const w = workspace({ [f]: GOOD() });
    const r = sync(w);
    assert.equal(r.ok, false, f);
    assert.match(r.errors[0].message, /lowercase letters, numbers and hyphens/);
  }
});

test('a client cannot take the address of a demo shop', () => {
  const w = workspace({ 'sweet-bakery.txt': GOOD() });
  const r = sync(w, { reservedSlugs: ['sweet-bakery'] });
  assert.equal(r.ok, false);
  assert.match(r.errors[0].message, /already used by a built-in demo shop/);
});

test('drafts (leading underscore) and non-.txt files are ignored', async () => {
  const w = workspace({ '_new-shop.txt': 'name: Unfinished\n', 'notes.md': 'hello', 'live.txt': GOOD('Live') });
  const r = sync(w);
  assert.equal(r.ok, true);
  assert.deepEqual(r.drafts, ['_new-shop.txt']);
  assert.deepEqual((await load(w.out)).map((s) => s.slug), ['live']);
});

test('deleting a file removes the shop on the next run', async () => {
  const w = workspace({ 'a.txt': GOOD('A'), 'b.txt': GOOD('B') });
  sync(w);
  assert.deepEqual((await load(w.out)).map((s) => s.slug), ['a', 'b']);
  fs.unlinkSync(path.join(w.clients, 'a.txt'));
  sync(w);
  assert.deepEqual((await load(w.out)).map((s) => s.slug), ['b']);
});

test('no clients folder at all gives an empty list, not a crash', async () => {
  const w = workspace();
  fs.rmSync(w.clients, { recursive: true });
  assert.equal(sync(w).ok, true);
  assert.deepEqual(await load(w.out), []);
});

test('output is sorted and identical when nothing changed', () => {
  const w = workspace({ 'b.txt': GOOD('B'), 'a.txt': GOOD('A') });
  assert.equal(sync(w).changed, true);
  const first = fs.readFileSync(w.out, 'utf8');
  assert.ok(first.indexOf('"slug": "a"') < first.indexOf('"slug": "b"'));
  assert.equal(sync(w).changed, false);
  assert.equal(fs.readFileSync(w.out, 'utf8'), first);
});

test('editing a price changes the output', async () => {
  const w = workspace({ 'a.txt': GOOD('A', 500) });
  sync(w);
  fs.writeFileSync(path.join(w.clients, 'a.txt'), GOOD('A', 550));
  assert.equal(sync(w).changed, true);
  assert.equal((await load(w.out))[0].items[0].variants[0].price, 550);
});

test('warnings are passed along with file and line', () => {
  const w = workspace({ 'a.txt': 'name: A\nwhatsapp: 98765 43210\nCake | 0\n' });
  const r = sync(w);
  assert.equal(r.ok, true);
  assert.equal(r.warnings[0].file, 'clients/a.txt');
  assert.match(r.warnings[0].message, /price of "Cake" is 0/);
});

test('command line: success prints the shop link, failure exits 1 with the line number', () => {
  const ok = workspace({ 'ritas-cakes.txt': GOOD() });
  const out = execFileSync('node', [SYNC, '--clients', ok.clients, '--out', ok.out, '--site', 'https://example.com/'], { encoding: 'utf8' });
  assert.match(out, /Rita's Cakes/);
  assert.match(out, /https:\/\/example\.com\/s\/\?slug=ritas-cakes/);

  const bad = workspace({ 'x.txt': 'name: X\nwhatsapp: 98765 43210\nCake | 1 kg = lots\n' });
  const r = spawnSync('node', [SYNC, '--clients', bad.clients, '--out', bad.out], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /clients\/x\.txt, line 3/);
  assert.match(r.stderr, /Nothing was changed/);
});

// ---------------- new-shop ----------------
const newShop = (dir, ...args) => spawnSync('node', [NEW, '--dir', dir, ...args], { encoding: 'utf8' });

test('new-shop creates a draft named after the shop, and the build ignores it until it is renamed', async () => {
  const w = workspace();
  const r = newShop(w.clients, "Priya's Cakes");
  assert.equal(r.status, 0);
  const draft = path.join(w.clients, '_priyas-cakes.txt');
  assert.ok(fs.existsSync(draft));
  assert.match(fs.readFileSync(draft, 'utf8'), /^name: Priya's Cakes$/m);
  assert.match(r.stdout, /slug=priyas-cakes/);
  const s = sync(w);
  assert.equal(s.ok, true);
  assert.deepEqual(s.drafts, ['_priyas-cakes.txt']);
  assert.deepEqual(await load(w.out), []);
});

test('a filled-in draft, once renamed, is published', async () => {
  const w = workspace();
  newShop(w.clients, "Priya's Cakes");
  const draft = path.join(w.clients, '_priyas-cakes.txt');
  const filled = fs.readFileSync(draft, 'utf8').replace(/^whatsapp:$/m, 'whatsapp: 98765 43210') + 'Brownies | box of 4 = 200\n';
  fs.writeFileSync(path.join(w.clients, 'priyas-cakes.txt'), filled);
  fs.unlinkSync(draft);
  assert.equal(sync(w).ok, true);
  assert.equal((await load(w.out))[0].items[0].variants[0].price, 200);
});

test('renaming a draft without filling in the WhatsApp number is caught', () => {
  const w = workspace();
  newShop(w.clients, 'Tea Stall');
  fs.renameSync(path.join(w.clients, '_tea-stall.txt'), path.join(w.clients, 'tea-stall.txt'));
  const r = sync(w);
  assert.equal(r.ok, false);
  assert.match(r.errors[0].message, /Add a whatsapp line/);
});

test('new-shop never overwrites an existing file, draft or live', () => {
  const w = workspace({ 'tea-stall.txt': GOOD('Tea') });
  const r = newShop(w.clients, 'Tea Stall');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /already exists/);
  assert.equal(fs.readFileSync(path.join(w.clients, 'tea-stall.txt'), 'utf8'), GOOD('Tea'));
  newShop(w.clients, 'Chai House');
  assert.equal(newShop(w.clients, 'Chai House').status, 1);
});

test('new-shop: a Hindi-only name needs a web address; an invalid one is refused', () => {
  const w = workspace();
  const a = newShop(w.clients, 'चाय की दुकान');
  assert.equal(a.status, 1);
  assert.match(a.stderr, /--slug/);
  assert.equal(newShop(w.clients, 'चाय की दुकान', '--slug', 'chai-ki-dukaan').status, 0);
  assert.ok(fs.existsSync(path.join(w.clients, '_chai-ki-dukaan.txt')));
  assert.equal(newShop(w.clients, 'X', '--slug', 'Bad Slug').status, 1);
  assert.equal(newShop(w.clients).status, 1);
});

test('the template itself is valid once the WhatsApp number and one item are added', () => {
  const text = newShopTemplate('A: B & C').replace(/^whatsapp:$/m, 'whatsapp: 98765 43210') + 'Chai | 15\n';
  const { shop } = parseShopText(text, 'x');
  assert.equal(shop.name, 'A: B & C');
  assert.equal(shop.items[0].variants[0].price, 15);
});
