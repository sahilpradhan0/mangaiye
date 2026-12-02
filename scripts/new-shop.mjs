#!/usr/bin/env node
// Usage: npm run new-shop -- "Shop name" [--slug web-address]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { newShopTemplate } from '../lib/clients-sync.mjs';
import { slugify } from '../lib/text.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const positional = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const name = positional.join(' ').trim();
const dir = path.resolve(opt('--dir') || path.join(root, 'clients'));
const fail = (msg) => { console.error(`\n${msg}\n`); process.exit(1); };

if (!name) fail('Give the shop a name, for example:\n  npm run new-shop -- "Rita\'s Cakes"');
const slug = opt('--slug') || slugify(name, '');
if (!slug) fail(`Could not make a web address from "${name}". Choose one yourself, using letters, numbers and hyphens:\n  npm run new-shop -- "${name}" --slug ritas-cakes`);
if (!/^[a-z0-9][a-z0-9-]{0,60}$/.test(slug)) fail(`The web address "${slug}" can only use lowercase letters, numbers and hyphens.`);

const draft = path.join(dir, `_${slug}.txt`), live = path.join(dir, `${slug}.txt`);
for (const f of [draft, live]) if (fs.existsSync(f)) fail(`${path.basename(f)} already exists, so nothing was changed. Edit that file, or choose another name.`);

fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(draft, newShopTemplate(name));
console.log(`
Created ${path.relative(process.cwd(), draft) || draft}

Next:
  1. Open it and fill in the WhatsApp number and the menu.
  2. Rename it to ${path.basename(live)} (remove the underscore) so it is published.
  3. Run  npm run build  and deploy. The shop's link will be /s/?slug=${slug}
`);
