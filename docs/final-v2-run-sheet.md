# SlotDrop Final V2 run sheet

December 2, SOM 205. **15-minute hard stop, then 5-minute Q&A.** Chonel's absence is approved; five presenters retain the speaking plan. The rubric is 35/20/15/20/10.

| Time | Speaker/operator | Show and say |
|---|---|---|
| 0:00–1:30 | Fran | Empty workshop seats expire; trace GC1 problem to released seats. Say the USP and one cold-start feedback choice. State the 10% pilot decision and modeled 27-seat checkpoint. |
| 1:30–3:00 | Kirsten | One architecture slide: browser, Express routes/services and PostgreSQL; customer and Owner views. |
| 3:00–5:00 | Fran | Operate Browse, Detail and Selection. Choose two seats and show the server hold and quote. |
| 5:00–8:00 | Janelle | Checkout, save, actual receipt ID readback in Owner and seat change. Run a refusal with its reason and no extra saved row. |
| 8:00–11:00 | Kat + Kaitlyn | Visible hold and countdown; active conversion and a separately prepared expired-hold refusal. Run the feature in under one minute, then explain expiry and recovery. |
| 11:00–13:00 | Fran, Janelle supports | Trace the real save, explain wrong totals/retries, show five Owner metrics and explain the one prioritized cold-start comment. |
| 13:00–14:30 | Fran | Explain the 10% pilot commission, modeled 27-of-64-seat break-even and the decision to test actual studio contribution. |
| 14:30–15:00 | All | Recovery buffer. Stop at 15:00. |

PR100 was independently approved by Janelle, merged as main 6cfb873 and verified live December 1. The new December 1 retry fix has its own review gate. Prepare an expired fixture before the slot; never lower production expiry or wait ten minutes live. This table supersedes the older conflicting timings.

Working timings reconcile Janelle's November 30 review. Kirsten has 1:30, Janelle has 3:00 and Kat/Kaitlyn share 3:00. Fran covers the remaining material and operates the app. No speaking slot or new recording is assigned to Chonel.

## Open and rehearse

Open tabs in order: app, Owner/database readback, editor on rule, two-page reflection PDF. Open slides. Warm the deployed site and test its first click, or decide in advance to start locally. Keep the alternative ready. Use fictional guest details and simulated payment.

Use the seven cases in final-testing-requirements.md, plus Back after save and 320/390 px layouts. Run the complete script aloud twice with a timer. Record chosen speaker for every beat and the actual elapsed time. Finish three uninterrupted full-flow runs on the final build.

## Five-minute Q&A preparation

- Fran: who owns the clock, cutoff edits and stock transaction; architecture and pilot assumptions.
- Janelle: quote, accepted total, atomic conversion, same-ID retry and stored receipt.
- Kat: hold creation, quantity edits, direct Detail links and Selection handoff.
- Kaitlyn: expiry refusal, refresh, Back, uncertain-result retry and double click.
- Kirsten: discovery/empty states, shared layout, Owner figures and next learning.

Each speaker owns the code they explain, including AI-assisted portions.

## Ask the other three groups

Assign one group each to Kirsten, Kat and Kaitlyn before the defense. Adapt these to what the team actually shows:

1. If two customers confirm the last item together, where is the final availability check and which record changes atomically?
2. If the connection drops after a save, how does retry identify the original result and prevent a second order?
3. What happens when the customer refreshes a completed transaction or sends a different total, and where is the source of truth?

## Peer ballot, complete in the room

Rank each other group once, with a concrete reason about working demo, convincing business case and ability to explain its own build. Do not rank in advance.

| Rank | Group | Demo evidence | Business evidence | System/Q&A evidence |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |

Signer/name: __________________  Date: __________________

Submit the complete reasoned ballot. Position by average peer rank converts to 4.00 / 3.50 / 3.00 / 2.75; ties split. Missing/incomplete ballot scores 2.75 for the 10% component.

Pack laptop, charger, adapter, hotspot, slides, PDF and runnable backup. Submission is December 1 at 11:59 PM; defense is December 2. Keep the app usable through December 5.
