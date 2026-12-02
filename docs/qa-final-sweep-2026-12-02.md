# Final V2 follow-up sweep, 2 December 2026

This supplements the earlier Final audit and Owner QA. It checks the group Final Phase 2 V2 brief, not the separate individual React assignment. The reflection and candidate application are still on PR104 until independent review and release.

## Reflection

The expanded reflection has 1,728 body words, five numbered headings matching the five prompts, and exactly two A4 pages. It uses Times New Roman 10 pt with 10 pt body leading. Both final page images were inspected: no clipping, overlap, stranded heading or obscured footer. The last paragraph still ends in the numerical decision: retain a 10% one-studio pilot, use 27 of 64 released seats as the modeled break-even checkpoint, and grow only with positive contribution on both sides.

Added substance explains the discounted-last-seat business promise, why ten minutes is a testable design choice, why the demo reset preserves receipts, and the order of a simulated studio pilot, payment/refund readiness and growth. Modeled sales remain assumptions, not measured demand. The current review/deployment boundary remains explicit in the source metadata.

## Bug reproduced and fixed

Failing the Selection session-details request produced an error in the status line but left the details region saying “Loading session details.” A new regression test reproduced that failure before the fix. Selection now replaces that text with a readable error, keeps Continue disabled, and restores the session on Refresh quote. The details-loading message also starts after a restored hold is verified, so an unavailable hold read cannot strand that region in Loading. No booking is saved by this recovery.

## Measured local checks

| Check | Result |
|---|---|
| Full Node test suite | 193 total; 190 passed, 0 failed, 3 PostgreSQL-only skips |
| Syntax and whitespace | Passed |
| SQL scenarios | 8 groups passed |
| V2 tinker/browser checks | 11 passed, 0 failed |
| Dedicated hold/browser scenarios | 10 passed, 0 failed |
| Owner/browser scenarios | 8 passed, 0 failed |
| Actual HTTP Final rehearsal | 4 groups passed |
| Reflection layout and visual inspection | 2 pages; 1,728 words; TNR 10 pt; both pages inspected |

The browser runners used actual Chrome and actual HTTP routes with disposable PGlite data. They did not reset the deployed inventory. PostgreSQL CI separately verifies the lock/concurrency tests and container restart; its fresh result must pass before merge.

The first follow-up source passed all 193 tests on real PostgreSQL, with no skips, and its PR browser job passed. Its separate push browser job exposed a race in the existing test helper: a missing Checkout checkbox satisfied the optional-chain readiness predicate, allowing Back before Checkout navigation completed. The helper now waits for the exact destination URL and an existing enabled control before continuing. This fixes the test's synchronization; it does not add an arbitrary sleep or relax the expected Back outcome. Fresh branch CI is required after this correction.

The V2 checks cover all seven instructor tinker actions, Back after saving, receipt refresh by ID, duplicate Confirm, invalid input with no save, direct Detail links, unmatched search, request recovery and phone widths. The hold suite covers active/expired outcomes, own-held zero public availability, Back/Refresh, lost responses, expiry crossing a retry, bounded rate-limit recovery and price re-acknowledgement.

The new repeatable Owner browser runner verifies practice-first ordering, read-only past offers, invalid buddy-price guidance, persisted practice/dated edits, preserved cutoff/editor selection, reset preview/cancel/confirm, empty reset, preserved receipt snapshots and safe retry after losing a reset response. A new booking and hold created after that lost response remain active after retry. Owner error recovery and 320/375/390 px layouts also pass; tested controls are at least 44 CSS pixels high. No uncaught browser JavaScript errors were recorded.

## Remaining release and human evidence

The first fresh hosted preflight timed out on Health and Home (12 seconds per request); its other fourteen checks passed and found 21 discoverable offers. A repeat after warm-up passed all sixteen. The last observed scheduled health run was still December 2 at 07:43 UTC+8, despite the ten-minute cron configuration. The schedule therefore does not establish continuous warmth. Keep the local README startup as the reliable presentation/grading option, and open the deployed site in advance if using it. No paid host change or new external monitoring account was made.

Main's one-teammate-approval rule remains in force. After approval, merge the finished branch, verify the actual Render release commit, then tag reviewed main `final-v1.0`. The current hosted app is the prior reviewed main; candidate-only fixes are not described as live. The four uninterrupted room proofs, actual speaking/timing, slides, signed ranking ballot and submission cannot be certified by automated checks.
