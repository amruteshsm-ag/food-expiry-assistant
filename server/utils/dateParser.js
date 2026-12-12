const { toDateOnly } = require("./ranking");

const MONTH_NAMES = [
  "JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE",
  "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER",
];
const MONTH_ABBR = MONTH_NAMES.map((name) => name.slice(0, 3)).join("|");
// A month word: its first three letters, then up to six more letters (DEC, DECEMBER, SEPT)
const MONTH_WORD = `(${MONTH_ABBR})[A-Z]{0,6}`;

// Words that come right before an expiry date, or a manufacture date.
const EXPIRY_END =
  /\b(?:EXP(?:IRY|IRES|IRATION)?\.?|BEST\s?(?:BEFORE|BY)|USE\s?(?:BY|BEFORE)|BBE?)(?:\s?DATE)?\s?[.\-]?\s?$/;
const MADE_END =
  /\b(?:MFG|MFD|MFR|MANUFACTURED?|MANUFACTURING|PKD|PACKED|PACKING|PACKAGED|PRODUCED|PRODUCTION|DOM)(?:\s?(?:DATE|ON))?\s?[.\-]?\s?$/;

// The date shapes, tried in this order. Day comes first, as in India.
const PATTERNS = [
  { kind: "dmy", re: /(\d{1,2})\s?[/\-.]\s?(\d{1,2})\s?[/\-.]\s?(\d{4}|\d{2})(?!\d)/g },
  {
    kind: "dMonY",
    re: new RegExp(`(\\d{1,2})\\s?[-/. ]?\\s?${MONTH_WORD}\\s?[-/.' ]?\\s?(\\d{4}|\\d{2})(?!\\d)`, "g"),
  },
  {
    kind: "MonY",
    re: new RegExp(`\\b${MONTH_WORD}\\s?[-/.' ]?\\s?(\\d{4}|\\d{2})(?!\\d)`, "g"),
  },
  { kind: "monthYear4", re: /(?<!\d)(\d{1,2})\s?[/\-.]\s?(\d{4})(?!\d)/g },
  // 12/26 could also be a day and month, so it is only used after EXP, BB and similar words.
  { kind: "monthYear2", re: /(?<!\d)(\d{1,2})\s?[/\-.]\s?(\d{2})(?!\d)/g },
];

function pad(number) {
  return String(number).padStart(2, "0");
}

function fullYear(text) {
  return text.length === 2 ? 2000 + Number(text) : Number(text);
}

function monthNumber(word) {
  return MONTH_NAMES.findIndex((name) => name.startsWith(word.slice(0, 3))) + 1;
}

/** Upper case, one line, and common OCR mistakes (O for 0, I or L for 1) fixed inside dates. */
function normalize(text) {
  return String(text)
    .toUpperCase()
    .replace(/[\r\n\t]+/g, " ")
    .replace(/(?<=\d)[OQ](?=[\d/\-.])/g, "0")
    .replace(/(?<=[/\-.])[OQ](?=\d)/g, "0")
    .replace(/(?<=\d)[IL](?=[\d/\-.])/g, "1")
    .replace(/[,;:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Looks at the words just before a date: "expiry", "made" or "none". */
function labelBefore(text, start) {
  const before = text.slice(Math.max(0, start - 40), start);
  if (EXPIRY_END.test(before)) return "expiry";
  if (MADE_END.test(before)) return "made";
  return "none";
}

/** Builds YYYY-MM-DD from a matched pattern, or returns null if it is not a real date. */
function buildDate(kind, match) {
  let day = null;
  let month;
  let year;

  if (kind === "dmy") {
    day = Number(match[1]);
    month = Number(match[2]);
    year = fullYear(match[3]);
  } else if (kind === "dMonY") {
    day = Number(match[1]);
    month = monthNumber(match[2]);
    year = fullYear(match[3]);
  } else if (kind === "MonY") {
    month = monthNumber(match[1]);
    year = fullYear(match[2]);
  } else {
    month = Number(match[1]);
    year = fullYear(match[2]);
  }

  if (month < 1 || month > 12 || year < 2000 || year > 2099) return null;
  // A month with no day means the last day of that month
  if (day === null) day = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const text = `${year}-${pad(month)}-${pad(day)}`;
  try {
    toDateOnly(text); // rejects dates that do not exist, like 31 February
  } catch {
    return null;
  }
  return text;
}

/**
 * Finds expiry dates in the text read from a photo.
 * Returns { best, candidates, ignored }:
 *  - best: the date to suggest ({ date, confidence, raw, monthOnly }) or null
 *  - candidates: every possible expiry date found, earliest first
 *  - ignored: manufacture dates that were left out
 * Confidence is "high" (the date follows EXP, BEST BEFORE, USE BY...),
 * "medium" (one date, no label) or "low" (several dates, no label).
 * If two labelled dates are found, the earlier one is suggested, to be safe.
 */
function parseExpiryDates(text) {
  if (typeof text !== "string" || text.trim() === "") {
    return { best: null, candidates: [], ignored: [] };
  }

  const clean = normalize(text);
  let working = clean;
  const found = [];

  for (const { kind, re } of PATTERNS) {
    re.lastIndex = 0;
    const spans = [];
    let match;
    while ((match = re.exec(working)) !== null) {
      spans.push([match.index, match.index + match[0].length]);
      const label = labelBefore(clean, match.index);
      if (kind === "monthYear2" && label === "none") continue;
      const date = buildDate(kind, match);
      if (date) {
        found.push({
          date,
          label,
          raw: match[0].trim(),
          monthOnly: kind === "MonY" || kind.startsWith("monthYear"),
        });
      }
    }
    // Blank out what was matched, so a later pattern does not read the same digits again
    for (const [from, to] of spans) {
      working = working.slice(0, from) + " ".repeat(to - from) + working.slice(to);
    }
  }

  const ignored = found.filter((item) => item.label === "made").map((item) => item.date);

  const byDate = new Map();
  for (const item of found) {
    if (item.label === "made") continue;
    const old = byDate.get(item.date);
    if (!old || (old.label !== "expiry" && item.label === "expiry")) {
      byDate.set(item.date, item);
    }
  }
  const candidates = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));

  const labelled = candidates.filter((item) => item.label === "expiry");
  let best = null;
  if (labelled.length > 0) {
    best = { ...labelled[0], confidence: "high" }; // the earliest one, to be safe
  } else if (candidates.length === 1) {
    best = { ...candidates[0], confidence: "medium" };
  } else if (candidates.length > 1) {
    best = { ...candidates[candidates.length - 1], confidence: "low" }; // the latest date
  }

  return { best, candidates, ignored };
}

module.exports = { parseExpiryDates };