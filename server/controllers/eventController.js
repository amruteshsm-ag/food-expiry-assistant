const { validateEventInput } = require("../utils/eventValidation");
const { getToday } = require("../utils/today");
const { rankItem } = require("../utils/ranking");
const eventModel = require("../models/eventModel");
const ruleModel = require("../models/ruleModel");

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST /api/items/:id/events
async function recordEvent(req, res) {
  try {
    const { id } = req.params;
    if (!UUID_PATTERN.test(id)) {
      return res
        .status(400)
        .json({ status: "error", message: "Item id is not valid." });
    }

    const { isValid, errors, data } = validateEventInput(req.body);
    if (!isValid) {
      return res
        .status(400)
        .json({ status: "error", message: "Validation failed.", errors });
    }

    const { event, item } = await eventModel.recordEvent(
      id,
      data.event_type,
      data.quantity
    );

    const rules = await ruleModel.getAllRules();
    const today = getToday();
    return res.status(201).json({
      status: "ok",
      today,
      event,
      item: { ...item, ranking: rankItem(item, rules, today) },
    });
  } catch (err) {
    if (err.message === "ITEM_NOT_FOUND") {
      return res
        .status(404)
        .json({ status: "error", message: "Item not found." });
    }
    if (err.message === "QUANTITY_TOO_HIGH") {
      return res.status(400).json({
        status: "error",
        message: "Validation failed.",
        errors: { quantity: "Quantity is more than what is left of this item." },
      });
    }
    console.error("Record event failed:", err.message);
    return res
      .status(500)
      .json({ status: "error", message: "Could not record the event." });
  }
}

module.exports = { recordEvent };