import { formatPrice } from "./currency.js";

const NUMBER = "201090113777";
const MAX_IDEA = 600;

function summary(sel) {
  const parts = [`${sel.length}s`];
  if (sel.format) parts.push(sel.format);
  if (sel.ugc) parts.push("UGC-style person");
  parts.push(...(sel.extras || []));
  if (sel.extraVersions > 0) parts.push(`${sel.extraVersions} extra version(s)`);
  if (sel.rush) parts.push("rush");
  return parts.join(", ");
}

export function buildWhatsAppLink({ name, contact, idea, world, currency, selection, total }) {
  const text = String(idea ?? "");
  const shortIdea = text.length > MAX_IDEA ? text.slice(0, MAX_IDEA) + "…" : text;
  const estimate = total === null || total === undefined ? "no estimate yet" : `${formatPrice(total, currency)} (${currency})`;
  const body = [
    "Hi Mahmoud, I'd like a quote.",
    `Name: ${name}`,
    `Contact: ${contact}`,
    `World: ${world}`,
    `Selection: ${summary(selection)}`,
    `Estimate: ${estimate}`,
    `Idea: ${shortIdea}`,
  ].join("\n");
  return `https://wa.me/${NUMBER}?text=${encodeURIComponent(body)}`;
}
