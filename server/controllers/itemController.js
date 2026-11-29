const { validateItemInput } = require("../utils/validation");
const { getToday } = require("../utils/today");
const { rankItem } = require("../utils/ranking");
const itemModel = require("../models/itemModel");
const ruleModel = require("../models/ruleModel");

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Adds the ranking result (days left, urgency, action...) to an item. */
function withRanking(item, rules, today) {
  return { ...item, ranking: rankItem(item, rules, today) };
}

// GET /api/items
async function getItems(req, res) {
  try {
    const [items, rules] = await Promise.all([
      itemModel.getAllItems(),
      ruleModel.getAllRules(),
    ]);
    const today = getToday();
    const result = items.map((item) => withRanking(item, rules, today));

    return res.json({
      status: "ok",
      today,
      count: result.length,
      items: result,
    });
  } catch (err) {
    console.error("List items failed:", err.message);
    return res
      .status(500)
      .json({ status: "error", message: "Could not load the items." });
  }
}

// GET /api/items/:id
async function getItem(req, res) {
  try {
    const { id } = req.params;

    if (!UUID_PATTERN.test(id)) {
      return res
        .status(400)
        .json({ status: "error", message: "Item id is not valid." });
    }

    const item = await itemModel.getItemById(id);
    if (!item) {
      return res
        .status(404)
        .json({ status: "error", message: "Item not found." });
    }

    const rules = await ruleModel.getAllRules();
    return res.json({
      status: "ok",
      today: getToday(),
      item: withRanking(item, rules, getToday()),
    });
  } catch (err) {
    console.error("Get item failed:", err.message);
    return res
      .status(500)
      .json({ status: "error", message: "Could not load the item." });
  }
}

// POST /api/items
async function createItem(req, res) {
  try {
    const { isValid, errors, data } = validateItemInput(req.body, getToday());

    if (!isValid) {
      return res
        .status(400)
        .json({ status: "error", message: "Validation failed.", errors });
    }

    const item = await itemModel.createItem(data);
    return res.status(201).json({ status: "ok", item });
  } catch (err) {
    console.error("Create item failed:", err.message);
    return res
      .status(500)
      .json({ status: "error", message: "Could not save the item." });
  }
}

module.exports = { getItems, getItem, createItem };