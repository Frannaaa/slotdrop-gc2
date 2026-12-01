# SlotDrop: Group Reflection

ITMGT 45.03, Group 1 | 1 December 2026

## 1. What changed since October

One of our most useful failures happened after a booking had already saved correctly. Pressing Back could return the customer to Checkout with "Saving" still on screen and the controls disabled. The database had the right answer, but the customer had no clear way forward. That gap changed what we meant when we said SlotDrop worked. A correct transaction also needs a usable explanation of its result, especially when someone refreshes, changes their mind or loses their connection.

In October, our proposal focused on helping studios sell workshop seats that would otherwise go unused. By GC2, we could demonstrate discovery, booking and a saved receipt, and received 105/100. Our November 16 outside-group iPhone test also produced a one-seat Bumi & Ashe booking for PHP 2,880 that matched the record in Owner. Those were useful proofs of the flow we had built. Preparing the Final exposed a harder question: what exactly are we promising a customer between choosing a seat and saving the booking?

## 2. Making the reservation visible

Our USP is a server-enforced seat hold, visible in Selection and Checkout as a reservation status and countdown. It lasts up to ten minutes, ending earlier if the studio's booking cutoff arrives first. Holding two of four available seats leaves two for other customers. If the hold expires before a booking, those seats become available again. A spreadsheet can record someone's interest, but coordinating simultaneous requests and consistently enforcing that deadline would still require someone to intervene. SlotDrop applies the rule across those requests.

The countdown matters because it makes the promise understandable. The server owns the actual deadline. Refreshing reads the same hold rather than reserving more seats, and changing the browser's clock or URL cannot extend it. Janelle's booking integration converts a matching hold and saves its booking in one transaction, so those seats move from held to booked without being counted twice. Confirmation includes the hold reference. This taught us to connect what the interface promises with the exact record and rule that can support it.

The hold also made us confront a tradeoff: giving one customer time temporarily removes seats from everyone else. A reservation that survives every refresh by restarting its timer could keep capacity unavailable indefinitely. Our deadline stays fixed. We also tested a customer holding all four remaining seats. Public availability correctly becomes zero, but that customer must still be able to book their own hold. A single "sold out" check would wrongly turn away the person whose seats we had just promised. The quote needs to recognize the reservation's identity, not only the public seat count.

## 3. Why we chose the first-visit delay

The one GC2 comment we prioritized was the first-visit delay of about 22 seconds. We chose it because someone has to reach the application before any pricing or reservation feature can help them. GC2 had already recognized our session lock, stale-price refusal, identical-retry behavior and financial model. The delay exposed a different weakness: our technical work could be functioning while the person trying to use it saw only a page that seemed unresponsive.

We added a health route and a workflow scheduled to ping it every ten minutes, then checked actual executions and an HTTP 200 result. We also prepared a warm-up and a persistent local fallback for the defense. A successful scheduled request proves that a run happened, not that the site will always respond quickly. We therefore still need to check the first click before presenting. Our lesson was to treat hosting and recovery as part of the experience we are responsible for, rather than assume deployment finishes the job.

The reduced Final requirements put more weight on those visible decisions. We still needed to show a complete transaction, read back its saved record, demonstrate the upgrade's two outcomes and run a refusal that saved nothing. Explaining a safeguard could not establish that it survived a normal interaction. We kept the earlier outside-group test as evidence of GC2 and checked the changed paths again. This helped us distinguish an earlier success from a claim about the version we were actually presenting.

<!-- Page 2 -->

## 4. Where our handoffs broke

The hold exposed how easily separate pieces could disagree. An early quote request with holdId returned "Unsupported quote field: holdId". Later, Selection's five-field link reached a Checkout parser that accepted only slotId and quantity. Fran's hold endpoints, Kat's original Selection, Kaitlyn's new Checkout and Janelle's quote and booking services had to agree on the same reservation. Fran connected the published screens while preserving Kaitlyn's receipt work. Janelle independently reviewed the integrated change before its December 1 merge and deployment. For future work, we would test the receiving screen with the actual outgoing link before treating either side as complete.

We also changed successful navigation so Back would not revive the locked Checkout form, and made invalid typed quantities name the field without leaving session details stuck on "Loading". An Owner edit revealed a deeper conflict: moving the studio cutoff earlier could leave an existing hold with a later expiry. We shortened affected holds in the same transaction as that edit. Moving the cutoff later does not restart the customer's reservation. An edit needs to respect promises already made, as well as display its new value correctly.

Chonel's grouped Home cards revealed a smaller version of the same handoff problem. Their date-option styles originally applied only on Browse, so dates, prices and cutoffs ran together when the renderer appeared on Home. We added scoped Home styles and checked phone widths. A shared renderer had carried its data into a new page without carrying every layout assumption. Alongside Kirsten's shared visual foundation, this reminded us that a component's loading, empty and error states belong in a handoff too. Reusing code does not establish that a new screen is readable.

The lost-response checks were especially useful. A browser can lose the reply after the server has saved, so retrying with a new request ID can create another transaction. Recovery needs to preserve the original request and retrieve its result, even if the hold's deadline has since passed. We tested the saved receipt and seat count, rather than relying on a disabled button as proof. This also changed how we assess AI-assisted code: we need to explain the rule it enforces, trace its actual save and test what happens when the expected reply never reaches the customer.

## 5. What the business numbers made us reconsider

A correct discount can still be a poor offer for the studio. Two standard seats in our demo pay the studio PHP 4,860 after commission; two buddy seats pay PHP 4,617. If both customers would have attended anyway, the studio gives up PHP 243. The buddy offer therefore needs to add attendance or improve overall contribution. We cannot establish that from a functioning price calculator. Our Owner analytics bonus connects the model to saved records through booking count, platform fee revenue, average booking value, the top-selling workshop and nearly full sessions. Those figures help us ask better questions, but simulated bookings cannot answer whether real customers would behave the same way.

Our four-week model sells 32 of 64 released seats across 28 bookings and generates PHP 8,532 in platform fees. After assumed support costs of PHP 1,400 and outreach and operations of PHP 6,000, PHP 1,132 remains before founder time, taxes, real payment costs and refunds. At that mix, modeled break-even is about 27 of 64 released seats. That small surplus makes the assumptions consequential. We would retain a 10% commission for a one-studio pilot and use the 27-seat checkpoint to compare actual results with the model, while checking that the studio also earns a positive contribution.

## 6. What we would do next

Our next step would be a pilot with one consenting studio, an agreed seat allocation and actual records of attendance, preparation cutoffs and support costs. The studio references in our prototype do not establish partnerships or demand. We would measure whether a buddy booking brought an additional guest and whether the studio benefited after the discount. For the product, we would prioritize clear cancellation and refund rules before adding more studios or collecting real payments. The hold work showed us why changing a promise after it has been saved needs its own rules and recovery path.

Compared with October, we now judge progress by more than the number of screens or a successful first attempt. We ask who can rely on a seat, which record proves a booking exists, and how the customer can recover when the browser and server appear to disagree. The same discipline applies to our business claims: a test can establish one behavior, and a model can support one decision, within stated assumptions. Our decision is to retain a 10% commission for a one-studio pilot, use about 27 of 64 released seats as the modeled break-even checkpoint, and expand only when actual studio contribution and platform margin are positive.

