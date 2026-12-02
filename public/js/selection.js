
import {
  request, money, date, positive, pageParameters, notice, hasBookingTotal, practiceChoiceLabel, isBookingId,
} from "./customer-common.js";

const form = document.querySelector("#selection"),
quantity = document.querySelector("#quantity"),
summary = document.querySelector("#summary"),
chosenSession = document.querySelector("#chosenSession"),
status = document.querySelector("#status"),
next = document.querySelector("#continue");

let slotId, generation = 0;

// Fran: bridge the published Selection screen to the Final hold contract.
// Kat retains the original Selection implementation. Her unpublished changes
// are not represented as reviewed or used by this captain integration.
let reservation = null, holding = false, holdTimer = null, navigating = false;
const holdStatus = document.querySelector("#holdStatus");
const changeSeats = document.querySelector("#changeSeats");
const reservationKey = () => `slotdrop-selection-hold-${slotId}`;

function persistReservation() {
  const serialized = JSON.stringify(reservation);
  sessionStorage.setItem(reservationKey(), serialized);
  if (sessionStorage.getItem(reservationKey()) !== serialized) throw new Error("Allow site storage before reserving seats. No new hold was sent.");
}

function clearReservation() {
  reservation = null;
  if (holdTimer !== null) clearInterval(holdTimer);
  holdTimer = null;
  try { sessionStorage.removeItem(reservationKey()); } catch {}
  quantity.disabled = false;
  if (changeSeats) changeSeats.hidden = true;
  next.textContent = "Continue to booking";
}

function restoreReservation() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(reservationKey()));
    if (saved?.slotId === slotId && isBookingId(saved.requestId)
      && Number.isInteger(saved.quantity) && saved.quantity > 0 && saved.quantity <= 100
      && (saved.id === undefined || isBookingId(saved.id))) {
      reservation = saved;
      quantity.value = String(saved.quantity);
      quantity.disabled = true;
      if (changeSeats) changeSeats.hidden = false;
    }
  } catch {}
}

function checkedHold(hold) {
  if (!isBookingId(hold?.id) || hold.slotId !== slotId || hold.quantity !== reservation.quantity
    || !Number.isFinite(Date.parse(hold.expiresAt)) || !Number.isFinite(Date.parse(hold.serverNow))) {
    throw new Error("Could not verify your seat hold. Retry the same selection.");
  }
  if (["expired", "released", "converted"].includes(hold.status)
    || Date.parse(hold.expiresAt) <= Date.parse(hold.serverNow)) {
    const error = new Error(hold.status === "converted" ? "Your earlier hold was booked. Choose seats for a new booking."
      : "Your earlier hold has ended. Continue to start a new reservation.");
    error.holdInactive = true;
    throw error;
  }
  if (hold.status !== "active") throw new Error("Could not verify your hold status. Refresh quote to try again.");
  return hold;
}

function showReservation(hold) {
  if (holdTimer !== null) clearInterval(holdTimer);
  const received = hold.clientRequestedAt ?? Date.now();
  const leftAtRead = Date.parse(hold.expiresAt) - Date.parse(hold.serverNow);
  let last = "";
  const tick = () => {
    const seconds = Math.max(0, Math.ceil((leftAtRead - (Date.now() - received)) / 1000));
    const message = seconds > 0
      ? `${hold.quantity} seat${hold.quantity === 1 ? "" : "s"} held for you · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} left.`
      : "Your hold has expired. Start a new hold to continue.";
    if (message !== last) { notice(holdStatus, message, seconds === 0); last = message; }
    if (seconds === 0) next.disabled = true;
    if (changeSeats) changeSeats.textContent = seconds > 0 ? "Change seats" : "Start a new hold";
  };
  tick();
  holdTimer = setInterval(tick, 1000);
  if (changeSeats) changeSeats.hidden = false;
}

async function resolveReservation() {
  const clientRequestedAt = Date.now();
  // Replaying a saved POST uses its original requestId and never renews expiry.
  const hold = reservation.id
    ? await request("/api/holds/" + encodeURIComponent(reservation.id))
    : await request("/api/holds", { method: "POST", body: JSON.stringify({
      requestId: reservation.requestId, slotId: reservation.slotId, quantity: reservation.quantity,
    }) });
  checkedHold(hold);
  reservation.id = hold.id;
  persistReservation();
  return { ...hold, clientRequestedAt };
}

async function refresh() {
  if (holding || navigating) return;
  const current = ++generation;
  next.disabled = true;
  summary.textContent = "";
  notice(status, "Checking price and seats...");

  let count;

  try {
    count = positive(quantity.value, 100);
  } catch (error) {
    if (current === generation) notice(status, "Quantity: " + error.message, true);
    return;
  }

  let activeHold = null;
  if (reservation) {
    try {
      activeHold = await resolveReservation();
      if (current !== generation) return;
      showReservation(activeHold);
    } catch (error) {
      if (current !== generation) return;
      if (error.holdInactive || (error.status === 404 && error.code === "HOLD_NOT_FOUND")) {
        clearReservation();
        notice(holdStatus, error.message, true);
      } else {
        notice(status, error.message, true);
        return;
      }
    }
  }

  notice(chosenSession, "Loading session details...");

  const sessionRequest = request("/api/slots/" + slotId)
    .then(slot => {
      if (current === generation) {
        notice(chosenSession, slot.serviceName + " " + (slot.startsAt === null ? practiceChoiceLabel(slot) : date(slot.startsAt)));
      }
      return { ok: true };
    })
  .catch(error => {
    if (current === generation) {
      notice(chosenSession, "Session details could not be loaded. Refresh quote to try again.", true);
      notice(status, error.message, true);
    }
    return { ok: false, error };
  });

  const quoteRequest = request(
    "/api/pricing/quote?" +
    new URLSearchParams({ slotId, quantity: count, ...(activeHold ? { holdId: activeHold.id } : {}) })
  )
    .then(quote => {
      if (!hasBookingTotal(quote) || quote.slotId !== slotId || quote.quantity !== count) {
        throw new Error("Could not verify the booking price. Refresh quote to try again.");
      }

      return { ok: true, quote };
    })
     .catch(error => {
      if (current === generation) {
        if (/^HOLD_(EXPIRED|RELEASED|CONVERTED|NOT_FOUND|MISMATCH)$/.test(error.code || "")) {
          clearReservation();
          notice(holdStatus, error.message, true);
          return { ok: false, error, holdChanged: true };
        }
        notice(status, error.message, true);
      }
      return { ok: false, error };
    });

  const [sessionResult, quoteResult] = await Promise.all([
    sessionRequest,
    quoteRequest
  ]);

  if (current !== generation) return;

  // A hold can change between its read and quote, including in another tab.
  // Re-read the unheld quote once; this never creates another reservation.
  if (quoteResult.holdChanged) return refresh();

  if (sessionResult.ok && quoteResult.ok) {
    const quote = quoteResult.quote;

    summary.textContent =
      `${count} x ${money(quote.unitPriceCentavos)} = ${money(quote.totalPriceCentavos)}${quote.pricingType === "buddy" ? " Buddy price applied" : ""}`;

    notice(status, "");
    next.disabled = false;
  } else {
    const error = !quoteResult.ok
      ? quoteResult.error
      : sessionResult.error;

    notice(status, error.message, true);
    next.disabled = true;
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (holding || navigating || next.disabled || !form.reportValidity()) return;
  holding = true;
  next.disabled = true;
  quantity.disabled = true;
  try {
    if (!reservation) {
      reservation = { requestId: crypto.randomUUID(), slotId, quantity: positive(quantity.value, 100) };
      try { persistReservation(); }
      catch { reservation = null; throw new Error("Allow site storage before reserving seats. No new hold was sent."); }
    }
    const hold = await resolveReservation();
    showReservation(hold);
    notice(status, "Your seats are held. Opening checkout…");
    location.assign("/checkout.html?" + new URLSearchParams({ slotId, quantity: hold.quantity,
      holdId: hold.id, expiresAt: hold.expiresAt, serverNow: hold.serverNow }));
    navigating = true;
  } catch (error) {
    // A transient refusal can follow an earlier POST whose reply was lost.
    // Keep its request ID so the next attempt recovers that hold instead of
    // reserving the same customer's seats again.
    const transientRefusal = error.status === 408 || error.status === 425 || error.status === 429;
    if (error.holdInactive || (error.status >= 400 && error.status < 500 && !transientRefusal && !reservation?.id)) clearReservation();
    notice(status, error.uncertain
      ? "Could not confirm your seat hold. Retry seat hold sends the same reservation request."
      : error.message, true);
    next.textContent = reservation ? "Retry seat hold" : "Continue to booking";
    next.disabled = false;
    quantity.disabled = !!reservation;
  } finally {
    holding = false;
  }
});

changeSeats?.addEventListener("click", async () => {
  if (holding) return;
  holding = true;
  next.disabled = true;
  try {
    if (reservation) {
      if (!reservation.id) await resolveReservation();
      await request("/api/holds/" + encodeURIComponent(reservation.id), { method: "DELETE" });
    }
    clearReservation();
    notice(holdStatus, "Choose your group size, then Continue to reserve again.");
  } catch (error) {
    if (error.holdInactive || error.code === "HOLD_CONVERTED" || error.code === "HOLD_NOT_FOUND") clearReservation();
    else { notice(status, error.message, true); return; }
  } finally { holding = false; }
  await refresh();
});

quantity.addEventListener("input", refresh);
document.querySelector("#retry").addEventListener("click", refresh);

if (typeof window !== "undefined") {
  window.addEventListener("pageshow", event => {
    if (event.persisted) { holding = false; navigating = false; restoreReservation(); refresh(); }
  });
  window.addEventListener("pagehide", () => {
    if (holdTimer !== null) clearInterval(holdTimer);
    holdTimer = null;
  });
}

try {
  const params = pageParameters(location.search, ["slotId", "quantity"]);
  slotId = positive(params.get("slotId"));
  if (params.has("quantity")) quantity.value = positive(params.get("quantity"), 100);
  restoreReservation();
  refresh();
} catch (error) {
  notice(status, error.message, true);
  quantity.disabled = true;
  document.querySelector("#retry").disabled = true;
  notice(chosenSession, "No valid session selected.", true);
}
