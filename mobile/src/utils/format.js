export function money(value = 0, { signed = false } = {}) {
  const n = Number(value) || 0;
  const abs = Math.abs(n).toLocaleString("en-IN", {
    maximumFractionDigits: 0,
  });
  if (!signed) return `₹${abs}`;
  if (n < 0) return `−₹${abs}`;
  if (n > 0) return `+₹${abs}`;
  return `₹${abs}`;
}

export function shortDate(value) {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function pct(value) {
  const n = Number(value) || 0;
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(1)}%`;
}
