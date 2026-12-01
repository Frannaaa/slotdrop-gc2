# Final V2 requirement and proof check, December 1

Source: the instructor's supplied Final Project Phase 2 V2 brief and the presentation rubric, 35/20/15/20/10. The Canvas link opened the sign-in portal in this session; no submission receipt was observed.

## What goes in tonight's submission

| Requirement | Current evidence | Remaining gate |
|---|---|---|
| Improved prototype with visible USP | PR100 independently approved and live at main 6cfb873; hold, expiry, receipt reference and server rules work. PR101's extra retry fix passes the regression. | Independently review PR101, merge and verify the released commit. |
| Main tagged final-v1.0 | No final-v1.0 tag existed at the check. | Create the immutable tag on the final reviewed/tested build. This tag is what is graded. |
| One two-page reflection PDF | Genuine Times New Roman 10, single spacing; five required questions answered in six headed sections. | The rubric cross-check caught and corrected the closing sentence: the paper must END with the numerical decision (10% pilot commission and about 27 of 64 seats). Use the regenerated PDF from this review branch. |
| AI-USAGE.md through December 1 | New group coding, reflection and slide-evidence assistance is disclosed in PR101. | Include that reviewed entry in the final tagged build. |
| Repo link plus deployed link OR runnable README | Public repo and deployed app exist; local course demo uses Node 22+, npm install and npm run demo with persistent local data. | Run it on the actual presentation laptop and verify access from another machine. |
| Final submission receipt | Not observed. | Submit through the instructor's announced channel by December 1, 11:59 PM PHT and verify the receipt. Slides and the ballot are not part of this Dec 1 file submission. |

The 2-page paper must answer improvements/why, visible USP, exactly one prioritized GC2 comment and why, honest breakage, and next work/learning since October. No prescribed section count. Its final sentence must contain the decision and a number.

## Rubric and live proof map

| Rubric | Weight | Prepared evidence | What must happen live |
|---|---:|---|---|
| Live Demo | 35% | Screens 02b/03/04/05/06 cover the flow; 06 and 07b show the same saved local ID; 04/05 versus 08 show active/expired states; 09 shows insufficient seats. | One uninterrupted booking; read saved ID and changed seats; two correct USP outcomes; refusal with a visible reason and no extra save. Run all four on the actual laptop three times before defense. |
| Business Alignment | 20% | GC1 link and workshop capacity problem; 10% commission; modeled 27/64-seat break-even; PHP 243 payout tradeoff. | Explain the problem, value proposition and revenue logic, then finish every money rule with a decision and number. A PDF alone does not evidence this row. |
| System Explanation | 15% | Slide brief pins checkout.js, the booking route, createBooking(), holds.js, bookings and seat_holds. | Trace one actual save and name the rule's file. Explain server recomputation, PRICE_CHANGED and identical-request recovery. A diagram alone does not evidence this row. |
| Q&A Defense | 20% | Five-speaker timing plan and substantive questions prepared. Chonel's absence is instructor-approved. | Every attending member contributes, owns the AI-assisted code and asks substantive questions of the other groups. |
| Peer Ranking | 10% | Blank reasoned-ballot template in the run sheet. | Rank all three other groups after watching them, justify each and sign/submit in the room. An incomplete ballot scores 2.75 for this component. |

## Screenshots: what they do and do not satisfy

There is no separate required screenshot submission in V2. The updated SlotDrop_Slide_Pack contains 12 slide illustrations and 34 Windows browser/DevTools proof captures, with separate provenance and clearly synthetic local data. It does not replace the live demo, an uninterrupted recording, or a new run on Fran's physical Windows laptop.

The image set covers discovery, Detail, visible holds in Selection/Checkout, receipt, matching Owner ID/metrics, expiry, over-capacity refusal and phone width. Browse's 20-seat practice examples are separate from the scheduled 4-seat example in 02b. Do not mix those starting counts.

## Basic interaction checks

CI covers Back, receipt refresh, empty/missing selection, typed invalid quantities, rapid repeated Confirm, good/bad direct Detail links, unmatched search, own-held availability, expiry/mismatch, lost responses and exact-request retry. PostgreSQL, SQL, transaction and container-restart checks pass on the tested source. After merging, verify the actual released commit and keep the app usable through December 5.

## December 2 preparation

Bring the actual deck and the working laptop with seeded data to SOM 205. Rehearse the complete 15 minutes aloud twice, including the live demo, with a 5-minute Q&A practice. Prepare expiry beforehand so the USP itself takes less than one minute. Warm the already-deployed site immediately before the defense and keep a tested local fallback.

There is no new mandatory group video or second formal outside-group test. The old refusals, changes-since-GC2 and GC2-feedback-response files are cancelled. Do not spend the remaining rehearsal time recreating those documents.

The earlier desktop-control disconnect was followed by successful operation of a separate Windows Chrome instance. Local proofs now cover booking, matching Owner/readback, natural expiry, server refusals, identical retry, typed quantities, server restart persistence, and Back/Forward. See docs/evidence/windows-local-proof-2026-12-01.json. The group still needs the announced presentation-laptop repetitions and aloud rehearsals. Deployed Home/Browse/Detail loaded through a connected browser, which could not export screenshots. No Canvas submission or final tag is claimed.
