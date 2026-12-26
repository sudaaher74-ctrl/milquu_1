// Opens every public page of the built site the way Vercel serves it, and checks
// what a visitor and a search engine get before and after JavaScript runs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, before, after } from 'node:test';
import { chromium } from 'playwright-core';
import { buildSeoEntries, PRIVATE_PREFIXES } from '../src/data/seo-routes.js';
import { PRICES } from '../src/data/prices.generated.js';

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.xml': 'text/xml', '.txt': 'text/plain' };
const isPrivate = (p) => PRIVATE_PREFIXES.some((x) => p === x || p.startsWith(`${x}/`));
let server, origin, browser;

before(async () => {
  server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const pick = [p, path.join(p, 'index.html')].map((f) => path.join(DIST, f)).find((f) => f.startsWith(DIST) && fs.existsSync(f) && fs.statSync(f).isFile());
    const file = pick || path.join(DIST, isPrivate(p) ? 'app-shell.html' : '404.html');
    res.writeHead(pick || isPrivate(p) ? 200 : 404, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL });
});
after(async () => { await browser?.close(); server?.close(); });

const catalogue = Object.entries({
  'farm-fresh-cow-milk': 'A2 Cow Milk', 'cow-milk-pouch': 'Cow Milk (Pouch)', 'pure-buffalo-milk': 'Premium Buffalo Milk', 'premium-cow-milk': 'Premium Cow Milk',
  'desi-cow-ghee': 'A2 Cow Ghee', 'fresh-paneer': 'Soft Paneer', 'fresh-dahi': 'Dahi', 'sweet-lassi': 'Sweet Lassi',
}).map(([slug, name], i) => ({ _id: String(i), name, price: PRICES[slug].price, unit: PRICES[slug].unit, stock: PRICES[slug].inStock ? 5 : 0, category: /milk/i.test(name) ? 'milk' : 'by-products' }));

const open = async (url, options = {}) => {
  const page = await browser.newPage({ serviceWorkers: 'block', viewport: { width: 1280, height: 850 }, ...options });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.pathname.startsWith('/api/')) {
      // The sold-out screen would otherwise cover every public page.
      const fixtures = { '/api/products': catalogue, '/api/waitlist/status': { soldOutMode: false } };
      return route.fulfill({ json: fixtures[u.pathname] ?? [] });
    }
    return u.origin === origin ? route.continue() : route.abort();
  });
  const response = await page.goto(origin + url, { waitUntil: 'load' });
  await page.waitForSelector('html.app-ready', { state: 'attached' });
  // The app has drawn the page once its own head tags replaced the static ones.
  await page.waitForFunction(() => !document.querySelector('[data-prerendered]') && !document.querySelector('[aria-label="Loading"]'), null, { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(150);
  return { page, errors, response };
};

const head = () => {
  const all = (s) => [...document.head.querySelectorAll(s)];
  const types = [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((s) => [].concat(JSON.parse(s.textContent))).map((x) => x['@type']);
  return {
    titles: all('title').map((t) => t.textContent), descriptions: all('meta[name=description]').map((m) => m.content),
    canonicals: all('link[rel=canonical]').map((l) => l.href), robots: all('meta[name=robots]').map((m) => m.content),
    h1: [...document.querySelectorAll('h1')].map((h) => h.textContent.replace(/\s+/g, ' ').trim()), types,
    leftovers: document.querySelectorAll('[data-prerendered]').length,
  };
};

const entries = buildSeoEntries();
const GROUPS = 4;
for (let g = 0; g < GROUPS; g++) {
  test(`public pages, group ${g + 1}`, { timeout: 60000, concurrency: true }, async () => {
    for (const entry of entries.filter((_, i) => i % GROUPS === g)) {
      const raw = fs.readFileSync(path.join(DIST, entry.path, 'index.html'), 'utf8');
      assert.equal((raw.match(/<title\b/g) || []).length, 1, `${entry.path}: one title in the HTML`);
      const { page, errors, response } = await open(entry.path);
      const h = await page.evaluate(head);
      assert.equal(response.status(), 200, entry.path);
      assert.deepEqual(h.titles, [entry.title], `${entry.path}: title`);
      assert.deepEqual(h.descriptions, [entry.description], `${entry.path}: description`);
      assert.deepEqual(h.canonicals, [entry.canonical], `${entry.path}: canonical`);
      assert.deepEqual(h.robots, [entry.robots], `${entry.path}: robots`);
      assert.equal(h.h1.length, 1, `${entry.path}: one h1`);
      assert.equal(new Set(h.types).size, h.types.length, `${entry.path}: structured data repeated: ${h.types}`);
      assert.equal(h.leftovers, 0, `${entry.path}: static tags left behind`);
      const rawH1 = raw.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)[1].replace(/<!--.*?-->/g, '').replace(/<br[^>]*>/g, ' ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/\s+/g, ' ').trim();
      assert.equal(rawH1.replace(/\s/g, ''), h.h1[0].replace(/\s/g, ''), `${entry.path}: same h1 before and after scripts`);
      assert.deepEqual(errors, [], `${entry.path}: script errors`);
      await page.close();
    }
  });
}

test('unknown addresses answer 404 and are not indexed', { timeout: 30000 }, async () => {
  const { page, response } = await open('/no-such-page');
  assert.equal(response.status(), 404);
  const h = await page.evaluate(head);
  assert.deepEqual(h.titles, ['Page Not Found | MilQuuFresh']);
  assert.deepEqual(h.robots, ['noindex, follow']);
  await page.close();
});

test('private pages have one title, no canonical and noindex', { timeout: 60000 }, async () => {
  for (const url of ['/login', '/register', '/cart', '/app', '/app/shop', '/app/cart', '/app/plan', '/app/account', '/admin/login']) {
    const { page, response, errors } = await open(url);
    const h = await page.evaluate(head);
    assert.equal(response.status(), 200, url);
    assert.equal(h.titles.length, 1, `${url}: ${h.titles}`);
    assert.deepEqual(h.canonicals, [], url);
    assert.ok(h.robots.length === 1 && h.robots[0].startsWith('noindex'), `${url}: ${h.robots}`);
    assert.ok((await page.evaluate(() => document.body.innerText.trim().length)) > 40, `${url} is empty`);
    assert.deepEqual(errors, [], url);
    await page.close();
  }
});

test('phones still open the app, crawlers with phone screens keep the public page', { timeout: 30000 }, async () => {
  const phone = { viewport: { width: 390, height: 800 } };
  // The site treats headless browsers as crawlers, so name a real phone.
  const visitor = await open('/', { ...phone, userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' });
  await visitor.page.waitForURL(/\/app(\/|$)/, { waitUntil: 'commit' });
  assert.ok(await visitor.page.locator('#root').isVisible());
  await visitor.page.close();
  const bot = await open('/', { ...phone, userAgent: 'Mozilla/5.0 (Linux; Android 6.0.1) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' });
  assert.equal(new URL(bot.page.url()).pathname, '/');
  assert.ok(await bot.page.locator('h1').isVisible());
  await bot.page.close();
});
