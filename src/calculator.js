import { computeQuote } from "./pricing.js";
import { formatPrice } from "./currency.js";
import { buildWhatsAppLink } from "./quote-link.js";

const $ = (id) => document.getElementById(id);

export function initCalculator(getState) {
  let pricing = null;
  let versions = 0;

  const selection = () => ({
    length: Number(document.querySelector('input[name="length"]:checked').value),
    format: $("format").value,
    ugc: $("ugc").checked,
    extras: [...document.querySelectorAll('input[name="extra"]:checked')].map((i) => i.value),
    extraVersions: versions,
    rush: $("rush").checked,
  });

  function refresh() {
    const { currency } = getState();
    const q = computeQuote(pricing, currency, selection());
    $("lines").replaceChildren();
    if (q.total === null) {
      $("total").textContent = "Tell me your idea and I'll quote you";
      $("total-note").textContent = "No fixed price shown for this currency yet. Send the idea and I'll reply with a quote.";
      return q;
    }
    $("total").textContent = formatPrice(q.total, currency);
    $("total-note").textContent = "Estimate only. Final quote after we talk.";
    for (const l of q.lines) {
      const li = document.createElement("li");
      const a = document.createElement("span");
      const b = document.createElement("span");
      a.textContent = l.label;
      b.textContent = formatPrice(l.amount, currency);
      li.append(a, b);
      $("lines").append(li);
    }
    return q;
  }

  $("dials").addEventListener("input", refresh);
  $("dials").addEventListener("change", refresh);
  $("v-minus").addEventListener("click", () => { versions = Math.max(0, versions - 1); $("v-count").textContent = versions; refresh(); });
  $("v-plus").addEventListener("click", () => { versions = Math.min(10, versions + 1); $("v-count").textContent = versions; refresh(); });

  $("send").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("f-name").value.trim();
    const contact = $("f-contact").value.trim();
    const err = $("f-error");
    if (!name || !contact) {
      err.textContent = "Please add your name and a way to reach you.";
      err.hidden = false;
      return;
    }
    err.hidden = true;
    const state = getState();
    const q = refresh();
    const url = buildWhatsAppLink({
      name, contact, idea: $("f-idea").value.trim(),
      world: state.world || "other", currency: state.currency,
      selection: selection(), total: q.total,
    });
    window.open(url, "_blank", "noopener");
  });

  return { refresh, setPricing(p) { pricing = p; refresh(); } };
}
