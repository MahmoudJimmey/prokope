const BADGE = { "in-progress": "In progress", coming: "Coming soon" };
const STILL_SECONDS = 2.8;
const MOVE_IN = 0.2; // share of a clip spent bringing the text in
const MOVE_OUT = 0.8; // and the point where it starts to leave
const RESUME_AFTER_INPUT_MS = 2500;
const USER_EVENTS = ["wheel", "touchstart", "keydown", "pointerdown"];

let teardown = null;

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
}

export function renderFlight({ stage, chapters: textHost }, chapters, reducedMotion) {
  teardown?.();
  stage.replaceChildren();
  textHost.replaceChildren();

  // Blurred glow behind the picture: a tiny canvas redrawn from the active clip, so clips can be shown whole.
  const ambient = el("canvas", "ambient");
  ambient.width = 24;
  ambient.height = 20;
  ambient.setAttribute("aria-hidden", "true");
  stage.append(ambient);
  const actx = ambient.getContext("2d");
  let ambientRaf = 0;
  let ambientLast = 0;

  const flightEl = textHost.parentElement;
  let current = 0;
  let userHold = false;
  let finished = false;
  let holdTimer = null;

  const layers = chapters.map((c) => {
    const layer = el("div", c.clip ? "layer" : "layer still");
    const img = el("img");
    img.alt = "";
    img.loading = "lazy";
    // Show the clip's own first frame while it loads: the poster is a later frame and would flash.
    const still = c.clip ? c.clip.replace(/\.mp4$/, ".first.jpg") : c.poster;
    img.src = still;
    img.addEventListener("error", () => img.remove());
    layer.append(img);

    if (c.clip) {
      const v = el("video");
      v.muted = true;
      v.playsInline = true;
      v.preload = "none";
      v.poster = still;
      v.dataset.src = c.clip;
      v.addEventListener("error", () => {
        v.remove();
        layer.append(el("span", "badge", BADGE["in-progress"]));
      });
      v.addEventListener("ended", () => onVideoEnded(c.id, v));
      layer.append(v);
    } else if (BADGE[c.status]) {
      layer.append(el("span", "badge", BADGE[c.status]));
    }
    stage.append(layer);

    const block = el("article", "chapter");
    block.dataset.id = String(c.id);
    block.append(el("p", "line", c.line));
    textHost.append(block);
    return layer;
  });

  const blocks = [...textHost.querySelectorAll(".chapter")];
  const videoOf = (i) => layers[i]?.querySelector("video") || null;

  const load = (i) => {
    const v = videoOf(i);
    if (v && !v.src) v.src = v.dataset.src;
  };

  const inFlight = () => {
    const r = flightEl.getBoundingClientRect();
    return r.top < window.innerHeight * 0.5 && r.bottom > window.innerHeight * 0.5;
  };

  // Each chapter is timed to its clip: the text rises in, holds still while the picture gets
  // attention, then moves on so the next chapter arrives as the clip ends. The video never stops.
  let glideRaf = 0;
  let last = 0;
  let clock = 0;
  let resync = true;
  let startAt = 0;
  const ease = (x) => x * x * (3 - 2 * x);
  // where the page sits, in screens from the chapter's top, for a clip progress of 0..1
  const offsetAt = (p) =>
    p < MOVE_IN ? -0.5 * (1 - ease(p / MOVE_IN)) : p > MOVE_OUT ? 0.5 * ease((p - MOVE_OUT) / (1 - MOVE_OUT)) : 0;
  // and back again, so a reader who scrolled is picked up from where they are
  const progressAt = (o) => (o < -0.02 ? MOVE_IN * (1 + o / 0.5) : o > 0.02 ? MOVE_OUT + (1 - MOVE_OUT) * Math.min(o / 0.5, 1) : MOVE_IN);
  function glide(t) {
    glideRaf = requestAnimationFrame(glide);
    const dt = Math.min(t - last, 100) / 1000;
    last = t;
    if (userHold) resync = true;
    if (userHold || finished || t < startAt || !inFlight()) return;
    const v = videoOf(current);
    if (v && !v.ended && (v.paused || v.readyState < 3)) return; // still loading: wait for the picture
    const seconds = (v && v.duration) || STILL_SECONDS;
    const vh = window.innerHeight;
    const top = blocks[current].getBoundingClientRect().top + window.scrollY;
    if (resync) {
      clock = progressAt((window.scrollY - top) / vh) * seconds;
      resync = false;
    }
    clock += dt;
    const p = Math.min(clock / seconds, 1);
    let target = top + offsetAt(p) * vh + (p === 1 ? 2 : 0); // the 2px tips over into the next chapter
    if (current === blocks.length - 1) {
      target = Math.min(target, top);
      if (p === 1 && (!v || v.ended)) return leave();
    }
    if (target > window.scrollY) window.scrollTo({ top: target, behavior: "instant" });
  }

  function leave() {
    finished = true;
    document.getElementById("work")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function onVideoEnded(id, v) {
    if (id !== current) return;
    // Gliding: hold the last frame for the instant before the next chapter takes over.
    // Reader in control (or gliding elsewhere): loop, so the picture never stops.
    if (!userHold && !finished && inFlight()) return;
    v.currentTime = 0;
    v.play().catch(() => {});
  }

  const activate = (i) => {
    const changed = i !== current;
    current = i;
    if (changed) clock = 0;
    finished = false;
    load(i);
    load(i + 1);
    layers.forEach((layer, n) => {
      layer.classList.toggle("on", n === i);
      const v = layer.querySelector("video");
      if (!v) return;
      if (n === i && !reducedMotion) {
        if (changed || v.ended) v.currentTime = 0;
        v.play().catch(() => {});
      } else {
        v.pause();
        // Rewind once it has faded out, so coming back never shows the old end frame.
        if (v.currentTime) setTimeout(() => { if (current !== n) v.currentTime = 0; }, 400);
      }
    });
  };

  const onUserInput = () => {
    userHold = true;
    const v = videoOf(current);
    if (v && v.ended) onVideoEnded(current, v);
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => (userHold = false), RESUME_AFTER_INPUT_MS);
  };
  USER_EVENTS.forEach((ev) => window.addEventListener(ev, onUserInput, { passive: true }));

  const drawAmbient = (t) => {
    ambientRaf = requestAnimationFrame(drawAmbient);
    if (t - ambientLast < 66 || !inFlight()) return;
    ambientLast = t;
    const layer = layers[current];
    const v = layer?.querySelector("video");
    const src = v && v.readyState >= 2 ? v : layer?.querySelector("img");
    const sw = src?.videoWidth || src?.naturalWidth;
    const sh = src?.videoHeight || src?.naturalHeight;
    if (!sw || !sh) return;
    const k = Math.max(ambient.width / sw, ambient.height / sh);
    actx.drawImage(src, (ambient.width - sw * k) / 2, (ambient.height - sh * k) / 2, sw * k, sh * k);
  };
  if (!reducedMotion) ambientRaf = requestAnimationFrame(drawAmbient);
  else requestAnimationFrame(() => setTimeout(() => drawAmbient(1e9), 400));

  const observer = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.isIntersecting && activate(Number(e.target.dataset.id))),
    { rootMargin: "-50% 0px -50% 0px" },
  );
  blocks.forEach((b) => observer.observe(b));

  teardown = () => {
    observer.disconnect();
    cancelAnimationFrame(ambientRaf);
    cancelAnimationFrame(glideRaf);
    clearTimeout(holdTimer);
    USER_EVENTS.forEach((ev) => window.removeEventListener(ev, onUserInput));
  };

  activate(0);
  if (!reducedMotion) {
    startAt = performance.now() + 900; // let the jump into the flight finish first
    glideRaf = requestAnimationFrame(glide);
  }
}
