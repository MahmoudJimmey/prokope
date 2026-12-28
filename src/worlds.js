export function resolveChapters(data, worldId, fileExists, { wide = false } = {}) {
  const world = data.worlds.find((w) => w.id === worldId) || data.worlds[0];
  const entries = [
    ...world.chapters.map((c) => ({ ...c, dir: world.id })),
    ...data.shared.map((c) => ({ ...c, dir: "shared" })),
  ];
  return entries.map((c, id) => {
    const base = `clips/${c.dir}/${c.slug}${wide && c.wide ? "-wide" : ""}`;
    const poster = `${base}.jpg`;
    const video = c.kind === "video" && fileExists(`${base}.mp4`);
    let status;
    if (c.soon) status = "coming";
    else if (c.kind === "video") status = video ? "ready" : "in-progress";
    else status = fileExists(poster) ? "ready" : "in-progress";
    return { id, slug: c.slug, line: data.lines[id], note: c.note || null, clip: video ? `${base}.mp4` : null, poster, status };
  });
}

export async function loadWorlds(url = "data/worlds.json") {
  return (await fetch(url)).json();
}

export async function probeFiles(paths) {
  const found = new Set();
  await Promise.all(
    paths.map(async (p) => {
      try {
        const r = await fetch(p, { method: "HEAD" });
        if (r.ok) found.add(p);
      } catch {}
    }),
  );
  return (p) => found.has(p);
}
