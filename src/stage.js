const BADGE = { "in-progress": "In progress", coming: "Coming soon" };
const STILL_DWELL_MS = 2800;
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
  let dwellTimer = null;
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
        if (c.id === current) scheduleDwell();
      });
      v.addEventListener("ended", () => onVideoEnded(c.id, v));
      layer.append(v);
    } else if (BADGE[c.status]) {
      layer.append(el("span", "badge", BADGE[c.status]));
    }
    stage.append(layer);

    const block = el("article", "chapter");
    block.dataset.id = String(c.id);
    block.append(el("p", "no", `Chapter ${c.id + 1}`), el("p", "line", c.line));
    if (c.note) block.append(el("p", "note", c.note));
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

  function clearDwell() {
    clearTimeout(dwellTimer);
    dwellTimer = null;
  }

  function scheduleDwell(ms = STILL_DWELL_MS) {
    clearDwell();
    if (reducedMotion || finished) return;
    dwellTimer = setTimeout(() => {
      if (userHold) return;
      if (!inFlight()) return scheduleDwell(1000);
      advance();
    }, ms);
  }

  function advance() {
    if (reducedMotion || finished || userHold) return;
    const next = current + 1;
    if (next < blocks.length) {
      blocks[next].scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      finished = true;
      document.getElementById("work")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function onVideoEnded(id, v) {
    if (id !== current) return;
    if (!reducedMotion && !userHold && !finished && inFlight()) return advance();
    // Held by the reader: stay frozen on the last frame, which is where the next chapter begins.
  }

  const activate = (i) => {
    const changed = i !== current;
    current = i;
    finished = false;
    clearDwell();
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
    if (!videoOf(i)) scheduleDwell();
  };

  const onUserInput = () => {
    userHold = true;
    clearDwell();
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => {
      userHold = false;
      if (reducedMotion) return;
      const v = videoOf(current);
      if (!v) return scheduleDwell(1200);
      if (v.ended) advance();
      else v.play().catch(() => {});
    }, RESUME_AFTER_INPUT_MS);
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
    clearDwell();
    clearTimeout(holdTimer);
    USER_EVENTS.forEach((ev) => window.removeEventListener(ev, onUserInput));
  };

  activate(0);
}
