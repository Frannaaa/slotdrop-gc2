// Classroom demo only. Preserve receipt evidence and reset only the previewed IDs.
import { invalid, object, safeNumber, uuid } from '../lib/validation.js';

const LIMIT = 200;
export const RESET_CONFIRMATION = 'RESET DEMO BOOKINGS';

function ids(value, name) {
  if (!Array.isArray(value) || value.length > LIMIT) invalid(name + ' must be a list of at most 200 UUIDs.');
  const result = value.map(id => uuid(id, name));
  if (new Set(result).size !== result.length) invalid(name + ' must not contain duplicates.');
  return result;
}

export async function previewDemoReset(db, now) {
  const { rows: bookings } = await db.query("SELECT id,quantity FROM bookings WHERE status='confirmed' ORDER BY created_at,id LIMIT 201");
  const { rows: holds } = await db.query("SELECT id,quantity FROM seat_holds WHERE status='active' AND expires_at > $1 ORDER BY created_at,id LIMIT 201", [now]);
  return {
    bookingIds: bookings.slice(0, LIMIT).map(row => row.id),
    holdIds: holds.slice(0, LIMIT).map(row => row.id),
    bookedSeats: bookings.slice(0, LIMIT).reduce((sum, row) => sum + safeNumber(row.quantity), 0),
    heldSeats: holds.slice(0, LIMIT).reduce((sum, row) => sum + safeNumber(row.quantity), 0),
    hasMore: bookings.length > LIMIT || holds.length > LIMIT,
  };
}

export async function resetDemoBookings(db, body, clock) {
  object(body, ['bookingIds', 'holdIds', 'confirmation']);
  if (body.confirmation !== RESET_CONFIRMATION) invalid('Confirm the demo booking reset first.');
  const bookingIds = ids(body.bookingIds, 'bookingIds');
  const holdIds = ids(body.holdIds, 'holdIds');
  return db.transaction(async client => {
    // Same lock as booking creation, conversion, offer edits and hold release.
    // Stable order also serializes overlapping bulk resets without deadlocks.
    await client.query(`SELECT id FROM slots WHERE id IN (
      SELECT slot_id FROM bookings WHERE id=ANY($1::uuid[])
      UNION SELECT slot_id FROM seat_holds WHERE id=ANY($2::uuid[])
    ) ORDER BY id FOR UPDATE`, [bookingIds, holdIds]);
    const now = clock();
    const { rows: bookings } = await client.query("UPDATE bookings SET status='cancelled' WHERE id=ANY($1::uuid[]) AND status='confirmed' RETURNING quantity", [bookingIds]);
    const { rows: holds } = await client.query("UPDATE seat_holds SET status='released' WHERE id=ANY($1::uuid[]) AND status='active' RETURNING quantity,expires_at", [holdIds]);
    const bookedSeats = bookings.reduce((sum, row) => sum + safeNumber(row.quantity), 0);
    const heldSeats = holds.filter(row => new Date(row.expires_at) > now).reduce((sum, row) => sum + safeNumber(row.quantity), 0);
    return { cancelledBookings: bookings.length, releasedHolds: holds.length, restoredSeats: bookedSeats + heldSeats };
  });
}
