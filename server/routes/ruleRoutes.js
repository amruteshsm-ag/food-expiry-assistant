const express = require("express");
const { getRules, updateRules } = require("../controllers/ruleController");

const router = express.Router();

router.get("/", getRules);
router.put("/", updateRules);

module.exports = router;