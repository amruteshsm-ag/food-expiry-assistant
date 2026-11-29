/**
 * Returns today's date as YYYY-MM-DD in the given time zone.
 * The time zone comes from APP_TIMEZONE in .env (for example Asia/Kolkata).
 * "now" can be passed in so tests always give the same answer.
 */
function getToday(timeZone, now = new Date()) {
  const zone = timeZone || process.env.APP_TIMEZONE || "UTC";

  let parts;
  try {
    parts = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
  } catch {
    throw new Error(`Invalid time zone "${zone}". Check APP_TIMEZONE in .env.`);
  }

  const get = (type) => parts.find((part) => part.type === type).value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

module.exports = { getToday };