const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** Turns "2026-12-05" into "5 Dec 2026" (no time zone maths, so no off-by-one bugs). */
export function formatDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || "");
  if (!match) return value || "";
  return `${Number(match[3])} ${MONTHS[Number(match[2]) - 1]} ${match[1]}`;
}

/** Turns the days-left number into words. */
export function daysLeftText(daysLeft) {
  if (daysLeft === 0) return "Expires today";
  if (daysLeft === 1) return "1 day left";
  if (daysLeft > 1) return `${daysLeft} days left`;
  if (daysLeft === -1) return "Expired 1 day ago";
  return `Expired ${Math.abs(daysLeft)} days ago`;
}

// The codes (USE_TODAY and so on) come from the server. These are the words shown.
export const URGENCY_LABELS = {
  USE_TODAY: "Sell today",
  USE_SOON: "Sell soon",
  SAFE: "Safe",
  DISCARD: "Remove",
};

export const ACTION_LABELS = {
  EAT_FIRST: "Sell first",
  DONATE_SOON: "Donate soon",
  DISCARD: "Remove",
};

// The database stores Fridge, Freezer and Pantry. A shop calls them differently.
const STORAGE_LABELS = {
  Fridge: "Chiller",
  Freezer: "Freezer",
  Pantry: "Shelf",
};

export function storageLabel(value) {
  return STORAGE_LABELS[value] || value;
}

/** Turns 1248 into "₹1,248" and 52.5 into "₹52.5". Returns "" when there is no number. */
export function formatMoney(value) {
  if (value === null || value === undefined || value === "") return "";
  const number = Number(value);
  if (!Number.isFinite(number)) return "";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(number);
}

/** quantity × price, rounded to paise. Returns null when the price is missing. */
export function stockValue(quantity, price) {
  if (price === null || price === undefined || price === "") return null;
  const total = Number(quantity) * Number(price);
  if (!Number.isFinite(total)) return null;
  return Math.round(total * 100) / 100;
}