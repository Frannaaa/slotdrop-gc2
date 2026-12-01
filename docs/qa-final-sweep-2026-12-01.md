# December 1 final sweep and reflection revision

## Reviewed baseline released

Janelle approved PR100 at exact head `8aa2ba558eed9cc18268d04306482f6c68bd45d4`, reporting 181/181 PostgreSQL tests and 20 browser checks. Captain merge produced main `6cfb87328fa9a3654c4221c2db6610c344c4d732`. Main CI run `46631939620` passed. Render deploy `dep-dc7ahdavcj2c73d16he0` is live at that commit. GET health returned 200; the served Selection/Checkout assets include the hold bridge. No production hold or booking was created.

## New regression reproduced and fixed

An actual saved hold's first HTTP response was deliberately lost, followed by HTTP 429 on the user's retry. Selection cleared its request ID because it treated every 4xx as terminal. A third attempt created another hold: **two hold rows instead of one**. The previous ten browser cases passed while this new regression failed.

Selection now preserves the reservation request through transient 408, 425 and 429 responses. The same three-attempt regression passes with byte-identical POST bodies, one hold and zero bookings. This is a controlled browser/HTTP reproduction, not an observed production customer incident.

After the fix, syntax, eight SQL scenario groups, 179 locally runnable tests (two PostgreSQL-only skips), transaction smoke, 10 V2 browser cases and 11 hold-browser cases pass. CI reruns PostgreSQL 16 and Chromium on the review head. The new fix needs independent review/deployment before it is described as released.

## Reflection and presentation preparation

The reflection now has six sections connecting actual failures and business numbers to lessons and next decisions. Measured output: exactly two A4 pages, embedded genuine Times New Roman regular/bold, all drawn text 10 points, 10-point body leading, 1,474 words. Both rendered pages were inspected for wrapping, hierarchy and clipping. A genuine-font directory can be supplied on Linux; the builder also retains the Windows path and refuses silent substitution. CI independently rebuilds and uploads the PDF/previews for review.

The run-sheet table now matches the accepted working timings. Its old table contradicted the newer paragraph beneath it. The screenshot tool uses an isolated local reference catalogue and synthetic records, saves actual IDs and totals in its provenance, and verifies no extra booking on refusals. It never accesses production data.

The Claude brief specifies nine main slides and three backups, brand rules, exact figures, timings and live-demo transitions. Actual slide assembly remains with the user's requested Claude workflow. Screenshots illustrate the prototype and cannot replace the mandatory live demo.

## Remaining release and human steps

Independently review/merge this follow-up, verify its deploy and freeze reviewed main as `final-v1.0`. Actual deck assembly, group rehearsals, Canvas submission, questions and the in-room peer ballot remain unconfirmed. Chonel's completed Home work and approved absence require no new task. Individual scripts/recordings and their assistance stay outside the group repository.


## Rubric cross-check correction

The full supplied V2 brief explicitly requires the reflection to END with a decision containing a number. The prior revision placed that decision in section 5. Its closing sentence now states the 10% pilot commission and modeled 27-of-64-seat checkpoint. Source validation and a deterministic Windows rebuild guard the two-page output and correct closing. See final-v2-rubric-proof-map.md for the seven deliverables across submission and defense, rubric weights, screenshot roles and remaining gates. New computer-control proof runs were not completed because the connected session and tool became unavailable.
