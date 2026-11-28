// Group assignment: Kaitlyn. See docs/ownership-and-execution.md.
import { request, money, date, escapeHtml, pageParameters, notice } from "./customer-common.js";
const content = document.querySelector("#receipt"),
  status = document.querySelector("#status");
let generation = 0;
async function load() {
  const current = ++generation;
  content.replaceChildren();
  notice(status, "Loading your saved booking…");
  try {
    const id = pageParameters(location.search, ["id"]).get("id");
    if (!id || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))
      throw new Error("Open a valid booking confirmation link.");
    const booking = await request("/api/bookings/" + id);
    if (current !== generation) return;
    const cancelled = booking.status === "cancelled";
    content.innerHTML = `<p class="eyebrow">${escapeHtml(booking.status)}</p><h1>${cancelled ? "This booking is cancelled." : "Your demo booking is saved."}</h1><h2>${escapeHtml(booking.serviceName)}</h2><p>${escapeHtml(booking.providerName)} · ${date(booking.sessionStartsAt)}</p><dl><dt>Booking reference</dt><dd class="reference">${escapeHtml(booking.id)}</dd>${booking.holdId ? `<dt>Hold reference</dt><dd class="reference">${escapeHtml(booking.holdId)}</dd>` : ""}<dt>Seats</dt><dd>${booking.quantity}</dd><dt>Price per person</dt><dd>${money(booking.unitPriceCentavos)}</dd><dt>Saved total</dt><dd>${money(booking.totalPriceCentavos)}</dd><dt>Payment choice</dt><dd>${booking.paymentMethod === "pay_on_site" ? "Pay on site (simulated)" : "Mock card (simulated)"}</dd></dl><a class="button" href="/#featured">See featured sessions</a>`;
    notice(
      status,
      cancelled ? "This saved booking is cancelled and is not an active reservation. Payments in this course demo are simulated." : "Demo booking saved in SlotDrop. This does not reserve a real studio place or charge a payment.",
    );
  } catch (error) {
    if (current === generation) notice(status, error.message, true);
  }
}
document.querySelector("#retry").addEventListener("click", load);
load();
