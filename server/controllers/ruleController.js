const { validateRulesInput } = require("../utils/ruleValidation");
const ruleModel = require("../models/ruleModel");

// GET /api/rules
async function getRules(req, res) {
  try {
    const rules = await ruleModel.getAllRules();
    return res.json({ status: "ok", count: rules.length, rules });
  } catch (err) {
    console.error("Get rules failed:", err.message);
    return res
      .status(500)
      .json({ status: "error", message: "Could not load the rules." });
  }
}

// PUT /api/rules
async function updateRules(req, res) {
  try {
    const { isValid, errors, data } = validateRulesInput(req.body);

    if (!isValid) {
      return res
        .status(400)
        .json({ status: "error", message: "Validation failed.", errors });
    }

    // If "dairy" is sent and "Dairy" already exists, update "Dairy"
    // instead of creating a second category with different capital letters.
    const existing = await ruleModel.getAllRules();
    const spelling = new Map(
      existing.map((rule) => [rule.category.trim().toLowerCase(), rule.category])
    );
    const rules = data.map((rule) => ({
      ...rule,
      category: spelling.get(rule.category.toLowerCase()) || rule.category,
    }));

    await ruleModel.upsertRules(rules);

    const updated = await ruleModel.getAllRules();
    return res.json({ status: "ok", count: updated.length, rules: updated });
  } catch (err) {
    console.error("Update rules failed:", err.message);
    return res
      .status(500)
      .json({ status: "error", message: "Could not save the rules." });
  }
}

module.exports = { getRules, updateRules };