import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { fixture } from './helpers.js';

async function json(f, path, method = 'GET', body, headers = {}) {
  const response = await fetch(f.base + path, { method,
    headers: { 'Content-Type': 'application/json', ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: response.status, data: await response.json(), headers: response.headers };
}
const resetPath = '/api/owner/reset-bookings';
const resetBody = preview => ({ bookingIds: preview.bookingIds, holdIds: preview.holdIds, confirmation: 'RESET DEMO BOOKINGS' });
const bookingBody = (quantity = 1, extra = {}) => ({ requestId: randomUUID(), slotId: 1, quantity,
  customerName: 'Reset fixture', customerEmail: 'reset@example.com', paymentMethod: 'mock_card',
  expectedTotalCentavos: quantity === 1 ? 160000 : quantity * 152000, ...extra });

test('demo reset is explicitly disabled by default, including its catalog control', async () => {
  const f = await fixture();
  try {
    assert.equal((await json(f, '/api/owner/catalog')).data.demoResetEnabled, false);
    for (const method of ['GET', 'POST']) {
      const result = await json(f, resetPath, method, method === 'POST' ? resetBody({ bookingIds: [], holdIds: [] }) : undefined);
      assert.equal(result.status, 403);
      assert.equal(result.data.error.code, 'DEMO_RESET_DISABLED');
    }
  } finally { await f.close(); }
});

test('reset restores booked and held seats atomically, preserves receipts and never replays into newer sales', async () => {
  const f = await fixture({ demoResetEnabled: true });
  try {
    const request = bookingBody(2);
    const receipt = await json(f, '/api/bookings', 'POST', request);
    assert.equal(receipt.status, 201);
    const hold = await json(f, '/api/holds', 'POST', { requestId: randomUUID(), slotId: 1, quantity: 1 });
    assert.equal(hold.status, 201);
    const preview = await json(f, resetPath);
    assert.equal(preview.headers.get('cache-control'), 'no-store');
    assert.equal(preview.data.bookedSeats, 2);
    assert.equal(preview.data.heldSeats, 1);
    const before = (await f.db.query('SELECT * FROM bookings')).rows[0];
    const savedSlot = (await f.db.query('SELECT * FROM slots WHERE id=1')).rows[0];
    const reset = await json(f, resetPath, 'POST', resetBody(preview.data));
    assert.equal(reset.status, 200);
    assert.deepEqual(reset.data, { cancelledBookings: 1, releasedHolds: 1, restoredSeats: 3 });
    assert.equal((await json(f, '/api/slots/1')).data.remainingSeats, 4);
    assert.equal((await json(f, '/api/metrics')).data.bookingCount, 0);
    const after = (await f.db.query('SELECT * FROM bookings')).rows[0];
    assert.deepEqual(after, { ...before, status: 'cancelled' });
    assert.deepEqual((await f.db.query('SELECT * FROM slots WHERE id=1')).rows[0], savedSlot);
    const replayed = await json(f, '/api/bookings', 'POST', request);
    assert.equal(replayed.status, 200);
    assert.deepEqual(replayed.data, { ...receipt.data, status: 'cancelled' });
    assert.equal((await json(f, '/api/holds/' + hold.data.id)).data.status, 'released');
    const newer = await json(f, '/api/bookings', 'POST', bookingBody());
    const newHold = await json(f, '/api/holds', 'POST', { requestId: randomUUID(), slotId: 1, quantity: 1 });
    assert.equal(newer.status, 201);
    assert.equal(newHold.status, 201);
    const retry = await json(f, resetPath, 'POST', resetBody(preview.data));
    assert.deepEqual(retry.data, { cancelledBookings: 0, releasedHolds: 0, restoredSeats: 0 });
    assert.equal((await json(f, '/api/bookings/' + newer.data.id)).data.status, 'confirmed');
    assert.equal((await json(f, '/api/holds/' + newHold.data.id)).data.status, 'active');
    assert.equal((await json(f, '/api/slots/1')).data.remainingSeats, 2);
  } finally { await f.close(); }
});

test('previewed hold converted before reset keeps its later booking and converted link', async () => {
  const f = await fixture({ demoResetEnabled: true });
  try {
    const hold = await json(f, '/api/holds', 'POST', { requestId: randomUUID(), slotId: 1, quantity: 1 });
    const preview = (await json(f, resetPath)).data;
    const receipt = await json(f, '/api/bookings', 'POST', bookingBody(1, { holdId: hold.data.id }));
    assert.equal(receipt.status, 201);
    assert.deepEqual((await json(f, resetPath, 'POST', resetBody(preview))).data,
      { cancelledBookings: 0, releasedHolds: 0, restoredSeats: 0 });
    assert.equal((await json(f, '/api/bookings/' + receipt.data.id)).data.status, 'confirmed');
    assert.equal((await json(f, '/api/holds/' + hold.data.id)).data.status, 'converted');
    const next = (await json(f, resetPath)).data;
    await json(f, resetPath, 'POST', resetBody(next));
    const row = (await f.db.query('SELECT * FROM seat_holds WHERE id=$1', [hold.data.id])).rows[0];
    assert.equal(row.status, 'converted');
    assert.equal(row.booking_id, receipt.data.id);
  } finally { await f.close(); }
});

test('invalid or cross-site resets leave all inventory unchanged', async () => {
  const f = await fixture({ demoResetEnabled: true });
  try {
    await json(f, '/api/bookings', 'POST', bookingBody());
    const preview = (await json(f, resetPath)).data;
    const body = resetBody(preview);
    for (const patch of [{ confirmation: false }, { bookingIds: ['bad'] }, { holdIds: null },
      { bookingIds: [...body.bookingIds, ...body.bookingIds] }, { all: true },
      { holdIds: Array.from({ length: 201 }, () => randomUUID()) }]) {
      assert.equal((await json(f, resetPath, 'POST', { ...body, ...patch })).status, 400);
    }
    assert.equal((await json(f, resetPath, 'POST', body, { Origin: 'https://different.example' })).status, 403);
    assert.equal((await json(f, resetPath, 'POST', body, { 'Sec-Fetch-Site': 'cross-site' })).status, 403);
    assert.equal((await json(f, '/api/metrics')).data.bookingCount, 1);
    assert.equal((await json(f, resetPath, 'POST', body, { Origin: f.base })).status, 200);
  } finally { await f.close(); }
});

test('a database failure rolls back cancellation and leaves the reset snapshot retryable', async () => {
  const f = await fixture({ demoResetEnabled: true });
  try {
    await json(f, '/api/bookings', 'POST', bookingBody());
    const preview = (await json(f, resetPath)).data;
    const transaction = f.db.transaction;
    f.db.transaction = run => transaction(client => run({ query(sql, values) {
      if (sql.startsWith('UPDATE seat_holds')) throw new Error('Injected reset failure');
      return client.query(sql, values);
    } }));
    assert.equal((await json(f, resetPath, 'POST', resetBody(preview))).status, 500);
    assert.equal((await json(f, '/api/metrics')).data.bookingCount, 1);
    f.db.transaction = transaction;
    assert.equal((await json(f, resetPath, 'POST', resetBody(preview))).data.cancelledBookings, 1);
  } finally { await f.close(); }
});

test('PostgreSQL reset and hold conversion serialize on the session without cancelling a later booking', { skip: !process.env.TEST_DATABASE_URL }, async () => {
  const f = await fixture({ demoResetEnabled: true });
  try {
    await f.db.query('UPDATE slots SET capacity=1 WHERE id=1');
    const hold = await json(f, '/api/holds', 'POST', { requestId: randomUUID(), slotId: 1, quantity: 1 });
    const preview = (await json(f, resetPath)).data;
    const [reset, booking] = await Promise.all([
      json(f, resetPath, 'POST', resetBody(preview)),
      json(f, '/api/bookings', 'POST', bookingBody(1, { holdId: hold.data.id })),
    ]);
    assert.equal(reset.status,200);
    assert.ok([201,409].includes(booking.status));
    const slot = (await json(f, '/api/slots/1')).data;
    assert.equal(slot.confirmedSeats, booking.status === 201 ? 1 : 0);
    assert.equal(slot.heldSeats,0);
    assert.equal(slot.remainingSeats, booking.status === 201 ? 0 : 1);
    if (booking.status === 201) assert.equal((await json(f, '/api/bookings/' + booking.data.id)).data.status,'confirmed');
  } finally { await f.close(); }
});
