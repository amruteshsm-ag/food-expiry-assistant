const express = require("express");
const { parseDate } = require("../controllers/ocrController");

const router = express.Router();

router.post("/parse-date", parseDate);

module.exports = router;