import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

test('a rejected pause keeps the selected dates and a successful retry confirms it', { timeout: 30000 }, async (t) => {
  const server = await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
  t.after(() => server.close());
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL });
  t.after(() => browser.close());
  const page = await browser.newPage({ serviceWorkers: 'block' });
  page.setDefaultTimeout(8000);
  await page.addInitScript(() => {
    localStorage.setItem('userInfo', JSON.stringify({ _id: 'customer', name: 'Test', token: 'fixture' }));
  });

  const plan = { _id: 'plan', items: [], status: 'Active', frequency: 'Daily' };
  const submitted = [];
  const pending = Promise.withResolvers();
  const firstRequest = Promise.withResolvers();
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/users/subscriptions/plan/pause') {
      submitted.push(route.request().postDataJSON());
      if (submitted.length === 1) {
        firstRequest.resolve();
        await pending.promise;
        return route.fulfill({ status: 409, json: { message: 'The cutoff has passed.' } });
      }
      return route.fulfill({ json: plan });
    }
    if (url.pathname.startsWith('/api/')) {
      const fixtures = { '/api/users/subscriptions': [plan], '/api/users/wallet': {} };
      return route.fulfill({ json: fixtures[url.pathname] ?? [] });
    }
    if (url.origin === origin) return route.continue();
    if (url.hostname === 'fonts.googleapis.com') return route.fulfill({ contentType: 'text/css', body: '' });
    return route.abort();
  });

  await page.goto(`${origin}/app/plan/pause`);
  await page.getByRole('button', { name: 'A week', exact: true }).click();
  const submit = page.getByRole('button', { name: 'Pause these days' });
  await submit.click();
  try {
    await page.getByRole('button', { name: 'Saving…' }).waitFor();
    await firstRequest.promise;
    assert.equal(await page.getByRole('button', { name: 'Saving…' }).isDisabled(), true);
    assert.equal(new URL(page.url()).pathname, '/app/plan/pause');
  } finally {
    pending.resolve();
  }
  await page.getByRole('alert').getByText('The cutoff has passed.').waitFor();
  assert.equal(new URL(page.url()).pathname, '/app/plan/pause');
  await submit.click();
  await page.waitForURL(`${origin}/app/plan`);
  assert.equal(submitted.length, 2);
  assert.deepEqual(submitted[1], submitted[0]);
});
