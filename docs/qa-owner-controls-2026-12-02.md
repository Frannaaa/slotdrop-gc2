# Owner reset and offer editing verification

Scope: #102 and contract #103, based on main `6cfb87328fa9a3654c4221c2db6610c344c4d732`.

## Observed behavior and change

The deployed Owner catalog contained 174 sessions, with old dated sessions shown first and their Edit buttons disabled. Practice editing opened correctly. A price below the existing buddy rate was rejected by the pricing rule. This work does not claim an unexplained general PATCH outage was reproduced.

Current/practice offers now appear first; the historical archive is available through Show past sessions with a read-only explanation. Edit offer identifies the activity and date, focuses the price immediately, explains how to lower/clear the buddy rate, and keeps the saved offer selected. Refreshing an undated practice editor retains its no-cutoff explanation.

Reset demo bookings previews the exact confirmed booking IDs and active hold IDs. Confirmation cancels/releases only those records in one transaction, using the same session locks as booking and hold conversion. Receipts retain their IDs and amounts. Repeating a snapshot cannot reset later sales. No database reseed or schema change is used. The flag is off by default outside `npm run demo`.

## Automated checks

- Full local suite: `node --test --test-concurrency=2 tests/*.test.js`, 191 tests, 188 passed, zero failed, three real-PostgreSQL-only skips.
- After the final practice-hint fix: `node --test tests/owner-reset-ui.test.js tests/owner-clock.test.js tests/owner-toggle.test.js`, six passed, zero failed. This includes the newly added hint regression and exact-snapshot retry/malformed-preview cases.
- `node tools/check-syntax.mjs`: passed.
- `node tools/check-sql.mjs`: eight SQL scenario groups passed.
- `git diff --check`: passed.

API tests cover disabled mode, invalid/cross-site requests, booked and held inventory together, rollback after a database failure, cancelled receipt replay, preserving later bookings/holds, and preserving converted-hold links. PostgreSQL CI must also run the reset/conversion race with real row locks before merge.

## Actual Chrome checks

All mutations used an isolated in-memory PGlite fixture and the real HTTP routes. The deployed application and database were inspected read-only.

1. Opened the practice editor, attempted an invalid offer/buddy combination, then saved valid prices and capacity. The card changed and the same editor stayed selected. The earlier saved receipt kept its original amount.
2. Saved a dated offer price and observed the updated card and Session saved message.
3. Previewed two booked seats and one active held seat. Keep bookings cancelled the action without changing the receipt.
4. Confirmed reset: three seats restored, the practice card showed all five allocated seats available, confirmed bookings/revenue became zero, and the original receipt remained visible as cancelled with its original amounts.
5. Opened an empty reset preview: Confirm reset was disabled.
6. Checked a 375 by 812 viewport: no page overflow (document scroll width equalled client width), and visible reset/confirmation/save buttons were at least 48 CSS pixels high. Inspected the rendered phone confirmation.
7. Show past sessions revealed the disabled historical actions and the explanation to create a new dated offer. Restored the normal viewport afterward.
8. Reloaded the final frontend, verified the clearer client-side buddy-price message, saved with buddy pricing cleared, and reset one new fixture booking. The result reported one restored seat; saved amounts remained visible. No browser error logs were captured.

## Release boundary

The hosted group service deploys reviewed main after checks pass. Independent teammate review remains required by CONTRIBUTING.md. This branch does not change a submission tag or the separate individual-assignment repository. The public Owner/reset interface must only operate on simulated course data; it is not an authenticated production administration system.

## Final V2 follow-up

The December 2 checklist audit passed the current deployed 16-check read-only preflight and found 21 available offers. Source `ac0a26d` passed the existing V2 workflow with ten tinker/browser checks, ten dedicated hold/browser scenarios and four HTTP/Owner rehearsal groups. PostgreSQL CI and the new health/readiness workflow also passed. The generated two-page reflection and both page renders are committed as `77cda18`; both were visually inspected with no clipping. The active requirement mapping and remaining human/release gates are in [the Final audit](final-submission-audit.md). This records tested behavior and prepared files, not a completed room demonstration or Canvas submission.
