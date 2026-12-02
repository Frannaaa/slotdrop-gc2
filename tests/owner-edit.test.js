import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixture } from './helpers.js';
import { changedOfferFields } from '../public/js/owner-policy.js';

test('practice prices and capacity save without a date or cutoff while preserving buddy-price rules', async () => {
  const f = await fixture();
  try {
    await f.db.query('UPDATE slots SET starts_at=NULL,booking_closes_at=NULL WHERE id=1');
    const patch = async body => {
      const response = await fetch(f.base+'/api/slots/1', {
        method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
      });
      return { status:response.status, body:await response.json() };
    };
    const saved = await patch({capacity:20,offerPriceCentavos:150000,buddyPriceCentavos:140000});
    assert.equal(saved.status,200);
    assert.equal(saved.body.capacity,20);
    assert.equal(saved.body.startsAt,null);
    assert.equal(saved.body.bookingClosesAt,null);
    assert.equal(saved.body.offerPriceCentavos,150000);
    assert.equal(saved.body.buddyPriceCentavos,140000);
    assert.equal((await patch({offerPriceCentavos:130000})).status,400);
    assert.equal((await patch({offerPriceCentavos:130000,buddyPriceCentavos:null})).status,200);
  } finally { await f.close(); }
});

test('a stale price-only editor preserves a later pause, capacity and deadline change', async () => {
  const f = await fixture();
  try {
    const original = await (await fetch(f.base+'/api/slots/1')).json();
    const patch = async body => {
      const response = await fetch(f.base+'/api/slots/1',{
        method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
      });
      assert.equal(response.status,200);
      return response.json();
    };
    const deadline = new Date(Date.parse(original.bookingClosesAt)+15*60000).toISOString();
    await patch({status:'paused',capacity:8,bookingClosesAt:deadline});
    const draft = {
      capacity:original.capacity,offerPriceCentavos:161000,buddyPriceCentavos:original.buddyPriceCentavos,
      bookingClosesAt:original.bookingClosesAt,status:original.status
    };
    const saved = await patch(changedOfferFields(draft,original));
    assert.equal(saved.offerPriceCentavos,161000);
    assert.equal(saved.status,'paused');
    assert.equal(saved.capacity,8);
    assert.equal(saved.bookingClosesAt,deadline);
    assert.deepEqual(changedOfferFields({...draft,offerPriceCentavos:original.offerPriceCentavos},original),{});
    assert.deepEqual(changedOfferFields({...draft,buddyPriceCentavos:null},original),{offerPriceCentavos:161000,buddyPriceCentavos:null});
  } finally { await f.close(); }
});
