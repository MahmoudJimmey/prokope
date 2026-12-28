const isNum = (n) => typeof n === "number" && Number.isFinite(n);
const NONE = { approved: false, total: null, lines: [] };

export function computeQuote(config, currency, sel) {
  if (!config || config.approved !== true) return NONE;
  const table = config.tables?.[currency];
  const base = table?.base?.[sel.length];
  if (!isNum(base)) return NONE;

  const lines = [{ label: `${sel.length}s video`, amount: base }];
  if (sel.ugc) {
    if (!isNum(table.ugc)) return NONE;
    lines.push({ label: "UGC-style person", amount: table.ugc });
  }
  for (const key of sel.extras || []) {
    const price = table.extras?.[key];
    if (!isNum(price)) return NONE;
    lines.push({ label: key, amount: price });
  }
  const versions = Number.isFinite(sel.extraVersions) && sel.extraVersions > 0 ? Math.floor(sel.extraVersions) : 0;
  if (versions) lines.push({ label: `${versions} extra version${versions > 1 ? "s" : ""}`, amount: Math.round(versions * table.versionRate * base) });

  if (sel.rush) {
    const subtotal = lines.reduce((s, l) => s + l.amount, 0);
    lines.push({ label: "Rush delivery", amount: Math.round(subtotal * table.rushRate) });
  }
  return { approved: true, total: lines.reduce((s, l) => s + l.amount, 0), lines };
}
