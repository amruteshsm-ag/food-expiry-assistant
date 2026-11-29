const { validateItemInput } = require("../utils/validation");
const { getToday } = require("../utils/today");
const itemModel = require("../models/itemModel");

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

module.exports = { createItem };