// Group assignment: Kaitlyn. See README.md#team.
import {
  request, retryLimitedBooking, money, date, positive, pageParameters, notice,
  hasBookingTotal, isBookingId, isBookingReceipt, practiceChoiceLabel,
} from "./customer-common.js";

const form = document.querySelector("#checkout"),
  button = document.querySelector("#submit"),
  summary = document.querySelector("#summary"),
  chosenSession = document.querySelector("#chosenSession"),
  status = document.querySelector("#status"),
  ack = document.querySelector("#acceptPrice"),
  retry = document.querySelector("#retry");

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
  if (!holdId) return;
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
  if (!holdId) return null;
  const received = Date.now();
  const hold = await request("/api/holds/" + encodeURIComponent(holdId));

  if (
    String(hold.id) !== holdId ||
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
        : state === "released"
          ? "This hold was released. Choose your seats again."
          : "This hold has expired. Choose your seats again.",
    );
  }
  if (state !== "active") throw new Error("Could not verify the hold status. Refresh quote to try again.");

  holdDead = false;
  tick();
  return hold;
}

function resetQuote() {
  quote = null;
  button.disabled = true;
  ack.checked = false;
  ack.disabled = true;
  summary.textContent = "";
  document.querySelector("#priceLabel").textContent = "I agree to the booking total.";
}

function matchesQuote(value) {
  return hasBookingTotal(value) && value.slotId === slotId && value.quantity === quantity
    && (!holdId || (value.holdId === holdId && Number.isFinite(Date.parse(value.holdExpiresAt))));
}

function bookingRejected(error) {
  return (error.status === 400 && error.code === "INVALID_INPUT")
    || (error.status === 404 && error.code === "SLOT_NOT_FOUND")
    || (error.status === 409 && ["SLOT_UNAVAILABLE", "REQUEST_KEY_CONFLICT"].includes(error.code))
    || /^HOLD_/.test(error.code || "");
}

async function load() {
  if (busy || uncertain || navigating) return;

  const current = ++generation;
  resetQuote();
  retry.disabled = true;

  notice(status, holdId ? "Checking your hold and price…" : "Checking price and seats…");
  notice(chosenSession, "Loading session details…");

  try {
    await readHold();
    if (current !== generation) return;

    const [slot, loaded] = await Promise.all([
      request("/api/slots/" + slotId).catch(() => null),
      request(
        "/api/pricing/quote?" + new URLSearchParams({ slotId, quantity, ...(holdId ? { holdId } : {}) }),
      ),
    ]);

    if (current !== generation) return;
    if (!matchesQuote(loaded))
      throw new Error("Could not verify the booking price. Refresh quote to try again.");

    notice(
      chosenSession,
      slot
        ? slot.serviceName + " · " + (slot.startsAt === null ? practiceChoiceLabel(slot) : date(slot.startsAt))
        : "Your held session",
    );

    quote = loaded;
    if (loaded.holdExpiresAt) setDeadline(loaded.holdExpiresAt);
    showQuote();
    ack.disabled = false;
    button.disabled = !canSubmit();
    notice(status, "Review the total and enter fictional details.");
  } catch (error) {
    if (current !== generation) return;

    notice(chosenSession, "");
    notice(status, error.message, true);
  } finally {
    if (current === generation) retry.disabled = false;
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
      ...(holdId ? { holdId } : {}),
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

    if (!isBookingReceipt(receipt)
      || receipt.slotId !== slotId
      || receipt.quantity !== quantity
      || receipt.totalPriceCentavos !== pending.expectedTotalCentavos
      || receipt.paymentMethod !== pending.paymentMethod
      || (holdId && receipt.holdId !== holdId)) {
      throw new Error("Invalid booking response.");
    }

    // Replace the submitted form so Back cannot restore its locked saving state.
    location.replace("/confirmation.html?id=" + encodeURIComponent(receipt.id));
    navigating = true;
    if (timer) clearInterval(timer);
    clear();
  } catch (error) {
    if (error.status === 409 && error.code === "PRICE_CHANGED") {
      clear();
      uncertain = false;
      resetQuote();
      if (matchesQuote(error.quote)) {
        quote = error.quote;
        if (quote.holdExpiresAt) setDeadline(quote.holdExpiresAt);
        showQuote();
        notice(status, "The price changed. Review and accept the new total before submitting again.", true);
      } else {
        notice(status, "The price changed. Refresh quote to see the current total.", true);
      }
    } else if (bookingRejected(error)) {
      clear();
      uncertain = false;
      const holdRejected = /^HOLD_/.test(error.code || "");
      if (holdRejected) holdDead = true;
      if (holdRejected || ["SLOT_UNAVAILABLE", "SLOT_NOT_FOUND"].includes(error.code)) resetQuote();
      notice(status, error.message, true);
    } else {
      uncertain = true;

      notice(
        status,
        error.status === 429
          ? "Booking traffic is high. Wait a moment, then use Retry booking to check your original request."
          : "Could not confirm the result. Your details are locked so Retry booking sends the same request safely.",
        true,
      );
    }
  } finally {
    busy = false;

    if (!navigating) {
      lockDetails(uncertain);
      ack.disabled = uncertain || !quote;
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
  if (params.has("holdId") && !isBookingId(holdId)) throw new Error("Open checkout with a valid hold reference.");
  if (!holdId && (params.has("expiresAt") || params.has("serverNow"))) {
    throw new Error("The hold reference is missing. Choose your seats again.");
  }

  storageKey = holdId ? `slotdrop-pending-hold-${holdId}` : `slotdrop-pending-${slotId}-${quantity}`;
  const changeSelection = document.querySelector("#changeSelection");
  if (changeSelection) changeSelection.href = "/selection.html?" + new URLSearchParams({ slotId, quantity });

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
        notice(chosenSession, slot.serviceName + " · " + (slot.startsAt === null ? practiceChoiceLabel(slot) : date(slot.startsAt)));
      })
      .catch(() =>
        notice(chosenSession, "Your held session"),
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

  notice(chosenSession, "");
}

function validPending(value) {
  return (
    value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    value.slotId === slotId &&
    value.quantity === quantity &&
    (value.holdId ?? null) === (holdId ?? null) &&
    isBookingId(value.requestId) &&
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
