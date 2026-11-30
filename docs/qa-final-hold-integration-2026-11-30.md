# Final hold integration sweep, 30 November 2026

## Scope and authorship

Janelle approved PR96 at `2331a02c6d6482ea8ac7d2ec53a57d2d9cc4000c`; it merged as main `a5d1af553f91f5484d3645a79f29aa916b4757ca`, now live on Render. This review branch retains Kaitlyn's PR99 head `5a2b4783a9ff1b4bec027d30b4b84102df5aeda7` and PR98 head `8ac7bb8664b6f045971d8807c6124366c3794694` in its merge history.

Fran adds the hold bridge to Kat's published Selection screen, resolves Confirmation against current receipt validation, and owns the following integration fixes and tests. Kat's reported local Final implementation was not published in the repository during this sweep and was not treated as inspected or used.

## Reproduced issues and fixes

- PR99 required a hold ID while the published Selection link supplied only slot ID and quantity. Selection now persists one reservation request before POST, recovers it safely after a lost response, and carries the five browser fields to Checkout. Existing hold-free Checkout links remain supported.
- Refresh re-reads the same server hold and expiry. Changing seats explicitly releases the old hold before reserving another; this avoids competing reservations for the same customer.
- Manual retry after the bounded 429 retry previously cleared the pending body. It now preserves the exact request ID and body through manual retry and Refresh, including an uncertain result followed by hold expiry.
- Checkout verifies hold identity in the quote and saved receipt. Browser timestamp hints do not become API parameters or extend a hold.
- Back after conversion could retain a stale hold countdown and hit HOLD_CONVERTED. Customer reads bypass browser cache, hold responses use Cache-Control: no-store, and Selection clears a changed hold and re-quotes once without creating another hold.
- PR98 conflicts with current Confirmation validation, practice-session labels and error recovery. The integration preserves those behaviors and adds its escaped hold-reference row. Tests cover present, null and missing hold references.
- PR99 removed existing Checkout regression cases. Those cases are restored, and its new locked-navigation test remains as a separate test file with Kaitlyn's work retained.

## Verification

- Syntax checks passed.
- Eight SQL scenario groups passed.
- Full local suite: **181 total, 179 passed, 0 failed, 2 PostgreSQL-only skips**. CI reruns the suite against real PostgreSQL 16, including those race tests.
- Transaction smoke passed: one saved receipt, Owner readback, exactly one booked-seat increment and identical-request replay.
- The backend Final API gate passed, including held conversion and Owner arithmetic.
- **10 instructor tinker/browser checks passed** in actual Chrome with a disposable PGlite fixture, including Back after save, receipt Refresh, invalid typed quantities, rapid Confirm and 320/390 px.
- **10 dedicated hold/browser scenarios passed**: full Browse-to-receipt flow; all seats held by one customer with zero public availability; Back after save; authoritative expiry after Refresh; lost hold-response replay; explicit release/change; expired/released/mismatched/malformed/unknown refusals; lost booking response then expiry/retry; manual 429 retry; legacy links/wrong-hold quote rejection; and price re-acceptance. Some scenarios check multiple related outcomes.
- The two browser reports contain no uncaught JavaScript errors. All writes used disposable local databases, not deployed data. Expiry cases advance the fixture's server clock; they do not change production hold duration.
- Reflection: **two A4 pages, Times New Roman 10 pt, 10 pt leading/single spacing, 1,500 words**. Both rendered pages were visually inspected with no clipping. Its 10% commission and 27-of-64-seat numerical decision remain unchanged.

Measured reports: `docs/evidence/v2-browser.json`, `docs/evidence/final-hold-browser.json`, and `docs/evidence/reflection-v2-layout.json`. Local reports identify the working tree; CI binds its rerun/artifacts to the reviewed commit.

## Release gates

The new frontend is verified locally and submitted for independent review. It is not yet a reviewed main/deployed release. After teammate approval and green CI, merge, verify the deployed commit and four live proofs, then create `final-v1.0` without moving `gc2-v1.0`. The actual slide deck, timed group rehearsals, peer ballot and Canvas submission remain human completion steps. Chonel's approved absence is unchanged.

The written timing now follows Janelle's review: Kirsten 1:30 for architecture, Janelle 3:00 for Checkout through refusal, Kat/Kaitlyn 3:00 for the USP, and Fran covers the opening, live navigation, system trace and numerical close. Actual slide assembly remains deferred.
