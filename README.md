# SlotDrop

Group 3 · ITMGT 45.03-YZW

SlotDrop helps people near Katipunan find and book released workshop seats. Studios set their own allocation, booking cutoff and optional buddy price. The course demo uses sourced studio details and simulates all offers, bookings and payments.

## Deployed course demo

[Open SlotDrop on Render](https://slotdrop-gc2-group-zx8j.onrender.com/) · [Owner workspace](https://slotdrop-gc2-group-zx8j.onrender.com/owner.html)

Start at Home and follow Browse, Detail, Selection, Checkout and Confirmation. Use fictional guest details. The Owner workspace shows the saved booking and five metrics. Render may take a moment to start after it has been idle.

For grading after the scheduled dates pass, choose a practice session to complete a booking. Open **Closed sessions** at the bottom of Browse to look up dated sessions whose booking cutoff has passed.

## GC2 submission

| What to open | Files |
|---|---|
| Architecture and request flow | [System diagram and booking data flow](docs/system.md) |
| API and database | [Route table](docs/routes.md) · [Schema](docs/schema.md) |
| Business case | [GC1 traceability, funnel and revenue features](docs/business.md) · [Improved post-feedback GC1 proposal](docs/reference/gc1-revised-business-proposal.md) · [Two-page PDF](docs/SlotDrop_GC2_Summary.pdf) |
| Challenges and stretch evidence | [Challenge 1–5 and five stretches](docs/challenges.md) · [Postman collection](docs/SlotDrop-GC2-Challenge1.postman_collection.json) · [Individual recording links](docs/challenges.md#individual-recording-links) |
| Measured Browse baseline | [Mobile Lighthouse, requests, transfer size and API time](docs/baseline.md) |
| Release and collaboration | [Submission checklist](docs/gc2-submission-gate.md) · [AI disclosure](AI-USAGE.md) |

The app is organized into [browser pages](public/), [Express routes and services](server/), [database schema and migrations](db/), [tests](tests/) and [release checks](tools/).

## Run locally

## Final submission V2, 27 November update

The current brief replaces the older Final document list. Submit the [two-page group reflection PDF](docs/SlotDrop_Final_Reflection.pdf), this repository on reviewed main with `final-v1.0`, an AI disclosure current through December 1, and the deployed link or the local instructions below by **December 1, 11:59 PM**. Bring slides and a working system to **SOM 205 on December 2** for **15 minutes plus 5 minutes of Q&A**. Keep the app usable through December 5.

Use [the V2 execution checklist](docs/final-submission-audit.md), [timed run sheet](docs/final-v2-run-sheet.md) and [testing checklist](docs/final-testing-requirements.md). The older report, refusal document, changes document and GC2-feedback-response document are historical references, not required V2 submissions. No new outsider test or GC2 recording is required.

Our USP is a server-enforced ten-minute workshop seat hold. Selection, held Checkout and the saved receipt are integrated on reviewed main, including visible countdowns and atomic hold-to-booking conversion. Janelle approved PR100 before its December 1 merge and deployment. See [the integration QA](docs/qa-final-hold-integration-2026-11-30.md), [API handoff](docs/routes.md#seat-holds-and-teammate-handoff) and [current Final checklist](docs/final-submission-audit.md). The separate December 2 Owner reset/editor update in PR104 still needs independent review. The `final-v1.0` tag and Canvas submission must be verified separately; automated evidence does not establish what was performed in the room.

We chose ONE actual GC2 comment: the approximately 22-second cold start. Health pings are configured every ten minutes; successful automatic executions and HTTP 200 have been observed. Warm and test the site before the defense and keep the local backup ready. A scheduled pinger does not guarantee uninterrupted responsiveness.

`npm run check:final` rehearses hold conversion and Owner arithmetic in a disposable database. `node tools/check-v2-browser.mjs` exercises the V2 tinker cases; `node tools/check-final-hold-browser.mjs` adds hold expiry, Back/Refresh, own-held availability and exact-request recovery. Install Playwright separately for these browser checks. They never write to the deployed database. Current validation and release limits are in [the integration QA note](docs/qa-final-hold-integration-2026-11-30.md).

Rebuild the reflection on Windows with `py tools/build-final-reflection.py` after installing ReportLab, pypdf and pypdfium2. Its [editable source](docs/SlotDrop_Final_Reflection.source.json) uses exactly two pages, Times New Roman 10 pt and single spacing. The automated layout check and page previews accompany the PDF; inspect both pages after changing the prose.

Before presenting on Windows, run `pwsh -File tools/prepare-presentation.ps1 -OpenCode` from the project directory. It checks/starts the local backup, attempts a live warm-up, opens app/Owner and optionally VS Code source files. Use `-NoBrowser` for checks only. If local networking is restricted, run `npm run demo` in your own terminal and verify the displayed address before the defense. The helper stops only a server it started if startup verification fails.

Use Node 22 or later.

```sh
npm ci
npm run demo
```

Open [Home](http://localhost:3000/) or [Owner](http://localhost:3000/owner.html). The demo keeps its PGlite data in `.local-data/`. Run `npm run check`, `npm test` and `npm run check:sql` to check code, API behavior and schema constraints.

Owner lists reusable practice offers and upcoming dates first. Choose **Edit offer**, change the price, buddy price, released seats or dated booking deadline, then **Save session changes**. The saved offer stays selected. If the offer price drops below its existing buddy price, lower or clear the buddy price too. Past sessions are read-only under **Show past sessions**.

For another classroom run, choose **Reset demo bookings** under **Your bookings**, review the seat counts, then **Confirm reset**. It cancels only the previewed demo bookings and releases the previewed active holds, refreshing availability and metrics. Saved receipt IDs and amounts remain visible. New bookings made after the preview are kept; retrying the same preview cannot cancel them. A reset does not reopen expired sessions, change allocations or process refunds. `npm run demo` enables this control; other servers require `DEMO_RESET_ENABLED=true`. This public Owner workspace and its reset control are for simulated data only.

## PostgreSQL and deployment

For a new PostgreSQL course database, set `DATABASE_URL`, `NODE_ENV=production` and `PORT` through the host environment or a local `.env`. Copy [`.env.example`](.env.example) for the variable names. Keep the filled file out of Git and leave database TLS verification enabled. `TEST_DATABASE_URL` optionally points the test suite at a disposable PostgreSQL test database.

Run `npm run db:init` only for a new, empty course database. Start with `npm start` or the [Dockerfile](Dockerfile). Render uses the [startup configuration](render.yaml) to initialize an empty database or apply upgrades to an existing database. Verify `/api/health` and run `npm run check:gc2 -- https://slotdrop-gc2-group-zx8j.onrender.com` against the public demo.

## Team

| Member | GitHub | Number | Owns |
|---|---|---|---|
| Fran | Frannaaa | 1 | Architecture, database, session/offer APIs, owner dashboard/metrics, integration and deployment |
| Cholo | chukwunyeluukgabrielokolo-cmyk | 2 | Home and featured sessions |
| Janelle | janellereonal | 3 | Pricing quote, booking/retries and receipt API |
| Kaitlyn | sonatiina | 4 | Booking form and confirmation frontend |
| Kaithlyn | kattgrass | 5 | Detail and selection frontend |
| Kirsten | 13kilograms | 6 | Shared styling and Browse |

[Issues](https://github.com/Frannaaa/slotdrop-gc2/issues) track the work. [CONTRIBUTING.md](CONTRIBUTING.md) covers branches, reviews and each member's Git requirements.

## Stack

| Tool | Version | Why |
|---|---|---|
| HTML, CSS and JavaScript | Current frontend | Fetch JSON and render each page; no framework is required for the Final |
| Node.js | 22 configured for Render, CI and Docker | JavaScript server |
| Express | 5.3.0 | API between the browser and database |
| PostgreSQL | 16 in CI | Persistent tables, constraints and transactions |
| pg | 8.23.1 | SQL queries and checked-out transaction clients |
| dotenv | 18.0.9 | Local environment settings |
| PGlite | 0.5.12, demo/tests only | Local PostgreSQL-compatible database |
| GitHub Actions | Node 22 workflow | Repeatable checks for each PR |
| Postman/Newman | v2.1 collection, Newman 6.2.1 in the deployed challenge run | API checks |

`package-lock.json` pins application dependencies. The deployed host is Render and the persistent database is Neon PostgreSQL. The versions above identify the verified CI stack.

## Changes since GC1

The broader last-minute appointment concept became a workshop booking MVP for GC2. Dated offers appear within 72 hours of their start and close at their own deadlines. Browse groups available dates by workshop and keeps recently closed dates in an archive. Three undated sample bookings appear in a separate section so the instructor can book after the dated samples close while seats remain.

The two revenue features are released-seat availability and buddy prices. The server checks seats and the accepted price before saving. SlotDrop models a 10% commission, and Confirmation reads the saved receipt by ID. The course demo defers accounts, real payments and paid placements.

The [business research appendix](docs/reference/business-research-appendix.md) contains the studio sources, workshop photo credits and pilot assumptions.
