// Actual Owner pages and HTTP routes against disposable inventory only.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { fixture } from '../tests/helpers.js';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const f = await fixture({ demoResetEnabled: true });
const browser = await chromium.launch({ headless: true,
  ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}) });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.setDefaultTimeout(10000);
const pageErrors = [], writes = [];
page.on('pageerror', e => pageErrors.push(e.message));
page.on('request', r => {
  if (['PATCH', 'POST'].includes(r.method())) writes.push({ path: new URL(r.url()).pathname, body: r.postData() });
});
const report = { checkedAt: new Date().toISOString(), sourceCommit: process.env.GITHUB_SHA || 'local working tree',
  environment: 'Actual Chromium, HTTP routes and a disposable fixture; no deployed writes', checks: [], pageErrors };
const check = async (name, run) => {
  try { report.checks.push({ name, status: 'passed', ...await run() }); }
  catch (error) { report.checks.push({ name, status: 'failed', error: error.message }); }
  console.log(JSON.stringify(report.checks.at(-1)));
};
const json = async (path, method = 'GET', body) => {
  const r = await fetch(f.base + path, { method, headers: { 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const data = await r.json();
  assert.ok(r.ok, JSON.stringify({ path, status: r.status, data }));
  return data;
};
const ready = () => page.waitForFunction(() => !document.querySelector('#refresh').disabled &&
  document.querySelector('#page-message').textContent === '');
const refresh = async () => { await page.locator('#refresh').click(); await ready(); };
const practice = () => page.locator('#sessions .session').filter({ hasText: 'No booking cutoff' }).first();
const book = (quantity = 1) => json('/api/bookings', 'POST', { requestId: randomUUID(), slotId: 1, quantity,
  customerName: 'Owner sweep fixture', customerEmail: 'owner-sweep@example.com', paymentMethod: 'mock_card',
  expectedTotalCentavos: quantity * 150000 });
const hold = () => json('/api/holds', 'POST', { requestId: randomUUID(), slotId: 1, quantity: 1 });

try {
  await f.db.query('UPDATE slots SET starts_at=NULL,booking_closes_at=NULL WHERE id=1');
  await f.db.query('UPDATE slots SET starts_at=$1,booking_closes_at=$2 WHERE id=3',
    [new Date(f.now.getTime() - 3600000), new Date(f.now.getTime() - 7200000)]);
  await page.goto(f.base + '/owner.html');
  await ready();
  await check('Practice offers are first; past offers are read-only in the archive', async () => {
    assert.match(await page.locator('#sessions .session').first().textContent(), /No booking cutoff/);
    const current = await page.locator('#sessions .session').count();
    await page.locator('#show-past-sessions').click();
    assert.equal(await page.locator('#sessions .session').count(), current + 1);
    const past = page.locator('#sessions .session').filter({ hasText: 'Session started' });
    assert.equal(await past.getByRole('button', { name: 'Edit offer', exact: true }).isDisabled(), true);
    assert.match(await past.textContent(), /Past sessions are read-only/);
    await page.locator('#show-past-sessions').click();
  });
  await check('Practice editor explains invalid buddy prices and persists a valid edit', async () => {
    await practice().getByRole('button', { name: 'Edit offer', exact: true }).click();
    assert.equal(await page.locator('#editor-title').textContent(), 'Edit session #1');
    assert.equal(await page.locator('#cutoff').isDisabled(), true);
    const before = writes.length;
    await page.locator('[name="offerPriceCentavos"]').fill('1500');
    await page.locator('#save').click();
    assert.match(await page.locator('#form-message').textContent(), /Buddy price must be below/);
    assert.equal(writes.length, before);
    await page.locator('[name="buddyPriceCentavos"]').fill('');
    await page.locator('[name="capacity"]').fill('6');
    await page.locator('#save').click();
    await page.waitForFunction(() => document.querySelector('#form-message').textContent === 'Session saved.');
    assert.equal(await page.locator('#editor-title').textContent(), 'Edit session #1');
    assert.match(await page.locator('#cutoff-hint').textContent(), /No booking cutoff/);
    const slot = await json('/api/slots/1');
    assert.equal(slot.offerPriceCentavos, 150000);
    assert.equal(slot.buddyPriceCentavos, null);
    assert.equal(slot.capacity, 6);
  });
  await check('A dated price edit preserves the session deadline and remains selected', async () => {
    const before = await json('/api/slots/2');
    const row = page.locator('#sessions .session').filter({ hasText: 'Ceramic Painting for Beginners' }).first();
    await row.getByRole('button', { name: 'Edit offer', exact: true }).click();
    assert.equal(await page.locator('#editor-title').textContent(), 'Edit session #2');
    await page.locator('[name="offerPriceCentavos"]').fill('940');
    await page.locator('#save').click();
    await page.waitForFunction(() => document.querySelector('#form-message').textContent === 'Session saved.');
    const after = await json('/api/slots/2');
    assert.equal(after.offerPriceCentavos, 94000);
    assert.equal(after.bookingClosesAt, before.bookingClosesAt);
    assert.equal(await page.locator('#editor-title').textContent(), 'Edit session #2');
  });
  let receipt;
  await check('Reset preview and Keep bookings perform no cancellation', async () => {
    receipt = await book(2);
    await hold();
    await refresh();
    await page.locator('#reset-bookings').click();
    await page.locator('#reset-bookings-panel').waitFor({ state: 'visible' });
    assert.match(await page.locator('#reset-bookings-summary').textContent(), /1 \(2 seats\).*1 \(1 seats\)/);
    const before = writes.length;
    await page.locator('#cancel-reset-bookings').click();
    assert.equal(writes.length, before);
    assert.equal((await json('/api/bookings/' + receipt.id)).status, 'confirmed');
    assert.equal((await json('/api/slots/1')).remainingSeats, 3);
  });
  await check('Confirmed reset refills seats and preserves cancelled receipt snapshots', async () => {
    await page.locator('#reset-bookings').click();
    await page.locator('#reset-bookings-panel').waitFor({ state: 'visible' });
    await page.locator('#confirm-reset-bookings').click();
    await page.waitForFunction(() => /Seats restored: 3/.test(document.querySelector('#reset-bookings-message').textContent));
    assert.equal((await json('/api/slots/1')).remainingSeats, 6);
    assert.equal((await json('/api/metrics')).bookingCount, 0);
    assert.deepEqual(await json('/api/bookings/' + receipt.id), { ...receipt, status: 'cancelled' });
    await page.locator('#reset-bookings').click();
    await page.locator('#reset-bookings-panel').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#confirm-reset-bookings').isDisabled(), true);
    await page.locator('#cancel-reset-bookings').click();
  });
  await check('Lost reset response retries the original IDs and keeps later bookings and holds', async () => {
    await book();
    await refresh();
    await page.locator('#reset-bookings').click();
    await page.locator('#reset-bookings-panel').waitFor({ state: 'visible' });
    const path = '**/api/owner/reset-bookings';
    let lose = true;
    await page.route(path, async route => {
      if (route.request().method() === 'POST' && lose) {
        lose = false;
        await route.fetch(); // Apply the exact preview, then lose only its response.
        await route.abort();
      } else await route.continue();
    });
    try {
      await page.locator('#confirm-reset-bookings').click();
      await page.waitForFunction(() => /Confirm reset again/.test(document.querySelector('#reset-bookings-message').textContent));
      const later = await book();
      const laterHold = await hold();
      await page.locator('#confirm-reset-bookings').click();
      await page.waitForFunction(() => /Seats restored: 0/.test(document.querySelector('#reset-bookings-message').textContent));
      const attempts = writes.filter(r => r.path === '/api/owner/reset-bookings').slice(-2);
      assert.equal(attempts.length, 2);
      assert.equal(attempts[0].body, attempts[1].body);
      assert.equal((await json('/api/bookings/' + later.id)).status, 'confirmed');
      assert.equal((await json('/api/holds/' + laterHold.id)).status, 'active');
      assert.equal((await json('/api/slots/1')).remainingSeats, 4);
    } finally { await page.unroute(path); }
  });
  await check('Owner request failure has readable recovery and Refresh restores the workspace', async () => {
    const path = '**/api/owner/catalog';
    await page.route(path, route => route.fulfill({ status: 503, contentType: 'application/json',
      body: JSON.stringify({ error: { message: 'Workspace temporarily unavailable' } }) }));
    try {
      await page.locator('#refresh').click();
      await page.waitForFunction(() => /temporarily unavailable/.test(document.querySelector('#page-message').textContent));
      assert.equal(await page.locator('#refresh').isDisabled(), false);
      assert.equal(await page.locator('#save').isDisabled(), true);
      assert.doesNotMatch(await page.locator('#sessions').textContent(), /Loading/);
    } finally { await page.unroute(path); }
    await refresh();
    assert.equal(await page.locator('#save').isDisabled(), false);
  });
  await check('Owner editor and reset controls fit phone widths with usable tap targets', async () => {
    for (const width of [320, 375, 390]) {
      await page.setViewportSize({ width, height: 812 });
      await practice().getByRole('button', { name: 'Edit offer', exact: true }).click();
      await page.locator('#reset-bookings').click();
      await page.locator('#reset-bookings-panel').waitFor({ state: 'visible' });
      const geometry = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, viewport: innerWidth,
        heights: ['reset-bookings', 'confirm-reset-bookings', 'cancel-reset-bookings', 'save'].map(id => document.getElementById(id).getBoundingClientRect().height) }));
      assert.ok(geometry.page <= geometry.viewport + 1, JSON.stringify({ width, geometry }));
      assert.ok(geometry.heights.every(h => h >= 44), JSON.stringify({ width, geometry }));
      await page.locator('#cancel-reset-bookings').click();
    }
    assert.deepEqual(pageErrors, []);
  });
} finally {
  await browser.close();
  await f.close();
  report.passed = report.checks.filter(x => x.status === 'passed').length;
  report.failed = report.checks.filter(x => x.status === 'failed').length;
  await mkdir(new URL('../docs/evidence/', import.meta.url), { recursive: true });
  await writeFile(new URL('../docs/evidence/owner-browser.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
}
console.log(JSON.stringify({ passed: report.passed, failed: report.failed }));
process.exitCode = report.failed ? 1 : 0;
