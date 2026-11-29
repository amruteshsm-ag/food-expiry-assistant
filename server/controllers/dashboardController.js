const { getToday } = require("../utils/today");
const { buildDashboard, parseDays } = require("../utils/dashboard");
const itemModel = require("../models/itemModel");
const ruleModel = require("../models/ruleModel");
const eventModel = require("../models/eventModel");

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// GET /api/dashboard   (optional: ?days=7)
async function getDashboard(req, res) {
  try {
    const days = parseDays(req.query.days);
    if (days === null) {
      return res.status(400).json({
        status: "error",
        message: "Validation failed.",
        errors: { days: "days must be a whole number from 1 to 365." },
      });
    }

    const today = getToday();

    // Ask the database for one extra day. buildDashboard then keeps exactly
    // the events whose date in your time zone falls inside the period.
    const since = new Date(Date.now() - (days + 1) * MS_PER_DAY).toISOString();

    const [items, rules, events] = await Promise.all([
      itemModel.getAllItems(),
      ruleModel.getAllRules(),
      eventModel.getEventsSince(since),
    ]);

    const dashboard = buildDashboard({ items, rules, events, today, days });
    return res.json({ status: "ok", ...dashboard });
  } catch (err) {
    console.error("Get dashboard failed:", err.message);
    return res
      .status(500)
      .json({ status: "error", message: "Could not load the dashboard." });
  }
}

module.exports = { getDashboard };