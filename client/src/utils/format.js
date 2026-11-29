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
  if (daysLeft === 0) return "Date is today";
  if (daysLeft === 1) return "1 day left";
  if (daysLeft > 1) return `${daysLeft} days left`;
  if (daysLeft === -1) return "1 day past the date";
  return `${Math.abs(daysLeft)} days past the date`;
}

export const URGENCY_LABELS = {
  USE_TODAY: "Use today",
  USE_SOON: "Use soon",
  SAFE: "Safe",
  DISCARD: "Discard",
};

export const ACTION_LABELS = {
  EAT_FIRST: "Eat first",
  DONATE_SOON: "Donate soon",
  DISCARD: "Discard",
};