export const fmtDate = (d?: string | null) =>
  d ? new Date(d.length === 10 ? d + "T00:00:00" : d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";

export const fmtDateTime = (d?: string | null) =>
  d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";

export const fmtMoney = (n: number | null | undefined, cur = "NGN") =>
  n == null ? "—" : new Intl.NumberFormat("en-NG", { style: "currency", currency: cur, maximumFractionDigits: 0 }).format(n);

export const today = () => new Date().toISOString().slice(0, 10);

export const daysFromToday = (d: string) => {
  const a = new Date(d + "T00:00:00").getTime();
  const b = new Date(today() + "T00:00:00").getTime();
  return Math.round((a - b) / 86400000);
};

export const relDay = (d: string) => {
  const n = daysFromToday(d);
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n === -1) return "yesterday";
  return n < 0 ? `${-n} days overdue` : `in ${n} days`;
};

/** Phone number as digits for wa.me links (Nigerian 0… numbers become 234…). */
export const waDigits = (p?: string | null) => {
  if (!p) return "";
  let d = p.replace(/\D/g, "");
  if (/^0[789]\d{9}$/.test(d)) d = "234" + d.slice(1);
  return d;
};

export const safeUrl = (u?: string | null) => {
  if (!u) return null;
  const v = /^https?:\/\//i.test(u) ? u : "https://" + u;
  try {
    const p = new URL(v);
    return p.protocol === "http:" || p.protocol === "https:" ? p.href : null;
  } catch {
    return null;
  }
};
