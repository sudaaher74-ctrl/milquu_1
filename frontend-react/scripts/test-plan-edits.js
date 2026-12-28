// The saved plan in the app, the cart and the profile form, against a fake API.
import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

let server, origin, browser;
before(async () => {
  server = await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL });
});
after(async () => { await browser?.close(); await server?.close(); });

const MILK = { _id: 'a'.repeat(24), name: 'Cow Milk (Pouch)', price: 66, unit: '1 Litre', stock: 9, category: 'milk' };
const PLAN = {
  _id: 'plan', status: 'Active', frequency: 'Weekly', weekdays: [0], slotWindow: 'early', startDate: '2026-01-01T18:30:00Z',
  dailyTotal: 66, monthlyTotal: 264, items: [{ product: MILK._id, quantity: 2, unit: '500 ml', price: 33 }],
};

const open = async (url, handlers = {}, signedIn = true) => {
  const page = await browser.newPage({ serviceWorkers: 'block' });
  page.setDefaultTimeout(8000);
  if (signedIn) await page.addInitScript(() => localStorage.setItem('userInfo', JSON.stringify({ _id: 'c', name: 'Asha', phone: '9820098200', token: 'x' })));
  await page.route('**/*', async (route) => {
    const u = new URL(route.request().url());
    if (u.pathname.startsWith('/api/')) {
      const key = `${route.request().method()} ${u.pathname}`;
      if (handlers[key]) return handlers[key](route);
      const fixtures = { '/api/products': [MILK], '/api/users/subscriptions': [PLAN], '/api/users/wallet': { walletBalance: 500 }, '/api/waitlist/status': { soldOutMode: false } };
      return route.fulfill({ json: fixtures[u.pathname] ?? [] });
    }
    return u.origin === origin ? route.continue() : route.abort();
  });
  await page.goto(origin + url);
  return page;
};

test('changing a 500 ml plan keeps it at 500 ml', { timeout: 30000 }, async () => {
  let sent;
  const page = await open('/app/plan', { 'PUT /api/users/subscriptions/plan': (r) => { sent = r.request().postDataJSON(); return r.fulfill({ json: PLAN }); } });
  await page.getByText('2 × 500 ml').waitFor();
  const done = page.waitForResponse((r) => r.request().method() === 'PUT');
  await page.getByRole('button', { name: /increase|more|add one|\+/i }).first().click();
  await done;
  assert.deepEqual(sent.items, [{ product: MILK._id, quantity: 3, unit: '500 ml' }]);
  await page.close();
});

test('a refused change is explained, and the right weekday is marked', { timeout: 30000 }, async () => {
  const page = await open('/app/start/rhythm', { 'PUT /api/users/subscriptions/plan': (r) => r.fulfill({ status: 409, json: { message: 'The round has closed.' } }) });
  await page.getByText('Chosen days').first().waitFor();
  const on = await page.locator('[aria-label^="Delivering"] > span').evaluateAll((els) => els.map((e) => e.style.background.includes('sage')));
  assert.deepEqual(on, [false, false, false, false, false, false, true]); // Sunday only
  await page.getByRole('radio', { name: 'Every day' }).click();
  await page.getByText('The round has closed.').waitFor();
  await page.close();
});

test('the profile offers the areas the server accepts', { timeout: 30000 }, async () => {
  let sent;
  const page = await open('/account', { 'PUT /api/users/profile': (r) => { sent = r.request().postDataJSON(); return r.fulfill({ json: {} }); } });
  await page.getByRole('button', { name: /edit/i }).first().click();
  await page.getByLabel('Delivery Area').selectOption({ label: 'Kharghar' });
  const done = page.waitForResponse((r) => r.request().method() === 'PUT');
  await page.getByRole('button', { name: /save/i }).first().click();
  await done;
  assert.equal(sent.deliveryAddress.area, 'kharghar');
  await page.close();
});

test('checkout stays closed until launch day', { timeout: 30000 }, async () => {
  const page = await open('/products', {}, false);
  await page.clock.setFixedTime(new Date('2026-12-31T23:00:00+05:30'));
  await page.getByRole('button', { name: /add/i }).first().click();
  await page.locator('a[href="/cart"]').first().click();
  const checkout = page.getByRole('button', { name: /checkout|proceed/i }).first();
  await checkout.waitFor();
  assert.equal(await checkout.isDisabled(), true);
  await page.close();
});

test('tapping Place Order twice places one order', { timeout: 30000 }, async () => {
  let orders = 0;
  const gate = Promise.withResolvers();
  const page = await open('/products', { 'POST /api/orders/checkout': async (r) => { orders += 1; await gate.promise; return r.fulfill({ status: 201, json: {} }); } }, false);
  await page.clock.setFixedTime(new Date('2027-01-02T10:00:00+05:30')); // orders open on launch day
  await page.getByRole('button', { name: /add/i }).first().click();
  await page.locator('a[href="/cart"]').first().click();
  await page.getByRole('button', { name: /checkout|proceed/i }).first().click();
  await page.locator('[name=name]').fill('Asha');
  await page.locator('[name=phone]').fill('9820098200');
  await page.locator('[name=address]').fill('12 Dairy Lane');
  await page.locator('[name=pincode]').fill('410206');
  await page.locator('select[name=city]').selectOption({ index: 1 });
  await page.getByRole('button', { name: /Morning Delivery/ }).click();
  const form = page.locator('form').filter({ has: page.locator('[name=phone]') });
  await form.evaluate((f) => { f.requestSubmit(); f.requestSubmit(); });
  await page.getByRole('button', { name: 'Placing your order…' }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Placing your order…' }).isDisabled(), true);
  gate.resolve();
  await page.getByText(/confirmed|thank you|success/i).first().waitFor();
  assert.equal(orders, 1);
  await page.close();
});
