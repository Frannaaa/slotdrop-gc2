# API and screen contract

Requests and responses use JSON with camelCase fields. The [schema](schema.md) lists the corresponding PostgreSQL tables.

## Routes

| Method and path | Input | Success | Errors | Owner |
|---|---|---|---|---|
| GET /api/health | None | 200 {status:"ok",app:"SlotDrop"} | 503 if the production database or required tables are unavailable | Fran |
| GET /api/slots | q, category, area, when, people, type, tag, sort, page, limit, view | 200 array (including `[]`) by default, for `view=practice` or `view=closed`; for `view=workshops`, 200 `{workshops: [{serviceId, sessions}], hasNextPage}` | 400 bad filter | Fran |
| GET /api/slots/:id | Positive safe integer | 200 session | 400 malformed; 404 unknown | Fran |
| POST /api/holds | requestId UUID, slotId and quantity JSON integers | 201 new hold; 200 identical retry, including expired/released state | 400 invalid; 404 unknown slot; 409 unavailable seats or reused key with different selection | Fran |
| GET /api/holds/:id | UUID | 200 active/expired/released/converted hold | 400 malformed; 404 HOLD_NOT_FOUND | Fran |
| DELETE /api/holds/:id | UUID | 200 released or already expired/released hold | 400 malformed; 404 unknown; 409 HOLD_CONVERTED | Fran |
| POST /api/slots | Session fields below | 201 session | 400 invalid; 404 activity missing; 409 inactive activity or duplicate session | Fran |
| PATCH /api/slots/:id | Allowed edits below | 200 session | 400 invalid; 404 unknown; 409 session started, or capacity/cancellation/resumption conflict | Fran |
| GET /api/owner/catalog | None | 200 {services,slots,commissionBasisPoints,discoveryHours} | 500 unexpected failure | Fran |
| GET /api/bookings | None | 200 non-contact booking summaries | 500 unexpected failure | Fran |
| GET /api/metrics | None | 200 metrics object | 500 unexpected failure | Fran |
| GET /api/pricing/quote | slotId, quantity, optional holdId | 200 quote (plus holdId, holdExpiresAt when held) | 400 invalid/missing/extra field; 404 unknown slot or HOLD_NOT_FOUND; 409 SLOT_UNAVAILABLE/HOLD_MISMATCH/HOLD_EXPIRED/HOLD_RELEASED/HOLD_CONVERTED | Janelle |
| POST /api/bookings | Booking fields below, optional holdId | 201 created (hold converted); 200 identical retry | 400 invalid; 404 unknown slot or HOLD_NOT_FOUND; 409 SLOT_UNAVAILABLE/PRICE_CHANGED/REQUEST_KEY_CONFLICT/HOLD_MISMATCH/HOLD_EXPIRED/HOLD_RELEASED/HOLD_CONVERTED; 429 RATE_LIMITED with Retry-After | Janelle |
| GET /api/bookings/:id | UUID | 200 saved receipt | 400 malformed; 404 BOOKING_NOT_FOUND | Janelle |
| GET /api/activities | Optional q, type, area, tag | 200 sourced research with an offerings array | 400 bad filter | Fran |
| GET /api/providers/:id | Positive safe integer | 200 public studio reference and eligible demo slots | 400 malformed; 404 unknown or legacy fixture | Fran |
| POST /api/provider-applications | Pending application fields | 201 created; 200 identical retry | 400 invalid; 404 unknown referenced studio; 409 conflicting request key | Fran |
| GET /api/provider-applications/:id | UUID | 200 id, status and createdAt | 400 malformed; 404 unknown | Fran |

Database-backed APIs return `503 DATABASE_UNAVAILABLE` for recognized database failures. Unexpected server failures return `500 INTERNAL_ERROR`.

The [booking limiter](../server/middleware/booking-rate-limit.js) counts up to 30 POST attempts per IP in 60 seconds, including invalid requests. Render and Vercel use the client address provided by their respective ingress. When that address is missing or invalid, and when running locally, the limiter uses the connected socket. Counters live in memory. A `429 RATE_LIMITED` response gives `Retry-After` and `error.retryAfterSeconds`, both in seconds. Checkout waits and automatically retries the same body and request ID once. Receipt and Owner reads remain available. [Deployed retry evidence](challenges.md#too-many-requests)

## Discovery and session responses

Optional **pagination**: `GET /api/slots?page=1&limit=12`. Both fields are optional; supplying either enables bounded SQL pagination after all search/filter conditions. Default page is 1; default limit is 12; valid page is 1–10000 and limit is 1–50. An invalid, repeated or unsupported parameter returns 400; a page past the end returns 200 with `[]`. The default bookable view returns the full eligible array when both fields are omitted. The deployed session pagination evidence is in [Challenges](challenges.md#pagination).

- `q` searches provider and activity names, primary type, technique and inclusions by case-insensitive literal substring. Blank text is ignored. `area` matches the area name case-insensitively. Both fields accept up to 100 characters and reject null characters.
- `category` accepts `creative` or `active`. `type` accepts `pottery`, `painting`, `pilates`, `dance` or `other`. `tag` accepts `beginner`, `handbuilding`, `wheel-throwing`, `painting-included` or `materials-included`.
- `people` is 1–100. `sort` accepts `soonest`, `price-low` or `price-high`. Price order uses the applicable per-seat tier for the party. Browse exposes search, activity type, date, group size, sort and pagination. Invalid, duplicate or unsupported filters return 400.

`when` accepts `today`, `tomorrow` or `weekend` in Asia/Manila. On Sunday, the weekend includes the preceding Saturday. Date filters return dated offers, and the bookable view applies the 72-hour window. A search with no matches returns `200 []`.

The bookable list requires an active activity, an open offer, a session confirmed to run and enough seats for the requested group. Dated offers require a future start less than 72 hours away and a future booking cutoff. Three startup-created practice offers have no start or cutoff and appear first in the default order. Date filters return scheduled offers only.

`view=workshops` returns `{ workshops: [{ serviceId, sessions }], hasNextPage }` for Browse’s upcoming workshop list. Only this opt-in view changes the response shape. Each group contains its eligible dated slots in start-time order. Filters apply to dates first, then the server groups by service and pages the workshops. Soonest orders groups by their first date. Price sorting uses the lowest or highest eligible date price for the selected party size. Browse requests six workshops per page. The server checks for an additional group to supply `hasNextPage` in the same response.

`view=practice` returns eligible undated slots as the usual flat array. Browse loads them when someone opens **Practice bookings for grading** above the upcoming workshop filters.

`view=closed` lists dated, active, open, confirmed-to-run sessions whose cutoff has passed, including offers that sold out. The `people` filter uses total capacity in this view. Without an explicit sort, the most recent cutoffs appear first. The view always applies pagination. Browse fetches the latest 16 only when someone opens **Closed sessions**. Its cards say “Booking closed” or “Event ended” and link to read-only details. Closed offers still return 409 from a new quote or booking.

List and detail use the same session shape:

```text
id, serviceId, providerId, providerName, serviceName, category, city, area,
activityType, technique, inclusions, preparationNote, cancellationNote, studioReference,
durationMinutes, beginnerFriendly, startsAt, bookingClosesAt, capacity,
remainingSeats, confirmedSeats, heldSeats, originalPriceCentavos, offerPriceCentavos, buddyPriceCentavos,
discountPercent, status, serviceActive, recurrenceNote, runsAsScheduled, defaultBookingCutoffMinutes
```

Prices are per seat. discountPercent describes the standard offer versus the regular price. A null buddyPriceCentavos disables buddy pricing. A known unavailable session still returns 200 detail; the customer must not be allowed to book it. serviceActive identifies inactive activities, including when a session is opened through a direct link.

Practice offers have `startsAt: null` and `bookingClosesAt: null`. Their receipts have `sessionStartsAt: null`. The optional `studioReference.photo` contains alt text, credit and a link to the listing. Card images are served locally using the reference key. See [photo credits](reference/business-research-appendix.md#workshop-photo-credits).

The owner catalog includes paused and expired inventory. Its services include id, providerId, providerName, name, active and defaultBookingCutoffMinutes. Its discoveryHours value comes from the server configuration so the owner page can distinguish future inventory from offers already in discovery.

## Session creation and edits

POST accepts serviceId, startsAt, capacity, originalPriceCentavos, offerPriceCentavos, optional buddyPriceCentavos, optional bookingClosesAt and runsAsScheduled=true. IDs, quantities and prices must be JSON integers; timestamps must be valid ISO dates with a timezone and resolve to a UTC year from 0001 to 9999.

If bookingClosesAt is omitted, derive it from the activity default. Require now < cutoff < start. Providers may create sessions farther than 72 hours ahead; they become discoverable only inside the window. Provider and location come from the activity, not duplicated browser fields.

PATCH accepts only offerPriceCentavos, buddyPriceCentavos, capacity, bookingClosesAt and status=open/paused/cancelled. Lock the session row and count confirmed booked quantities before updating.

- Capacity cannot fall below confirmed seats plus active held seats.
- A new standard offer cannot leave an incompatible buddy rate; update or disable the buddy rate in the same request.
- A passed cutoff can close sales immediately.
- Moving a cutoff earlier shortens active holds. Closing immediately releases them; moving the cutoff later never renews an existing hold.
- Reopening paused or cancelled inventory requires an active activity, confirmation that the session will run and available seats. Dated offers must have a future cutoff and start. The service reads the current time after taking the row lock.
- Practice offers accept price, capacity and status edits. Their dates are set by startup, and a cutoff edit returns 400.
- Cancelling with confirmed bookings or active holds returns 409.
- Once the session starts, all offer edits return 409 SESSION_STARTED; the owner controls disable editing.
- Changing the start time is unsupported and returns 400.
- Existing receipt amounts and times stay unchanged.

All per-seat amounts are integers from 1 to 100,000,000 centavos. Require buddy < offer < regular when the buddy rate is enabled. The actual regular price must be checked with the provider; code cannot establish that it is genuine.

## Quote and booking contract

`remainingSeats` excludes active holds for every ordinary quote or booking. Both endpoints accept an optional `holdId`; without it they behave exactly as in GC2. With it, the server validates the hold and excludes only that own hold once (see Janelle's section below).

[Pricing](../server/services/pricing.js) and [booking](../server/services/bookings.js) share the same availability check and price quote. `GET /api/pricing/quote` accepts only slotId (positive integer) and quantity (1–100), each once. Price fields such as unitPriceCentavos or pricingType in the query return 400. A session that is inactive, paused, cancelled, not confirmed to run, outside the discovery window, past its cutoff or short of seats returns 409 SLOT_UNAVAILABLE. Prices always come from the slots table, never from the browser or published studio prices. POST /api/bookings reuses the same priceQuote() and checkBookable() functions.

A quote returns slotId, quantity, originalUnitPriceCentavos, offerUnitPriceCentavos, unitPriceCentavos, pricingType, groupSavingsCentavos, totalPriceCentavos, platformFeeCentavos, providerPayoutCentavos, discountPercent and quotedAt.

```text
unitPrice = stored buddy rate when quantity >= 2 and enabled; otherwise standard offer
pricingType = buddy or standard
groupSavings = (standard offer - unitPrice) * quantity
unitFee = Math.round(unitPrice * commissionBasisPoints / 10000)
total = unitPrice * quantity
platformFee = unitFee * quantity
providerPayout = total - platformFee
discountPercent = Math.round((regular - unitPrice) * 10000 / regular) / 100
```

The active rate is 1,000 basis points in [server/config/business.js](../server/config/business.js). [business-config.js](../public/js/business-config.js) owns the buddy threshold, tier and total calculation, fee rounding and discount math. Server quotes and browser previews reuse it. The server chooses the tier and fee from the stored prices and configured rate before saving. Money is stored in centavos, and commission is deducted from the studio’s share.

POST /api/bookings accepts requestId, slotId, quantity, customerName, customerEmail, paymentMethod and expectedTotalCentavos. Validate a UUID retry key, quantity 1–100, trimmed name 1–100 characters, trimmed basic email up to 254 characters, mock_card/pay_on_site and a nonnegative safe-integer acknowledged total. Reject unsupported price fields such as total with 400. Do not collect card numbers.

On one checked-out database client:

1. Begin and check for an existing retry key.
2. Lock the slot row, then recheck the key.
3. Recheck eligibility and confirmed seat quantities.
4. Select the stored tier and calculate totals.
5. Compare expectedTotalCentavos before inserting.
6. Insert receipt snapshots, commit and release the client.

Insufficient seats return 409 SLOT_UNAVAILABLE. A changed acknowledged amount returns 409 PRICE_CHANGED with a fresh quote (error.quote) before any insert. Checkout checks that the quote matches the session and quantity before asking for fresh acceptance. If the quote is unreadable or mismatched, the customer can refresh it.

An identical normalized retry returns its original receipt with 200, even after the session closes. Reusing the key with different details returns 409 REQUEST_KEY_CONFLICT. After a concurrent unique-key violation, roll back and compare the saved request rather than creating another booking. Checkout keeps the original request ID and body if a temporary failure or an invalid receipt leaves the save uncertain. It starts confirmation navigation once the receipt matches the requested session, seats, total and payment choice. Confirmation validates the receipt against the ID in the link and offers Reload for unreadable responses.

## Saved receipts and metrics

### Optional classroom reset

`GET /api/owner/catalog` includes `demoResetEnabled`. This is false unless explicitly configured with `DEMO_RESET_ENABLED=true` or started through `npm run demo`.

`GET /api/owner/reset-bookings` returns `{bookingIds,holdIds,bookedSeats,heldSeats,hasMore}` with `Cache-Control: no-store`. It previews up to 200 confirmed bookings and 200 active, unexpired holds. If `hasMore`, confirm this batch and preview again. No contact fields or retry keys are exposed.

`POST /api/owner/reset-bookings` accepts exactly `{bookingIds,holdIds,confirmation:"RESET DEMO BOOKINGS"}`. IDs must be distinct UUIDs within each list, at most 200 per list. The transaction locks affected slots in ascending order, cancels only listed confirmed bookings, releases only listed active holds, and returns `{cancelledBookings,releasedHolds,restoredSeats}`. Retrying this exact body is safe: records created later are untouched. Holds converted after the preview keep their new bookings. Existing converted-hold links, receipt amounts, dates, prices and allocations remain intact. Availability and confirmed-only metrics recalculate normally.

Disabled mode returns 403 `DEMO_RESET_DISABLED`; cross-site mutation attempts return 403 `RESET_ORIGIN_REJECTED`; invalid bodies return 400. Reset does not reopen expired/cancelled sessions and does not perform a real cancellation or refund. The app's public, unauthenticated Owner interface is suitable only for course demo data.

Public POST /api/bookings responses and GET /api/bookings/:id return an explicit saved receipt: id, slotId, quantity, paymentMethod, status, sessionStartsAt, originalUnitPriceCentavos, offerUnitPriceCentavos, unitPriceCentavos, pricingType, commissionBasisPoints, totalPriceCentavos, platformFeeCentavos, providerPayoutCentavos, createdAt, serviceName and providerName. Customer names/emails and requestId remain stored internally for validation and retry matching, but are omitted from all public booking responses. A public owner-list ID must not reveal contacts through receipt readback. Confirmation displays the booking reference and saved activity/amounts, without a guest-name field. Clients retain the retry key they generated; they never recover it from a public receipt.

Metrics use confirmed bookings only:

| Field | Calculation |
|---|---|
| bookingCount | Number of booking records, not seats |
| platformRevenueCentavos | Sum of saved commission |
| averageOrderValueCentavos | Rounded mean transaction total; zero when empty |
| topSellingService | {serviceId,serviceName,seatsSold}, ranked by sum of quantity; lowest ID breaks ties; null when empty |
| nearlyFullSessionCount | Active/open/running scheduled or practice offers with 1–25% of released capacity remaining; scheduled offers must still be in their booking window |

Payments are simulated. Platform revenue is modeled commission, not cash collected or total booking value.

## Errors and screens

Errors use {error:{code,message}}. Invalid JSON returns 400 INVALID_JSON; oversized bodies return 413 PAYLOAD_TOO_LARGE. Malformed encoded path parameters return 400 INVALID_PATH. Unsupported JSON charsets or content encodings return 415 UNSUPPORTED_MEDIA_TYPE. Recognized database connection failures return 503 DATABASE_UNAVAILABLE; unexpected SQL/programming errors still return 500. Routes not implemented in the current branch return 404 ROUTE_NOT_IMPLEMENTED. Unexpected messages, SQL and stack traces are not sent to the browser.

| Screen | URL | Frontend owner |
|---|---|---|
| Home | / | Cholo |
| Browse | /browse.html | Kirsten |
| Detail | /detail.html?slotId=1 | Kat (Kaithlyn) |
| Selection | /selection.html?slotId=1 | Kat (Kaithlyn) |
| Booking form | /checkout.html?slotId=1&quantity=2 | Kaitlyn |
| Confirmation | /confirmation.html?id=UUID | Kaitlyn |
| Owner workspace | /owner.html | Fran |

See the [submission checklist](gc2-submission-gate.md) for current deployment verification.

The owner workspace stops waiting after 15 seconds, including while reading a response body. Read failures allow Refresh data. A save timeout does not trigger an automatic retry; the page asks the owner to refresh and check whether the change was saved.

## Studio research and applications

The [published studio catalog](../public/data/studio-research.json) is served by `GET /api/activities`. A profile combines that provider’s published details with its eligible demo offers via `GET /api/providers/:id`.

`POST /api/provider-applications` takes `requestId`, optional `providerId`, `businessName`, `website`, `city`, `area`, `activityTypes`, `contactName`, `contactEmail`, `representativeRole`, `authorized` and `demoAcknowledged`. The server validates the public HTTPS URL, contact fields, supported activity types, representative role and the two confirmations. The serialized URL must fit the 2,048-character database limit. It saves a pending application and reuses its result for the same request and payload. The public readback exposes `id`, `status` and `createdAt`. [Application service](../server/services/providers.js) · [API tests](../tests/providers.test.js)


## Seat holds and teammate handoff

Fran's foundation implements `POST /api/holds`, `GET /api/holds/:id` and `DELETE /api/holds/:id`. These routes are available on the feature branch, not on the unchanged GC2 deployment until merged and deployed.

Create body:

```json
{"requestId":"f2cd42de-3ab6-4aec-9425-5a2d631841de","slotId":1,"quantity":2}
```

The flat response is `{id, slotId, quantity, status, expiresAt, serverNow, remainingSeats}`. `id` is the hold UUID. Times are ISO UTC timestamps. `remainingSeats` is public availability after this hold, so it does not include the customer's reserved seats. A new hold returns 201; an identical request returns 200 with its current state. A reused key with a different slot/quantity returns 409 `REQUEST_KEY_CONFLICT`. Replaying an expired or released request does not reserve again or move its expiry. A new intentional reservation uses a new request ID.

A hold is active only while its stored status is `active` and `expires_at > server time`. Otherwise its readback is `expired`, `released` or `converted`. Deleting an expired/released hold returns 200; deleting a converted one returns 409 `HOLD_CONVERTED`. Unknown IDs return 404 `HOLD_NOT_FOUND`; malformed UUIDs return 400. The server, not a browser countdown, releases expired inventory by excluding it from every availability query. Undated practice sessions remain reusable.

### Janelle: quote and conversion integration

Implemented in [pricing.js](../server/services/pricing.js), [bookings.js](../server/services/bookings.js) and `requireActiveHold()` in [holds.js](../server/services/holds.js). Tests: [hold-conversion.test.js](../tests/hold-conversion.test.js).

- `GET /api/pricing/quote?slotId=1&quantity=2&holdId=<uuid>` returns the normal quote plus `holdId` and `holdExpiresAt`.
- `POST /api/bookings` accepts optional `holdId` (UUID). The receipt and `GET /api/bookings/:id` return `holdId` (null for hold-free bookings).
- Order in one transaction: earlier request key → lock slot → lock hold → server clock → require same slot and quantity and an active, unexpired hold → `findSlot(client, slotId, now, holdId)` → `checkBookable()` / `priceQuote()` → compare `expectedTotalCentavos` → insert booking → set hold `converted` with `booking_id`. Any refusal rolls back both, so a stale-price refusal leaves the hold active.
- Refusals: 404 `HOLD_NOT_FOUND`; 409 `HOLD_MISMATCH` (other session or quantity), `HOLD_EXPIRED`, `HOLD_RELEASED`, `HOLD_CONVERTED`. Each message tells the customer to start a new reservation.
- `holdId` is part of the retry identity: the identical body returns the saved receipt (200) even after the hold expires; the same `requestId` with a different or missing `holdId` returns 409 `REQUEST_KEY_CONFLICT`.
- Frontend: send the same `holdId` in quote and booking, keep one `requestId` per Confirm attempt, and on `HOLD_EXPIRED` show the message and create a new hold.

### Kat, Kaitlyn and Kirsten

Kat creates/reuses one hold request key per chosen selection and hands `holdId`, `slotId` and quantity to Checkout. Kaitlyn uses `serverNow`/`expiresAt` for the countdown and always rechecks server state; client time never authorizes saving. Kirsten distinguishes `heldSeats`, `confirmedSeats` and `remainingSeats` in Browse/Owner. These client changes are pending teammate implementation.

[Actual create/read/release/expiry captures](evidence/final-api.json) use disposable local data. Refresh the evidence after full integration.

