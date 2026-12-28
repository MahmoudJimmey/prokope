import { resolveChapters, loadWorlds, probeFiles } from "./worlds.js";
import { detectCurrency } from "./currency.js";
import { initCalculator } from "./calculator.js";
import { renderFlight } from "./stage.js";
import { initUi } from "./ui.js";

initUi();

const state = { world: null, currency: detectCurrency() };
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const calc = initCalculator(() => state);

function syncCurrency() {
  document.querySelectorAll(".cur button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.cur === state.currency)));
  calc.refresh();
}
document.querySelectorAll(".cur button").forEach((b) =>
  b.addEventListener("click", () => { state.currency = b.dataset.cur; syncCurrency(); }),
);
syncCurrency();

async function fetchJson(url) {
  try {
    const r = await fetch(url);
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

async function pickWorld(worlds, id) {
  state.world = id;
  const wide = window.matchMedia("(min-width: 900px)").matches;
  const guess = resolveChapters(worlds, id, () => true, { wide });
  const exists = await probeFiles(guess.flatMap((c) => [c.poster, c.clip].filter(Boolean)));
  const chapters = resolveChapters(worlds, id, exists, { wide });
  const flight = document.getElementById("flight");
  flight.hidden = false;
  renderFlight({ stage: document.getElementById("stage"), chapters: document.getElementById("chapters") }, chapters, reduced);
  flight.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
}

(async () => {
  const [worlds, pricing] = await Promise.all([loadWorlds().catch(() => null), fetchJson("data/pricing.json")]);
  calc.setPricing(pricing);
  const host = document.getElementById("worlds");
  if (!worlds) {
    host.textContent = "Could not load the showcase. You can still get a price below.";
    return;
  }
  for (const w of worlds.worlds) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "world";
    const s = document.createElement("strong");
    s.textContent = w.name;
    const p = document.createElement("span");
    p.textContent = w.blurb;
    const img = document.createElement("img");
    img.src = `clips/${w.id}/1-spark.jpg`;
    img.alt = "";
    const cta = document.createElement("i");
    cta.textContent = "Watch it fly \u2192";
    b.append(img, cta, s, p);
    b.addEventListener("click", () => pickWorld(worlds, w.id));
    host.append(b);
  }
})();
