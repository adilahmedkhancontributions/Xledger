// Shared, serialisable constants & pure helpers (safe for server and client).

export type Category = "food" | "sports" | "trip" | "other";

export const CATEGORIES: Record<
  Category,
  { label: string; gradient: string; soft: string; text: string; hex: [string, string] }
> = {
  food: {
    label: "Food",
    gradient: "from-orange-400 to-rose-500",
    soft: "bg-orange-500/12",
    text: "text-orange-500",
    hex: ["#ff9f0a", "#ff453a"],
  },
  sports: {
    label: "Sports",
    gradient: "from-emerald-400 to-teal-600",
    soft: "bg-emerald-500/12",
    text: "text-emerald-500",
    hex: ["#30d158", "#0a9396"],
  },
  trip: {
    label: "Trip",
    gradient: "from-sky-400 to-indigo-600",
    soft: "bg-sky-500/12",
    text: "text-sky-500",
    hex: ["#64d2ff", "#5e5ce6"],
  },
  other: {
    label: "Other",
    gradient: "from-fuchsia-400 to-purple-600",
    soft: "bg-purple-500/12",
    text: "text-purple-500",
    hex: ["#bf5af2", "#8944ab"],
  },
};

export const catOf = (c: string) => CATEGORIES[(c as Category) in CATEGORIES ? (c as Category) : "other"];

export const ROLE_LABEL: Record<string, string> = {
  admin: "Admin",
  member: "Member",
  staff: "Office Boy",
};

export const METHODS: Record<string, string> = {
  cash: "Cash",
  bank: "Bank transfer",
  mobile: "Mobile wallet",
  wallet: "Personal wallet",
  other: "Other",
};

export const AVATAR_COLORS: Record<string, string> = {
  blue: "from-sky-400 to-blue-600",
  indigo: "from-indigo-400 to-violet-600",
  purple: "from-fuchsia-400 to-purple-600",
  pink: "from-pink-400 to-rose-600",
  red: "from-red-400 to-red-600",
  orange: "from-amber-400 to-orange-600",
  green: "from-lime-400 to-green-600",
  teal: "from-teal-300 to-cyan-600",
  gray: "from-zinc-400 to-zinc-600",
};

export const CURRENCIES = ["PKR", "INR", "USD", "EUR", "GBP", "AED", "SAR", "BDT", "LKR", "NPR", "CAD", "AUD"];

export type PayStatus = "paid" | "partial" | "unpaid";

export function payStatus(share: number, paid: number): PayStatus {
  if (paid >= share) return "paid";
  if (paid > 0) return "partial";
  return "unpaid";
}

/** Split an integer total as evenly as possible; the first `rem` people pay 1 more. */
export function distribute(total: number, n: number): number[] {
  if (n <= 0) return [];
  const base = Math.floor(total / n);
  const rem = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < rem ? 1 : 0));
}

export function moneyFmt(n: number, currency = "PKR") {
  const sign = n < 0 ? "-" : "";
  const abs = Math.abs(Math.round(n));
  let num = abs.toLocaleString("en-US");
  const symbols: Record<string, string> = {
    PKR: "Rs ", INR: "₹", USD: "$", EUR: "€", GBP: "£", AED: "AED ", SAR: "SAR ",
    BDT: "৳", LKR: "Rs ", NPR: "Rs ", CAD: "CA$", AUD: "A$",
  };
  return `${sign}${symbols[currency] ?? currency + " "}${num}`;
}

export function whatsappLink(phone: string | null | undefined, countryCode: string, text: string) {
  let d = (phone ?? "").replace(/\D/g, "");
  if (!d) return null;
  if (d.startsWith("00")) d = d.slice(2);
  else if (d.startsWith("0")) d = countryCode.replace(/\D/g, "") + d.slice(1);
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function fmtDate(d: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  const dt = new Date(d.length === 10 ? d + "T12:00:00" : d);
  return dt.toLocaleDateString("en-GB", opts);
}

export function timeAgo(iso: string) {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 45) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return fmtDate(iso, { day: "numeric", month: "short" });
}

export function greeting() {
  const h = new Date().getUTCHours() + 5; // PKT-ish default; purely cosmetic
  const hh = h % 24;
  if (hh < 5) return "Good evening";
  if (hh < 12) return "Good morning";
  if (hh < 17) return "Good afternoon";
  return "Good evening";
}

export const walletLabels = {
  deposit: "Deposit",
  deduction: "Deduction",
  withdrawal: "Withdrawal",
  refund: "Refund",
} as const;

export type WalletKind = keyof typeof walletLabels;
