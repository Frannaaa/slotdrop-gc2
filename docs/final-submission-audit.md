# Final V2 execution checklist

Updated 1 December 2026 after Janelle's PR100 approval, captain merge and verified deployment. Grounded in Ma'am Nirel Marie M. Ibarra's Nov 27 V2 announcement, the supplied assignment and verified project status. Historical GC2 evidence remains unchanged.

## Submission and defense

| Item | Requirement and current status |
| --- | --- |
| Prototype | A visible USP and ONE highest-impact GC2 feedback choice. Home PR93, V2/browser fixes PR94 and hold-aware quote/atomic conversion PR95 are merged. PR100 is independently approved, merged and live. The December 1 follow-up fixes a reproduced uncertain-hold/429 retry bug and passes eleven hold-browser scenarios; its own review/merge remain pending. |
| Reflection | Exactly two pages, PDF, Times New Roman 10 pt, single spacing. Fran owns the complete shared paper. PR96 was independently approved by Janelle and merged. The revised December 1 PDF has six reflection sections and remains exactly two pages in the required format. Its final content is available separately; repository revisions follow the review workflow. |
| Repository | Reviewed, tested main tagged `final-v1.0`; deployed link OR runnable README; AI-USAGE current through Dec 1. The final tag is not yet created. Keep `gc2-v1.0` fixed. |
| Deadline | December 1, 11:59 PM PHT. Use the date because the supplied announcement's weekday is inconsistent with the 2026 calendar. |
| Defense | December 2, SOM 205, 15-minute presentation/live demo and 5-minute Q&A. Slides and live demo are required. Five presenters; Chonel's absence is teacher-approved. |
| Availability | Keep the app usable through December 5. |
| Peer ballot | Rank the other three groups, give concrete reasons on demo/business/explanation, sign and submit in the room. An incomplete or missing ballot scores 2.75 for this 10% component. |

Cancelled deliverables: `docs/refusals.md`, `docs/changes-since-gc2.md`, `docs/gc2-feedback-response.md`, the old declaration/step checklist and the six-section technical report. Existing old files remain reference history. Final does not add a second outside-group tester, a new GC2 video, a React migration, accounts or real payment.

## Verified implementation

PR100 was independently approved by Janelle at `8aa2ba558eed9cc18268d04306482f6c68bd45d4`, merged as `6cfb87328fa9a3654c4221c2db6610c344c4d732`, and verified live in Render deploy `dep-dc7ahdavcj2c73d16he0`. Main CI passed. A new December 1 follow-up still needs its own independent review.

- PR93: Fran independently reviewed, approved and merged Chonel's Home implementation. Grouped cards, full booking/receipt/Owner read-back, Home empty/error/retry and mobile checks passed. Chonel retains authorship.
- PR94: Janelle approved the V2 clarification and browser Back/quantity fixes, and it was merged.
- PR95: Fran reviewed and merged Janelle's hold-aware quote and atomic conversion. A matching hold is accepted by quote and booking. The former unsupported-holdId HTTP 400 is resolved.
- PR96: Janelle approved head 2331a02 and it was merged. PR98/99 retain Kaitlyn's authorship in the captain integration branch. PR100 integrated Fran's Selection bridge and Kaitlyn's receiving work after independent approval. The new December 1 follow-up has a separate review gate.
- The hold server owns expiry. It ends a reservation at the earlier of ten minutes or the studio cutoff. Effective expiry removes held seats from availability even if the old row still exists.
- Saving inserts one booking and converts its hold in one transaction. Remaining availability is computed from capacity, confirmed bookings and active unexpired holds.

## One feedback choice

The actual prioritized GC2 comment is the approximately 22-second cold start. GC2 scored 105/100 and praised the lock, stale-price refusal, identical retry behavior and financial model. Do not invent another criticism.

Implemented response: health route, ten-minute ping schedule, presentation warm-up and local fallback. Scheduled run 45928020576 on Nov 27 at 10:23 AM PHT logged `attempt 1: HTTP 200`; run 45883779764 also succeeded. Observed runs establish execution, not guaranteed continuous warmth. Check recent logs and the actual first click before choosing the defense environment.

## Selection-to-Checkout contract

[The receiving contract and acceptance matrix](final-hold-handoff.md) distinguish the five browser fields from API fields. PR100 connects the published screens, forwards the same holdId and preserves existing booking recovery. Kat's unpublished local implementation was not used. A new regression reproduces a lost hold response followed by HTTP 429; the follow-up keeps its original request ID instead of creating another hold.

## Current handoffs

| Member | Concrete finish | Review/status |
| --- | --- | --- |
| Janelle | Backend quote/conversion complete; PR96 independently approved and merged | PR100 reviewed and approved. The December 1 follow-up needs an independent review. |
| Kat | Original Selection ownership and local hold report retained | No new Selection hold PR was published during this sweep. Fran bridges the published screen; Kat reviews/explains that handoff without claiming her unpublished code was used. |
| Kaitlyn | PR98/99 published: held Checkout and receipt reference | Commit histories retained in the integration branch; PR100 is independently reviewed and merged; the new transient-retry fix awaits review. |
| Kirsten | Check shared reservation/expiry/error states and Owner labels at 320/390 px; prepare one question for another group | Home review/merge is complete. Fran/Janelle cover style reviews during Chonel's absence. |
| Chonel | All required Home work complete; original authorship retained | PR93 merged/live and Home issue 3 closed. No new task during approved absence. Fran owns remaining Home/integration/style-review follow-ups and later presentation coordination. |
| Fran | Selection bridge, integration/recovery fixes, complete group paper, run sheet and release checks | PR100 is merged/live. The new follow-up, final tag, final slide assembly, rehearsal and Canvas submission remain. |

Fran writes the complete group reflection with Codex assistance. Separate member sections or two reflection bullets are not required. Teammates may correct project facts.

Next gates: independently review and merge the December 1 follow-up after CI; verify its deployment; tag the final reviewed build `final-v1.0` without moving `gc2-v1.0`; submit the reflection/repository/link on Canvas. Build the actual deck from the prepared brief and complete the timed group rehearsals. Earlier internal dates are historical, not new deadlines.

## Four live proofs

1. Complete one uninterrupted customer transaction.
2. Refresh/read the saved booking ID and match it in Owner, with the actual change in available seats.
3. Run the visible USP with two correct outcomes: active hold converts; expired hold refuses and releases availability. Prepare expiry beforehand and run the feature itself in under one minute.
4. Show a named refusal on screen and verify no new booking was saved.

Backend API coverage does not complete the visible proof. Keep the frontend integration gate open until a customer can see and finish the same reservation journey.

## Integrated tinker checks and rehearsal

Run the seven V2 checks after integrating the final frontend:
- Back mid-flow.
- Refresh the saved receipt.
- Empty selection.
- Manually entered invalid quantities.
- Repeated Confirm.
- Direct valid and invalid Detail links.
- Unmatched search.

Also verify Back after a successful save, 320/390 px layouts, hold mismatch/expiry, a retry after the original deadline, and cutoff edits. Run the complete 15 minutes aloud twice with a timer. The team's release target also includes three uninterrupted full booking flows on the final build.

## Presentation and bonus

The grading weights remain 35% live demo, 20% business alignment, 15% system explanation, 20% answering AND asking in Q&A, and 10% peer ranking.

[Slide content and visual directions](final-slide-content-and-visual-directions.md) contains exact copy, layouts, speaker timings and live-proof cues. It is a brief, not a finished deck.

Owner analytics is the only optional +5 bonus. The reflection and slide brief explicitly claim it. Show five server-computed figures: booking count, platform fee revenue, average booking value, top-selling workshop and nearly full sessions. The automation bonus is cancelled.

Explain one actual save from browser handler to route to function to database. Name `server/services/holds.js` and `server/services/bookings.js`, explain wrong-total refusal and own the AI-assisted code. The numerical business decision is a 10% commission for a one-studio pilot, with modeled break-even around 27 of 64 released seats. Expand only after actual studio contribution and platform margin are positive.

## Release gates still open

- Independent review, merge and deployment of the December 1 transient hold-retry fix and final reflection revisions.
- Freeze the reviewed build as `final-v1.0`; keep the historical GC2 tag fixed.
- Upload the required reflection PDF and repository/deployed link on Canvas by December 1, 11:59 PM PHT. No Canvas submission is claimed.
- Assemble actual slides from the prepared content and new screenshot pack; confirm the reconciled speaker timings.
- Complete two timed 15-minute rehearsals, three uninterrupted full booking flows on the final build and practice the four live proofs and Q&A.
- Prepare one substantive question for each other group, then complete and sign the reasoned peer ballot in the room after watching them.

The earlier outside-group test remains evidence for GC2. No second outsider or group video is required by Final V2. Both group and individual Canvas submissions remain unconfirmed; the individual recording and its React/Supabase repository are separate.
