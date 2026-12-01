// Real application screenshots with synthetic local records, never a live database.
import assert from 'node:assert/strict';
import { mkdir, copyFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fixture } from '../tests/helpers.js';

if (process.env.TEST_DATABASE_URL) throw new Error('Slide capture uses local disposable PGlite only; unset TEST_DATABASE_URL.');
const output = resolve(process.argv[2] || 'output/slide-assets');
await mkdir(join(output, 'screenshots'), { recursive: true });
await mkdir(join(output, 'brand'), { recursive: true });
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ headless: true,
  ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}) });
let now = Date.now();
const f = await fixture({ realCatalog: true, clock: () => new Date(now) });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
const page = await context.newPage();
page.setDefaultTimeout(12000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const manifest = {
  capturedAt: new Date().toISOString(), baseCommit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  workingTreeIncludesPendingChanges: !!execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim(),
  scope: 'Actual group HTML/CSS/JavaScript and HTTP routes with an isolated PGlite database. These are local demo illustrations, not production sales, real reservations or a substitute for the mandatory live demo.',
  screenshots: [],
};
async function shot(filename, description, options = {}) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => [...document.images].filter(image => {
    const r = image.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
  }).every(image => image.complete && image.naturalWidth > 0));
  await page.screenshot({ path: join(output, 'screenshots', filename), animations: 'disabled', ...options });
  manifest.screenshots.push({ file: 'screenshots/' + filename, description,
    viewport: page.viewportSize(), source: 'Actual app, synthetic local data' });
}
async function api(path, options = {}) {
  const response = await fetch(f.base + path, { headers: { 'Content-Type': 'application/json' }, ...options });
  return { status: response.status, data: await response.json() };
}
try {
  const { rows: [slot] } = await f.db.query(`SELECT sl.id FROM slots sl JOIN services s ON s.id=sl.service_id
    WHERE s.reference_key='laro-mug' AND sl.starts_at IS NOT NULL ORDER BY sl.starts_at LIMIT 1`);
  const slotId = Number(slot.id);
  const before = (await api('/api/slots/' + slotId)).data;
  assert.equal(before.remainingSeats, 4);

  await page.goto(f.base + '/');
  await page.locator('#featured a[href*="detail.html"]').first().waitFor();
  await shot('01-home.png', 'Home and the real SlotDrop visual identity; course simulation labels retained.');

  await page.goto(f.base + '/browse.html');
  await page.locator('#results a[href*="detail.html"]').first().waitFor();
  await shot('02-browse.png', 'Grouped workshop discovery with actual reference photographs and classroom offers.');

  await page.goto(f.base + '/detail.html?slotId=' + slotId);
  await page.locator('#continue').waitFor();
  await shot('03-workshop-detail.png', 'Laro reference workshop, actual terms, price and selected session.');

  await page.locator('#continue').click();
  await page.waitForFunction(() => !document.querySelector('#continue').disabled);
  await page.locator('#quantity').fill('2');
  await page.waitForFunction(() => !document.querySelector('#continue').disabled);
  await page.locator('#continue').click();
  await page.waitForURL(/checkout\.html\?/);
  await page.waitForFunction(() => !document.querySelector('#acceptPrice').disabled);
  const checkout = page.url();
  const holdId = new URL(checkout).searchParams.get('holdId');
  assert.equal((await api('/api/slots/' + slotId)).data.remainingSeats, 2);

  await page.goBack();
  await page.waitForFunction(() => /held for you/.test(document.querySelector('#holdStatus').textContent));
  await shot('04-selection-held.png', 'Two seats held by the server; the visible countdown belongs to this actual local hold.');
  await page.locator('#continue').click();
  await page.waitForURL(/checkout\.html\?/);
  await page.waitForFunction(() => !document.querySelector('#acceptPrice').disabled);
  await page.locator('[name="customerName"]').fill('Demo guest');
  await page.locator('[name="customerEmail"]').fill('demo@example.com');
  await page.locator('#acceptPrice').check();
  await shot('05-checkout-held.png', 'Held Checkout: two buddy seats at PHP 2,565 each, PHP 5,130 total, fictional guest and simulated payment.');
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await shot('10-mobile-checkout.png', 'The same real held Checkout at a 390px phone width.', { fullPage: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('#submit').click();
  await page.waitForURL(/confirmation\.html\?id=/);
  await page.waitForFunction(() => document.querySelector('#receipt').textContent.includes('Hold reference'));
  const receiptId = new URL(page.url()).searchParams.get('id');
  const receipt = (await api('/api/bookings/' + receiptId)).data;
  assert.equal(receipt.holdId, holdId);
  assert.equal(receipt.totalPriceCentavos, 513000);
  await shot('06-saved-receipt.png', 'Actual saved local receipt, matching hold reference, PHP 5,130 total; keep the real generated IDs.');

  await page.goto(f.base + '/owner.html');
  await page.waitForFunction(id => document.querySelector('#bookings').textContent.includes(id), receiptId);
  await shot('07-owner-metrics.png', 'Actual local Owner metrics and the saved transaction; these values are synthetic examples, not platform sales.');
  await page.locator('#bookings').scrollIntoViewIfNeeded();
  await shot('07b-owner-saved-row.png', 'The same receipt ID in the actual Owner booking table.');

  const fresh = (await api('/api/holds', { method: 'POST', body: JSON.stringify({ requestId: randomUUID(), slotId, quantity: 1 }) })).data;
  now += 11 * 60 * 1000;
  const expired = '/checkout.html?' + new URLSearchParams({ slotId, quantity: '1', holdId: fresh.id, expiresAt: fresh.expiresAt, serverNow: fresh.serverNow });
  await page.goto(f.base + expired);
  await page.waitForFunction(() => /expired/i.test(document.querySelector('#status').textContent));
  assert.equal(await page.locator('#submit').isDisabled(), true);
  await shot('08-expired-hold.png', 'An actual expired local hold refuses Checkout. A controlled fixture clock prepares expiry; production rules are unchanged.');

  await page.goto(f.base + '/selection.html?' + new URLSearchParams({ slotId, quantity: '3' }));
  // A prior converted hold restores its old quantity before being cleared.
  // Explicitly type the refusal quantity after that recovery finishes.
  await page.waitForFunction(() => !document.querySelector('#quantity').disabled && !document.querySelector('#continue').disabled);
  await page.locator('#quantity').fill('3');
  await page.waitForFunction(() => document.querySelector('#continue').disabled
    && /seats/i.test(document.querySelector('#status').textContent)
    && !document.querySelector('#status').textContent.includes('Checking price'));
  assert.equal(await page.locator('#continue').isDisabled(), true);
  await shot('09-seat-refusal.png', 'Three seats requested when only two remain: visible server refusal and no extra saved booking.');
  const count = Number((await f.db.query('SELECT COUNT(*) AS n FROM bookings')).rows[0].n);
  assert.equal(count, 1);
  assert.deepEqual(errors, []);
  manifest.proof = { slotId, holdId, receiptId, totalCentavos: 513000, savedBookings: count, remainingSeats: 2, uncaughtPageErrors: 0 };
  for (const name of ['laro-mug.webp', 'bumi-mug.webp'])
    await copyFile(new URL('../public/images/workshops/' + name, import.meta.url), join(output, 'brand', name));
  for (const name of ['SpaceGrotesk700.ttf', 'DMSans400.ttf', 'DMSans700.ttf'])
    await copyFile(new URL('../public/fonts/' + name, import.meta.url), join(output, 'brand', name));
  await writeFile(join(output, 'SCREENSHOT_PROVENANCE.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(JSON.stringify({ screenshots: manifest.screenshots.length, output, proof: manifest.proof }));
} finally {
  await context.close(); await browser.close(); await f.close();
}
