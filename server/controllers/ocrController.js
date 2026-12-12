const { parseExpiryDates } = require("../utils/dateParser");

const MAX_TEXT_LENGTH = 5000;

// POST /api/ocr/parse-date   body: { "text": "...text read from the photo..." }
function parseDate(req, res) {
  const text = req.body && req.body.text;

  if (typeof text !== "string" || text.trim() === "") {
    return res.status(400).json({
      status: "error",
      message: "Validation failed.",
      errors: { text: "Send the text that was read from the photo." },
    });
  }
  if (text.length > MAX_TEXT_LENGTH) {
    return res.status(400).json({
      status: "error",
      message: "Validation failed.",
      errors: { text: `The text must be ${MAX_TEXT_LENGTH} characters or fewer.` },
    });
  }

  return res.json({ status: "ok", ...parseExpiryDates(text) });
}

module.exports = { parseDate };