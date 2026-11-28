// Group assignment: Kaitlyn. See docs/ownership-and-execution.md.
import { request, retryLimitedBooking, money, date, positive, pageParameters, notice } from "./customer-common.js";

const form = document.querySelector("#checkout"),
  button = document.querySelector("#submit"),
  summary = document.querySelector("#summary"),
  status = document.querySelector("#status"),
  ack = document.querySelector("#acceptPrice"),
  retry = document.querySelector("#retry");

const HOLD_ID = /^[A-Za-z0-9_-]{1,64}$/;
const DEAD_HOLD_STATUSES = new Set(["expired", "released", "cancelled", "canceled", "converted", "booked", "consumed"]);

let slotId,
  quantity,
  holdId,
  quote,
  pending = null,
  busy = false,
  uncertain = false,
  navigating = false,
  holdDead = false,
  storageKey,
  generation = 0,
  holdExpiresAt = null,
  expiresMs = null,
  skew = 0,
  timer = null,
  lastHoldText = "";

function lockDetails(locked) {
  for (const name of ["customerName", "customerEmail", "paymentMethod"])
    form.elements.namedItem(name).disabled = locked;
}

function persist() {
  try {
    const serialized = JSON.stringify(pending);
    sessionStorage.setItem(storageKey, serialized);
    return sessionStorage.getItem(storageKey) === serialized;
  } catch {
    return false;
  }
}

function clear() {
  pending = null;
  try {
    sessionStorage.removeItem(storageKey);
  } catch {}
}

function showQuote() {
  summary.textContent = `${quantity} × ${money(quote.unitPriceCentavos)} = ${money(quote.totalPriceCentavos)}${quote.pricingType === "buddy" ? " · Buddy price applied" : ""}`;
  document.querySelector("#priceLabel").textContent =
    `I agree to the simulated booking total of ${money(quote.totalPriceCentavos)}.`;
}

function holdLine() {
  let el = document.querySelector("#holdStatus");
  if (!el) {
    el = document.createElement("p");
    el.id = "holdStatus";
    el.setAttribute("role", "status");
    summary.after(el);
  }
  return el;
}

function showHold(text, isError = false) {
  if (text === lastHoldText) return;
  lastHoldText = text;
  notice(holdLine(), text, isError);
}

function holdLapsed() {
  return expiresMs !== null && Date.now() + skew >= expiresMs;
}

function canSubmit() {
  return !busy && !navigating && !!quote && ack.checked &&
    (uncertain || (!holdDead && !holdLapsed()));
}

function clock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function tick() {
  if (expiresMs === null || navigating) return;
  const left = expiresMs - (Date.now() + skew);

  if (left > 0) {
    showHold(`Held for you until ${date(holdExpiresAt)} · ${clock(left)} left.`);
    return;
  }

  if (pending || uncertain) {
    showHold(
      "The hold deadline has passed. Retry booking sends your original request so the server can confirm whether it was saved.",
      true,
    );
    return;
  }

  showHold("This hold has expired. Choose a session again.", true);
  if (!busy) {
    button.disabled = true;
    ack.disabled = true;
  }
}

function setDeadline(expiresAtIso, serverNowIso) {
  const expires = Date.parse(expiresAtIso);
  if (Number.isNaN(expires)) return false;

  holdExpiresAt = expiresAtIso;
  expiresMs = expires;

  if (serverNowIso !== undefined) {
    const serverMs = Date.parse(serverNowIso);
    if (!Number.isNaN(serverMs)) skew = serverMs - Date.now();
  }

  lastHoldText = "";
  if (!timer) timer = setInterval(tick, 1000);
  tick();
  return true;
}

async function readHold() {
  const received = Date.now();
  const hold = await request("/api/holds/" + encodeURIComponent(holdId));

  if (
    (hold.id !== undefined && String(hold.id) !== holdId) ||
    String(hold.slotId) !== String(slotId) ||
    Number(hold.quantity) !== quantity
  )
    throw new Error("This hold does not match the selected session. Choose your session again.");

  const expires = Date.parse(hold.expiresAt);
  const serverMs = Date.parse(hold.serverNow);
  if (Number.isNaN(expires) || Number.isNaN(serverMs))
    throw new Error("Could not read the hold deadline. Please refresh.");

  holdExpiresAt = hold.expiresAt;
  expiresMs = expires;
  skew = serverMs - received;
  lastHoldText = "";
  if (!timer) timer = setInterval(tick, 1000);

  const state = String(hold.status || "").toLowerCase();
  if (DEAD_HOLD_STATUSES.has(state) || expires <= serverMs) {
    holdDead = true;
    tick();
    throw new Error(
      state === "converted" || state === "booked" || state === "consumed"
        ? "This hold was already used for a booking."
        : "This hold has expired. Choose a session again.",
    );
  }

  holdDead = false;
  tick();
  return hold;
}

async function load() {
  if (busy || uncertain || navigating) return;

  const current = ++generation;
  quote = null;
  button.disabled = true;
  ack.checked = true;
  ack.disabled = true;
  retry.disabled = true;
  summary.textContent = "";

  notice(status, "Checking your hold and price…");
  notice(document.querySelector("#chosenSession"), "Loading session details…");

  try {
    await readHold();
    if (current !== generation) return;

    const [slot, loaded] = await Promise.all([
      request("/api/slots/" + slotId).catch(() => null),
      request(
        "/api/pricing/quote?" + new URLSearchParams({ slotId, quantity, holdId }),
      ),
    ]);

    if (current !== generation) return;

    notice(
      document.querySelector("#chosenSession"),
      slot ? slot.serviceName + " · " + date(slot.startsAt) : "Your held session",
    );

    quote = loaded;
    if (loaded.holdExpiresAt) setDeadline(loaded.holdExpiresAt);
    ack.disabled = false;
    showQuote();
    button.disabled = !canSubmit();
    notice(status, "Review the total and enter fictional details.");
  } catch (error) {
    if (current !== generation) return;

    quote = null;
    button.disabled = true;
    notice(status, error.message, true);
    notice(document.querySelector("#chosenSession"), error.message, true);
  }
}

ack.addEventListener("change", () => {
  button.disabled = !canSubmit();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!canSubmit() || !form.reportValidity()) return;

  if (!pending) {
    const data = new FormData(form);

    pending = {
      requestId: crypto.randomUUID(),
      slotId,
      quantity,
      holdId,
      customerName: String(data.get("customerName")).trim(),
      customerEmail: String(data.get("customerEmail")).trim(),
      paymentMethod: data.get("paymentMethod"),
      expectedTotalCentavos: quote.totalPriceCentavos,
    };

    if (!persist()) {
      pending = null;
      notice(
        status,
        "Your browser could not save the booking retry details. Allow site storage, then try again. No booking was sent.",
        true,
      );
      return;
    }
  }

  busy = true;
  button.disabled = true;
  ack.disabled = true;
  retry.disabled = true;
  lockDetails(true);

  notice(status, "Saving your booking…");

  try {
    const receipt = await retryLimitedBooking("/api/bookings", {
      method: "POST",
      body: JSON.stringify(pending),
    }, {
      maxRetries: 1,
      onWait(seconds) {
        notice(status, `Booking traffic is high. Retrying this same request in ${seconds} seconds…`);
      },
    });

    clear();

    navigating = true;
    if (timer) clearInterval(timer);
    lockDetails(true);
    ack.disabled = true;
    retry.disabled = true;
    button.disabled = true;

    location.replace(
      "/confirmation.html?id=" + encodeURIComponent(receipt.id),
    );
  } catch (error) {
    if (error.code === "PRICE_CHANGED") {
      clear();
      quote = error.quote;
      if (quote && quote.holdExpiresAt) setDeadline(quote.holdExpiresAt);
      showQuote();
      ack.checked = false;
      uncertain = false;

      notice(
        status,
        "The price changed. Review and accept the new total before submitting again.",
        true,
      );
    } else if (error.uncertain || error.status >= 500) {
      uncertain = true;

      notice(
        status,
        "Could not confirm the result. Your details are locked so Retry booking sends the same request safely.",
        true,
      );
    } else {
      clear();
      uncertain = false;

      if (/^HOLD_/.test(error.code || "") || error.code === "SLOT_UNAVAILABLE") {
        quote = null;
        holdDead = true;
      }

      notice(status, error.message, true);
    }
  } finally {
    busy = false;

    if (!navigating) {
      lockDetails(uncertain);
      ack.disabled = uncertain;
      retry.disabled = uncertain;

      button.textContent = uncertain
        ? "Retry booking"
        : "Confirm simulated booking";

      button.disabled = !canSubmit();
      tick();
    }
  }
});

retry.addEventListener("click", load);

try {
  const params = pageParameters(location.search, [
    "slotId",
    "quantity",
    "holdId",
    "expiresAt",
    "serverNow",
  ]);

  slotId = positive(params.get("slotId"));
  quantity = positive(params.get("quantity"), 100);
  holdId = params.get("holdId");
  if (!HOLD_ID.test(holdId || "")) throw new Error("Open checkout from a held session.");

  storageKey = `slotdrop-pending-hold-${holdId}`;

  let saved;

  try {
    saved = JSON.parse(sessionStorage.getItem(storageKey));
  } catch {}

  if (validPending(saved)) {
    pending = saved;
    uncertain = true;

    quote = {
      unitPriceCentavos: saved.expectedTotalCentavos / quantity,
      totalPriceCentavos: saved.expectedTotalCentavos,
    };

    for (const name of ["customerName", "customerEmail", "paymentMethod"])
      form.elements.namedItem(name).value = saved[name];

    showQuote();
    lockDetails(true);

    ack.checked = true;
    ack.disabled = true;
    retry.disabled = true;
    button.disabled = false;
    button.textContent = "Retry booking";

    notice(
      status,
      "An earlier request needs confirmation. Retry uses the same request ID.",
    );

    readHold().catch((error) =>
      showHold(
        `${error.message} Retry booking still sends your original request so the server can confirm it.`,
        true,
      ),
    );

    request("/api/slots/" + slotId)
      .then((slot) => {
        notice(
          document.querySelector("#chosenSession"),
          slot.serviceName + " · " + date(slot.startsAt),
        );
      })
      .catch(() =>
        notice(document.querySelector("#chosenSession"), "Your held session"),
      );
  } else {
    clear();
    load();
  }
} catch (error) {
  notice(status, error.message, true);
  button.disabled = true;
  ack.disabled = true;
  retry.disabled = true;

  notice(
    document.querySelector("#chosenSession"),
    "No valid session selected.",
    true,
  );
}

function validPending(value) {
  return (
    value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    value.slotId === slotId &&
    value.quantity === quantity &&
    value.holdId === holdId &&
    typeof value.requestId === "string" &&
    /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value.requestId) &&
    typeof value.customerName === "string" &&
    value.customerName.trim().length >= 1 &&
    value.customerName.length <= 100 &&
    typeof value.customerEmail === "string" &&
    value.customerEmail.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.customerEmail) &&
    !value.customerName.includes("\u0000") &&
    !value.customerEmail.includes("\u0000") &&
    ["mock_card", "pay_on_site"].includes(value.paymentMethod) &&
    Number.isSafeInteger(value.expectedTotalCentavos) &&
    value.expectedTotalCentavos > 0 &&
    value.expectedTotalCentavos % quantity === 0 &&
    value.expectedTotalCentavos / quantity <= 100000000
  );
}