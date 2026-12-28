const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = window.matchMedia("(pointer: fine)").matches;
const $ = (id) => document.getElementById(id);

export function initUi() {
  initLocalTime();
  initMenu();
  initReveal();
  initMagnetic();
}

function initLocalTime() {
  const out = $("local-time");
  const fmt = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Cairo", timeZoneName: "short" });
  const tick = () => { out.textContent = fmt.format(new Date()); };
  tick();
  setInterval(tick, 30000);
}

function initMenu() {
  const bar = $("bar"), btn = $("menu-btn"), overlay = $("overlay");
  const set = (open) => {
    document.body.classList.toggle("menu-open", open);
    overlay.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    btn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  };
  btn.addEventListener("click", () => set(overlay.hidden));
  overlay.addEventListener("click", (e) => e.target.closest("a") && set(false));
  document.addEventListener("keydown", (e) => e.key === "Escape" && set(false));
  const darkSections = [$("flight"), $("contact")];
  const onScroll = () => {
    bar.classList.toggle("scrolled", window.scrollY > 300);
    bar.classList.toggle("lifted", window.scrollY > 8);
    const y = 30;
    const dark = darkSections.some((s) => {
      if (!s || s.hidden) return false;
      const r = s.getBoundingClientRect();
      return r.top <= y && r.bottom > y;
    });
    bar.classList.toggle("on-dark", dark);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

function initReveal() {
  const items = document.querySelectorAll(".reveal");
  if (reduced || !("IntersectionObserver" in window)) { items.forEach((i) => i.classList.add("in")); return; }
  const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.15 });
  items.forEach((i) => io.observe(i));
}

function initMagnetic() {
  if (reduced || !finePointer) return;
  document.querySelectorAll(".magnetic").forEach((el) => {
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - (r.left + r.width / 2)) * 0.25;
      const y = (e.clientY - (r.top + r.height / 2)) * 0.25;
      el.style.transform = `translate(${x}px, ${y}px)`;
    });
    el.addEventListener("pointerleave", () => { el.style.transform = ""; });
  });
}
