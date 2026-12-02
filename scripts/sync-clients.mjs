#!/usr/bin/env node
// Usage: npm run sync   (also runs automatically before "npm run dev" and "npm run build")
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { syncClients } from '../lib/clients-sync.mjs';
import { demoShops } from '../lib/seed.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? args[i + 1] : dflt; };
const site = (opt('--site', process.env.MANGAIYE_SITE || '') || '').replace(/\/$/, '');

const r = syncClients({
  clientsDir: path.resolve(opt('--clients', path.join(root, 'clients'))),
  outFile: path.resolve(opt('--out', path.join(root, 'lib', 'clients.generated.mjs'))),
  reservedSlugs: demoShops.map((d) => d.slug),
});

const at = (x) => `${x.file}${x.line ? `, line ${x.line}` : ''}`;
if (!r.ok) {
  console.error('\nSome client files need fixing:\n');
  for (const e of r.errors) console.error(`  ${at(e)}\n    ${e.message}\n`);
  console.error('Nothing was changed. Fix the lines above and run it again.');
  process.exit(1);
}

if (!r.shops.length) console.log('No client shops yet. Start one with:  npm run new-shop -- "Shop name"');
else {
  console.log(`Client shops (${r.shops.length}):`);
  for (const s of r.shops) console.log(`  ${s.name}  (${s.items.length} item${s.items.length === 1 ? '' : 's'})  ${site || ''}/s/?slug=${s.slug}`);
}
if (r.warnings.length) {
  console.log('\nWorth a look:');
  for (const w of r.warnings) console.log(`  ${at(w)}: ${w.message}`);
}
if (r.drafts.length) console.log(`\nDrafts, not published: ${r.drafts.join(', ')}\n(rename a draft to remove the leading underscore when it is ready)`);
