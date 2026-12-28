export function detectCurrency(timeZone) {
  let tz = timeZone;
  if (tz === undefined) {
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      tz = null;
    }
  }
  return tz === "Africa/Cairo" ? "EGP" : "USD";
}

export function formatPrice(amount, currency) {
  const n = Math.round(amount).toLocaleString("en-US");
  return currency === "EGP" ? `EGP ${n}` : `$${n}`;
}
