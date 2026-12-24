// Copies the prices the shop really charges (GET /api/products) into
// src/data/prices.generated.js before every build, so page text, structured data
// and meta descriptions can never quote a different price from checkout.
// If the API can't be reached, the last committed prices are kept.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const API = process.env.VITE_API_URL || 'https://milquu-backend.onrender.com';
const FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/data/prices.generated.js');

// Page slug → product name(s) in the shop's database.
const NAMES = {
  'farm-fresh-cow-milk': ['A2 Cow Milk'],
  'cow-milk-pouch': ['Cow Milk (Pouch)'],
  'pure-buffalo-milk': ['Premium Buffalo Milk'],
  'premium-cow-milk': ['Premium Cow Milk'],
  'desi-cow-ghee': ['A2 Cow Ghee', 'Bilona A2 Cow Ghee'],
  'fresh-paneer': ['Soft Paneer', 'Fresh Malai Paneer'],
  'fresh-dahi': ['Fresh Dahi', 'Dahi'],
  'sweet-lassi': ['Sweet Lassi'],
};

try {
  // The API sleeps when idle and can take most of a minute to wake.
  const res = await fetch(`${API}/api/products`, { signal: AbortSignal.timeout(75_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const rows = await res.json();
  const previous = (await import(FILE)).PRICES;
  const next = {};
  for (const [slug, names] of Object.entries(NAMES)) {
    const row = rows.find((r) => names.includes(r.name));
    const price = Number(row?.price);
    next[slug] = price > 0
      ? { price, unit: String(row.unit || '').trim(), inStock: Number(row.stock) > 0 }
      : previous[slug];
  }
  const body = Object.entries(next)
    .map(([slug, v]) => `  '${slug}': { price: ${v.price}, unit: ${JSON.stringify(v.unit)}, inStock: ${v.inStock} },`)
    .join('\n');
  fs.writeFileSync(FILE, `// Written by scripts/sync-prices.js from the shop's own product list. Do not edit.\nexport const PRICES = {\n${body}\n};\n`);
  console.log('✅ Prices synced from the shop.');
} catch (err) {
  console.warn(`⚠️  Could not read live prices (${err.message}). Keeping the last saved prices.`);
}
