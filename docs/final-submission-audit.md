# Final V2 release audit, 2 December 2026

This is the active checklist for the supplied Final Project Phase 2 V2 brief. Historical November QA reports remain unchanged. The separate individual React/Supabase assignment and its ia-b-v1.0 tag are not the group Final.

The [latest December 2 follow-up](qa-final-sweep-2026-12-02.md) supersedes the earlier reflection size and browser counts below: 1,728 words, five headings, two inspected pages; eleven V2, ten hold and eight Owner browser scenarios. It also records a newly reproduced and fixed Selection loading/error bug. Earlier commit-specific results remain historical evidence.

## Current build and review boundary

- Reviewed main: `6cfb87328fa9a3654c4221c2db6610c344c4d732`. Janelle approved PR100 at its exact head `8aa2ba5` on December 1; the merge was deployed that day.
- PR104 contains the December 2 Owner reset/editor change. Its original head `3ff37a9` passed all 192 tests against PostgreSQL, with no skips, plus production-container build/restart checks. The follow-up V2 source `ac0a26d` passed both browser suites and API rehearsal; artifact commit `77cda18` contains the rebuilt PDF and measured reports.
- The hosted app still uses reviewed main. Render's service-level `DEMO_RESET_ENABLED=true` setting is prepared for the new version; that flag does not add the reset feature to the old code.
- PR104 has no independent teammate approval as of this audit. CONTRIBUTING.md requires a teammate to run the branch, leave a specific comment and approve. No review requirement has been bypassed.
- `final-v1.0` was not found. Create it only on the final reviewed, tested main commit after the release is verified. Do not move `gc2-v1.0` or the individual tag.

## Requirement evidence

| V2 requirement | Evidence and result | Remaining boundary |
|---|---|---|
| Browse, Detail, Selection, review, confirm, save | Integrated on reviewed main; prior exact-head browser review passed; fresh V2 browser CI passed on source ac0a26d | The team's uninterrupted live room demo is a human performance |
| Receipt read by saved ID | HTTP receipt lookup, transaction smoke and Owner readback passed on December 2 | Refresh a real saved demo ID during proof 2 |
| Server recomputes prices | Quote/booking share pricing rules; a changed acknowledged total is refused with a fresh quote before saving | Do not describe a browser total as authoritative |
| Save changes availability atomically | Booking and hold conversion use a session lock and one transaction; smoke checked 4 seats becoming 3 exactly once | Reset is an administrative demo action, not a sale |
| Persistence | PostgreSQL container restart CI passed; stored receipts survive restart tests | Local backup must be started on the actual laptop |
| Readable invalid-input refusal | API tests and V2 tinker/browser runner cover invalid quantities, unknown sessions, capacity and hold refusals | Show an actual refusal in the room and verify no extra record |
| Loading, empty, error, phone and clean main flow | Existing customer recovery tests and actual Owner Chrome checks; 375 x 812 reset check had no page overflow and 48 px controls | Fresh browser CI passed; reviewed-main deployment verification remains after approval |
| Visible USP | Persisted ten-minute-or-cutoff hold, visible countdown/status and saved hold reference | Demonstrate active conversion and expired refusal as two visibly different outcomes |
| One GC2 comment | About 22 seconds on the first visit; health endpoint, configured ten-minute ping, warm-up and local fallback | A ping schedule does not guarantee continuous warmth |
| Financial decision | Ten-percent one-studio pilot; 27 of 64 modeled break-even seats; expand only if both sides have positive contribution | Assumptions must be tested in a consenting studio pilot |
| Reflection | One shared PDF answering all five V2 prompts; two A4 pages, TNR 10 pt and 10 pt leading; current source corrects the already completed PR100 review/deployment | Regenerated PDF and both page images inspected on December 2; no clipping |
| AI-USAGE.md | Existing code help and this V2 audit disclosed | Keep later meaningful work current |
| Repository and run instructions | Public group repo; Node 22+, npm ci then npm run demo; PGlite persists in .local-data; PostgreSQL env names documented | No secrets or filled config in Git |
| Slides and system explanation | Run sheet covers business, three-box architecture, save trace, USP file, money decision and recovery | Actual slide contents, spoken timing and every member's contribution are not established by a test suite |
| Peer ranking and submission | Signed in-room ranking and Canvas submission are required | No ballot or Canvas submission is claimed by this audit |
| Owner analytics bonus | Explicitly claimed in reflection; all five server-computed metrics matched a disposable fixture | Show the claim and saved-record arithmetic in the demo |

Cancelled written deliverables stay cancelled: no new refusals.md, changes-since-gc2.md, or gc2-feedback-response.md is required. A second outsider recording/test, a React rewrite, accounts and real payment are not V2 requirements.

## Measured December 2 checks

The deployed read-only preflight passed all 16 checks: seven pages, database readiness, Browse, available sample inventory, Detail, quote, receipt route, Owner catalog, Owner booking list and metrics. It found 21 discoverable offers. No live booking or bulk reset was performed.

A disposable actual-HTTP Final rehearsal passed standard/buddy saves, saved-ID readback, identical retry, matching Owner rows, all five metrics, hold reserve/release/expiry, own-held availability, conversion and an expired-hold refusal. Transaction smoke saved one fictional row locally, read the same ID, changed availability from four to three, found the Owner row and replayed without duplication.

The latest observed successful scheduled health run was [46772476007](https://github.com/Frannaaa/slotdrop-gc2/actions/runs/46772476007), December 2 at 07:43 UTC+8. That is an observed execution, not evidence of uninterrupted ten-minute traffic. The current deployed preflight succeeded later that day. Keep the configured schedule enabled through December 5, warm the site before use and retain the local fallback.

## Money cross-check

The modeled mix is 24 single bookings and four two-person buddy bookings: 32 seats across 28 transactions. Platform fees are 24 x PHP 270 plus 8 x PHP 256.50 = PHP 8,532. Assumed support is 28 x PHP 50 = PHP 1,400; fixed outreach/operations is PHP 6,000; modeled contribution is PHP 1,132. At the same mix, PHP 6,000 divided by PHP 222.875 contribution per seat rounds up to 27 seats.

Two standard seats leave the studio PHP 4,860 after commission; two buddy seats leave PHP 4,617. The PHP 243 difference must be justified by added attendance or contribution, not merely by a correct discount calculation.

## Publication checklist

1. Completed: inspect the regenerated PDF pages and the new browser/API workflow results.
2. Obtain one independent teammate approval on the finished PR104 head.
3. Merge through the normal PR workflow after green checks.
4. Verify the Render deployment's actual commit and the Owner/reset/editor behavior. Use disposable data for bulk-reset tests.
5. Create `final-v1.0` on that reviewed main commit, preserving older tags.
6. Confirm the submitted repository/tag, two-page group reflection, AI disclosure and deployed link or run instructions in Canvas. Slides and the signed peer ballot are the in-room items.

The one-page Individual Submission PDF is a cover/index for `slotdrop-fran-individual` and its separate `ia-b-v1.0` tag. It is not the required two-page group reflection.

## Fresh workflow and visual verification

[Final V2 source review](https://github.com/Frannaaa/slotdrop-gc2/actions/runs/46873987510) passed on `ac0a26d`: ten tinker/browser checks, ten hold/browser scenarios and four HTTP/Owner rehearsal groups. [PostgreSQL CI](https://github.com/Frannaaa/slotdrop-gc2/actions/runs/46873997508) passed on the same source. [The new deployed preflight](https://github.com/Frannaaa/slotdrop-gc2/actions/runs/46873997683) also passed its health ping and read-only readiness job.

The generated PDF in artifact commit `77cda18` has exactly two A4 pages, Times New Roman 10 pt, 10 pt leading and 1,499 words. Codex inspected both generated page images: body text, updated review/deployment statement, monetary conclusion and page footers are visible with no clipping or overlap. Matching Markdown was checked against the reflection source. The individual cover PDF remains separate.
