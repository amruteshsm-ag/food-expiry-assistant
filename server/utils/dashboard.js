const {
  rankItem,
  getDaysSince,
  toDateOnly,
  URGENCY,
  SAFETY_STATUS,
} = require("./ranking");
const { getToday } = require("./today");

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const DEFAULT_DAYS = 30;
const MAX_DAYS = 365;
const WEEK_DAYS = 7; // "this week" = the date is today or within the next 7 days

/**
 * Reads the ?days= value. Returns 30 when it is missing,
 * a whole number from 1 to 365 when it is valid, otherwise null.
 */
function parseDays(value) {
  if (value === undefined) return DEFAULT_DAYS;
  if (typeof value !== "string" || !/^\d+$/.test(value.trim())) return null;
  const days = Number(value.trim());
  return days >= 1 && days <= MAX_DAYS ? days : null;
}

/** Rounds to 3 decimals so sums like 0.1 + 0.2 do not show 0.30000000000000004. */
function round(number) {
  return Math.round(number * 1000) / 1000;
}

/** Adds whole days to a YYYY-MM-DD date (use a negative number to go back). */
function addDays(dateText, offset) {
  const date = toDateOnly(dateText);
  return new Date(date.getTime() + offset * MS_PER_DAY)
    .toISOString()
    .slice(0, 10);
}

/** Totals and lists for the items that are still in stock. */
function summarizeItems(items, rules, today) {
  const byUrgency = {};
  for (const label of Object.values(URGENCY)) byUrgency[label] = 0;

  let pastDate = 0;
  let needVerification = 0;
  let donationEligible = 0;
  const expiringThisWeek = [];

  for (const item of items) {
    const ranking = rankItem(item, rules, today);

    byUrgency[ranking.urgency] += 1;
    if (ranking.daysLeft < 0) pastDate += 1;
    if (ranking.safetyStatus === SAFETY_STATUS.UNCERTAIN) needVerification += 1;
    if (ranking.eligibleForDonation) donationEligible += 1;

    if (ranking.daysLeft >= 0 && ranking.daysLeft <= WEEK_DAYS) {
      expiringThisWeek.push({
        id: item.id,
        name: item.name,
        category: item.category,
        quantity: item.quantity,
        unit: item.unit,
        expiry_date: item.expiry_date,
        daysLeft: ranking.daysLeft,
        urgency: ranking.urgency,
        action: ranking.action,
      });
    }
  }

  expiringThisWeek.sort(
    (a, b) => a.daysLeft - b.daysLeft || a.name.localeCompare(b.name)
  );

  return {
    total: items.length,
    byUrgency,
    pastDate,
    needVerification,
    donationEligible,
    expiringThisWeekCount: expiringThisWeek.length,
    expiringThisWeek,
  };
}

/**
 * Adds up the recorded events of the last `days` days (today included),
 * grouped by unit. saved = eaten + donated.
 * The time zone decides which calendar day an event belongs to.
 *
 * Returns:
 *  - counts: how many events of each type
 *  - totals: the amounts for the whole period, one row per unit
 *  - daily:  for each unit, one entry for every day of the period
 *            (oldest first, ending today), with zeros on quiet days
 */
function summarizeEvents(events, today, days, timeZone) {
  const counts = { EATEN: 0, DONATED: 0, WASTED: 0 };
  const byUnit = new Map();

  // Every date of the period, oldest first, ending today
  const dates = [];
  for (let ago = days - 1; ago >= 0; ago -= 1) {
    dates.push(addDays(today, -ago));
  }

  for (const event of events) {
    if (!Object.hasOwn(counts, event.event_type)) continue;

    const eventDay = getToday(timeZone, new Date(event.event_date));
    const daysAgo = getDaysSince(eventDay, today);
    if (daysAgo < 0 || daysAgo > days - 1) continue;

    counts[event.event_type] += 1;

    if (!byUnit.has(event.unit)) {
      byUnit.set(event.unit, {
        unit: event.unit,
        EATEN: 0,
        DONATED: 0,
        WASTED: 0,
        days: dates.map((date) => ({ date, EATEN: 0, DONATED: 0, WASTED: 0 })),
      });
    }

    const row = byUnit.get(event.unit);
    const quantity = Number(event.quantity);
    row[event.event_type] += quantity;
    row.days[days - 1 - daysAgo][event.event_type] += quantity;
  }

  const rows = [...byUnit.values()].sort((a, b) =>
    a.unit.localeCompare(b.unit)
  );

  const totals = rows.map((row) => ({
    unit: row.unit,
    eaten: round(row.EATEN),
    donated: round(row.DONATED),
    wasted: round(row.WASTED),
    saved: round(row.EATEN + row.DONATED),
  }));

  const daily = rows.map((row) => ({
    unit: row.unit,
    days: row.days.map((day) => ({
      date: day.date,
      eaten: round(day.EATEN),
      donated: round(day.DONATED),
      saved: round(day.EATEN + day.DONATED),
      wasted: round(day.WASTED),
    })),
  }));

  return { periodDays: days, counts, totals, daily };
}

/**
 * Builds the whole dashboard from plain data (no database inside, so it is easy to test).
 * today is passed in. timeZone is optional and falls back to APP_TIMEZONE.
 */
function buildDashboard({ items, rules, events, today, days = DEFAULT_DAYS, timeZone }) {
  return {
    today,
    items: summarizeItems(items, rules, today),
    events: summarizeEvents(events, today, days, timeZone),
  };
}

module.exports = {
  DEFAULT_DAYS,
  MAX_DAYS,
  parseDays,
  summarizeItems,
  summarizeEvents,
  buildDashboard,
};