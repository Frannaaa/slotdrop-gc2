// Fran: integration checks use real pages/routes with a disposable database only.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { fixture } from '../tests/helpers.js';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ headless: true,
  ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}),
});
const report = { checkedAt: new Date().toISOString(), sourceCommit: process.env.GITHUB_SHA || 'local working tree',
  environment: 'Actual Chromium, HTTP routes and disposable PGlite/PostgreSQL fixtures. Controlled server clock for expiry; no deployed writes.', checks: [] };
async function check(name, run) {
  let now = Date.now();
  const f = await fixture({ clock: () => new Date(now) });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [], calls = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if (r.method() === 'POST') calls.push({ path: new URL(r.url()).pathname, body: r.postData() }); });
  const json = async (path, options) => {
    const response = await fetch(f.base + path, { headers: { 'Content-Type': 'application/json' }, ...options });
    return { status: response.status, data: await response.json() };
  };
  const count = async () => Number((await f.db.query('SELECT COUNT(*) AS n FROM bookings')).rows[0].n);
  const holdCount = async () => Number((await f.db.query('SELECT COUNT(*) AS n FROM seat_holds')).rows[0].n);
  const heldCheckout = async (quantity = 1) => {
    await page.goto(f.base + '/detail.html?slotId=1');
    await page.locator('#continue').click();
    await page.waitForFunction(() => !document.querySelector('#continue').disabled);
    if (quantity !== 1) {
      await page.locator('#quantity').fill(String(quantity));
      await page.waitForFunction(() => !document.querySelector('#continue').disabled);
    }
    await page.locator('#continue').click();
    await page.waitForURL(/checkout\.html\?/);
    await page.waitForFunction(() => !document.querySelector('#acceptPrice').disabled);
    return new URL(page.url()).searchParams.get('holdId');
  };
  const fill = async () => {
    await page.locator('[name="customerName"]').fill('Final integration fixture');
    await page.locator('[name="customerEmail"]').fill('final-fixture@example.com');
    await page.locator('#acceptPrice').check();
  };
  const submit = async () => { await fill(); await page.locator('#submit').click(); };
  try {
    const evidence = await run({ f, context, page, calls, json, count, holdCount, heldCheckout, fill, submit,
      advance: ms => { now += ms; } });
    assert.deepEqual(errors, [], 'No uncaught JavaScript errors');
    report.checks.push({ name, status: 'passed', ...evidence });
  } catch (error) {
    report.checks.push({ name, status: 'failed', error: error.message, pageErrors: errors });
    console.error(name + ': ' + error.message);
  } finally { await context.close(); await f.close(); }
  console.log(JSON.stringify(report.checks.at(-1)));
}

try {
  await check('Full Browse flow, five-field handoff, own-held zero availability and duplicate Confirm', async t => {
    await t.page.goto(t.f.base + '/browse.html');
    await t.page.locator('#results a[href*="detail.html"]').first().click();
    await t.page.locator('#continue').click();
    await t.page.waitForFunction(() => !document.querySelector('#continue').disabled);
    await t.page.locator('#quantity').fill('4');
    await t.page.waitForFunction(() => !document.querySelector('#continue').disabled);
    await t.page.locator('#continue').click();
    await t.page.waitForURL(/checkout\.html\?/);
    await t.page.waitForFunction(() => !document.querySelector('#acceptPrice').disabled);
    const params = new URL(t.page.url()).searchParams;
    assert.deepEqual([...params.keys()].sort(), ['expiresAt','holdId','quantity','serverNow','slotId']);
    const holdId = params.get('holdId');
    assert.equal((await t.json('/api/slots/1')).data.remainingSeats, 0);
    await t.fill();
    await t.page.locator('#submit').evaluate(button => { button.click(); button.click(); button.click(); });
    await t.page.waitForURL(/confirmation\.html\?id=/);
    await t.page.waitForFunction(() => document.querySelector('#receipt').textContent.includes('Hold reference'));
    assert.equal(await t.count(), 1);
    assert.equal(t.calls.filter(x => x.path === '/api/bookings').length, 1);
    const id = new URL(t.page.url()).searchParams.get('id');
    assert.equal((await t.json('/api/bookings/' + id)).data.holdId, holdId);
    assert.equal((await t.json('/api/slots/1')).data.remainingSeats, 0, 'Held seats move to booked seats exactly once');
    for (const width of [320,390]) {
      await t.page.setViewportSize({ width, height: 844 });
      assert.ok(await t.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    }
    await t.page.reload();
    await t.page.waitForFunction(() => document.querySelector('#receipt').textContent.includes('Hold reference'));
    assert.equal(await t.count(), 1);
    await t.page.goBack({ waitUntil: 'commit' });
    await t.page.waitForURL(/selection\.html\?/);
    try { await t.page.waitForFunction(() => !document.querySelector('#quantity').disabled); }
    catch (error) {
      throw new Error('Back after save: ' + JSON.stringify(await t.page.evaluate(() => ({
        status:document.querySelector('#status').textContent,
        hold:document.querySelector('#holdStatus').textContent,
        quantity:document.querySelector('#quantity').value,
      }))));
    }
    return { holdId, receiptId: id, bookings: 1, bookingPosts: 1, publicSeatsWhileHeld: 0 };
  });
  await check('Back after a one-seat save returns to usable Selection without a stale hold', async t => {
    await t.heldCheckout(); await t.submit(); await t.page.waitForURL(/confirmation\.html\?id=/);
    await t.page.goBack({ waitUntil:'commit' }); await t.page.waitForURL(/selection\.html\?/);
    await t.page.waitForFunction(() => !document.querySelector('#quantity').disabled && !document.querySelector('#continue').disabled);
    assert.doesNotMatch(await t.page.locator('#holdStatus').textContent(), /held for you/i);
    assert.equal(await t.holdCount(),1); assert.equal(await t.count(),1);
    return { continueEnabled:true, staleHoldCleared:true, holdRows:1, bookings:1 };
  });
  await check('Checkout refresh ignores forged URL clocks and creates no second hold', async t => {
    const id = await t.heldCheckout();
    const before = (await t.json('/api/holds/' + id)).data;
    const url = new URL(t.page.url());
    url.searchParams.set('expiresAt', '2099-01-01T00:00:00Z');
    url.searchParams.set('serverNow', '2000-01-01T00:00:00Z');
    await t.page.goto(url.href);
    await t.page.waitForFunction(() => !document.querySelector('#acceptPrice').disabled);
    assert.match(await t.page.locator('#holdStatus').textContent(), /held for you/i);
    assert.equal(await t.holdCount(), 1);
    assert.equal((await t.json('/api/holds/' + id)).data.expiresAt, before.expiresAt);
    assert.equal(t.calls.filter(x => x.path === '/api/holds').length, 1);
    for (const width of [320,390]) {
      await t.page.setViewportSize({ width, height: 844 });
      assert.ok(await t.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    }
    return { holdId: id, expiresAt: before.expiresAt, holdRows: 1 };
  });
  await check('Lost hold response and Selection refresh replay one reservation request', async t => {
    let lost=false;
    await t.page.route('**/api/holds',async route=>{
      if(!lost&&route.request().method()==='POST'){lost=true;await route.fetch();await route.abort('failed');}
      else await route.continue();
    });
    await t.page.goto(t.f.base+'/selection.html?slotId=1&quantity=1');
    await t.page.waitForFunction(()=>!document.querySelector('#continue').disabled);
    await t.page.locator('#continue').click();
    await t.page.waitForFunction(()=>document.querySelector('#continue').textContent==='Retry seat hold');
    assert.equal(await t.holdCount(),1);
    await t.page.reload();
    await t.page.waitForFunction(()=>!document.querySelector('#continue').disabled);
    await t.page.locator('#continue').click(); await t.page.waitForURL(/checkout\.html\?/);
    await t.page.waitForFunction(()=>!document.querySelector('#acceptPrice').disabled);
    const posts=t.calls.filter(x=>x.path==='/api/holds');
    assert.equal(posts.length,2); assert.equal(posts[0].body,posts[1].body);
    assert.equal(await t.holdCount(),1); assert.equal(await t.count(),0);
    return {holdRows:1,identicalRequest:true,bookings:0};
  });
  await check('A rate-limited retry after a lost hold response keeps one reservation identity', async t => {
    let attempts = 0;
    await t.page.route('**/api/holds', async route => {
      if (route.request().method() !== 'POST') return route.continue();
      attempts++;
      if (attempts === 1) {
        await route.fetch();
        return route.abort('failed');
      }
      if (attempts === 2) return route.fulfill({ status: 429, contentType: 'application/json',
        body: JSON.stringify({ error: { code: 'RATE_LIMITED', message: 'Hold traffic is high. Retry the same reservation.', retryAfterSeconds: 1 } }) });
      return route.continue();
    });
    await t.page.goto(t.f.base + '/selection.html?slotId=1&quantity=1');
    await t.page.waitForFunction(() => !document.querySelector('#continue').disabled);
    await t.page.locator('#continue').click();
    await t.page.waitForFunction(() => /Could not confirm your seat hold/.test(document.querySelector('#status').textContent));
    assert.equal(await t.holdCount(), 1);
    await t.page.locator('#continue').click();
    await t.page.waitForFunction(() => /Hold traffic is high/.test(document.querySelector('#status').textContent));
    await t.page.locator('#continue').click();
    await t.page.waitForURL(/checkout\.html\?/);
    await t.page.waitForFunction(() => !document.querySelector('#acceptPrice').disabled);
    const posts = t.calls.filter(x => x.path === '/api/holds');
    assert.equal(await t.holdCount(), 1, 'An uncertain hold retry must not reserve a second seat');
    assert.equal(posts.length, 3);
    assert.ok(posts.every(p => p.body === posts[0].body), 'All attempts preserve the first request ID and payload');
    assert.equal(await t.count(), 0);
    return { attempts, holdRows: 1, identicalRequest: true, bookings: 0 };
  });
  await check('Back restores the same hold; Change seats releases it before another hold', async t => {
    const id = await t.heldCheckout();
    await t.page.goBack();
    await t.page.waitForFunction(() => !document.querySelector('#continue').disabled);
    assert.equal(await t.page.locator('#quantity').isDisabled(), true);
    await t.page.locator('#changeSeats').click();
    await t.page.waitForFunction(() => !document.querySelector('#quantity').disabled && !document.querySelector('#continue').disabled);
    assert.equal((await t.json('/api/holds/' + id)).data.status, 'released');
    await t.page.locator('#quantity').fill('2');
    await t.page.waitForFunction(() => !document.querySelector('#continue').disabled);
    await t.page.locator('#continue').click();
    await t.page.waitForURL(/checkout\.html\?/);
    await t.page.waitForFunction(() => !document.querySelector('#acceptPrice').disabled);
    assert.notEqual(new URL(t.page.url()).searchParams.get('holdId'), id);
    assert.equal(await t.holdCount(), 2); assert.equal(await t.count(), 0);
    return { releasedHoldId: id, activeHoldId: new URL(t.page.url()).searchParams.get('holdId'), bookings: 0 };
  });
  await check('Expired, released and unknown holds refuse with no booking', async t => {
    const id = await t.heldCheckout();
    const checkoutUrl = t.page.url();
    t.advance(11*60*1000);
    await t.page.reload();
    await t.page.waitForFunction(() => /expired/i.test(document.querySelector('#status').textContent));
    assert.equal(await t.page.locator('#submit').isDisabled(), true);
    assert.equal(await t.count(), 0);
    assert.ok((await t.page.locator('#changeSelection').getAttribute('href')).includes('selection.html'));
    const fresh = (await t.json('/api/holds', { method:'POST', body:JSON.stringify({ requestId: randomUUID(), slotId:1, quantity:1 }) })).data;
    await t.json('/api/holds/'+fresh.id, { method:'DELETE' });
    const link = new URL(checkoutUrl); link.searchParams.set('holdId',fresh.id);
    await t.page.goto(link.href);
    await t.page.waitForFunction(() => /released/i.test(document.querySelector('#status').textContent));
    const matching=(await t.json('/api/holds',{method:'POST',body:JSON.stringify({requestId:randomUUID(),slotId:1,quantity:1})})).data;
    link.searchParams.set('holdId',matching.id); link.searchParams.set('slotId','2');
    await t.page.goto(link.href);
    await t.page.waitForFunction(()=>/does not match/i.test(document.querySelector('#status').textContent));
    link.searchParams.set('slotId','1'); link.searchParams.set('holdId','not-a-hold-id');
    await t.page.goto(link.href);
    await t.page.waitForFunction(()=>/valid hold reference/i.test(document.querySelector('#status').textContent));
    link.searchParams.set('holdId',randomUUID()); await t.page.goto(link.href);
    await t.page.waitForFunction(() => /not found/i.test(document.querySelector('#status').textContent));
    assert.equal(await t.count(),0);
    return { bookings:0, states:['expired','released','mismatched','malformed','unknown'] };
  });
  await check('Lost booking response, Refresh and later expiry recover the original receipt', async t => {
    const id = await t.heldCheckout();
    let lost = false;
    await t.page.route('**/api/bookings', async route => {
      if (!lost && route.request().method()==='POST') { lost=true; await route.fetch(); await route.abort('failed'); }
      else await route.continue();
    });
    await t.submit();
    await t.page.waitForFunction(() => document.querySelector('#submit').textContent==='Retry booking');
    assert.equal(await t.count(),1);
    const original = t.calls.find(x=>x.path==='/api/bookings').body;
    t.advance(11*60*1000); await t.page.reload();
    await t.page.waitForFunction(() => document.querySelector('#submit').textContent==='Retry booking');
    await t.page.locator('#submit').click();
    await t.page.waitForURL(/confirmation\.html\?id=/);
    const posts=t.calls.filter(x=>x.path==='/api/bookings');
    assert.equal(posts.length,2); assert.equal(posts[1].body,original);
    assert.equal(await t.count(),1);
    return { holdId:id, bookings:1, identicalRequest:true };
  });
  await check('Manual retry after bounded 429 retries retains the exact booking body', async t => {
    await t.heldCheckout(); let attempts=0;
    await t.page.route('**/api/bookings', async route => {
      attempts++;
      if (attempts<=2) await route.fulfill({ status:429, contentType:'application/json',
        body:JSON.stringify({ error:{ code:'RATE_LIMITED', message:'Wait', retryAfterSeconds:1 } }) });
      else await route.continue();
    });
    await t.submit();
    await t.page.waitForFunction(() => document.querySelector('#submit').textContent==='Retry booking');
    assert.equal(await t.count(),0);
    await t.page.locator('#submit').click(); await t.page.waitForURL(/confirmation\.html\?id=/);
    const posts=t.calls.filter(x=>x.path==='/api/bookings');
    assert.equal(posts.length,3); assert.ok(posts.every(x=>x.body===posts[0].body));
    assert.equal(await t.count(),1);
    return { attempts, identicalRequest:true, bookings:1 };
  });
  await check('Legacy Checkout links remain usable and wrong hold quotes cannot enable Confirm', async t => {
    await t.page.goto(t.f.base+'/checkout.html?slotId=1&quantity=1');
    await t.page.waitForFunction(() => !document.querySelector('#acceptPrice').disabled);
    assert.equal(await t.holdCount(),0);
    const id=await t.heldCheckout();
    await t.page.route('**/api/pricing/quote?*', async route => {
      const response=await route.fetch(); const data=await response.json();
      await route.fulfill({ response, json:{...data,holdId:randomUUID()} });
    });
    await t.page.locator('#retry').click();
    await t.page.waitForFunction(() => /could not verify/i.test(document.querySelector('#status').textContent));
    assert.equal(await t.page.locator('#submit').isDisabled(),true); assert.equal(await t.count(),0);
    return { legacyQuoteLoaded:true, wrongHoldRefused:true, holdId:id, bookings:0 };
  });
  await check('Changed price requires a new acknowledgement before a single saved booking', async t => {
    await t.heldCheckout();
    await t.f.db.query('UPDATE slots SET offer_price_centavos=offer_price_centavos+1000 WHERE id=1');
    await t.submit();
    await t.page.waitForFunction(() => /price changed/i.test(document.querySelector('#status').textContent));
    assert.equal(await t.count(),0); assert.equal(await t.page.locator('#acceptPrice').isChecked(),false);
    await t.page.locator('#retry').click();
    await t.page.waitForFunction(() => !document.querySelector('#acceptPrice').disabled);
    await t.page.locator('#acceptPrice').check(); await t.page.locator('#submit').click();
    await t.page.waitForURL(/confirmation\.html\?id=/); assert.equal(await t.count(),1);
    return { refusedOldPrice:true, bookings:1 };
  });
} finally {
  await browser.close();
  report.passed=report.checks.filter(x=>x.status==='passed').length;
  report.failed=report.checks.filter(x=>x.status==='failed').length;
  await mkdir(new URL('../docs/evidence/',import.meta.url),{recursive:true});
  await writeFile(new URL('../docs/evidence/final-hold-browser.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
}
console.log(JSON.stringify({passed:report.passed,failed:report.failed}));
process.exitCode=report.failed?1:0;
