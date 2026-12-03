// Spreadsheet programs run text that starts with one of these as a formula.
const FORMULA_STARTS = ["=", "+", "-", "@", "\t", "\r"];

/** Makes one value safe to put in a CSV cell. */
export function escapeCsvCell(value) {
  let text = value === null || value === undefined ? "" : String(value);

  // Only text can be a formula. Real numbers, like -1, are left alone.
  // A leading apostrophe keeps the cell as plain text.
  if (typeof value === "string" && text !== "" && FORMULA_STARTS.includes(text[0])) {
    text = `'${text}`;
  }

  // Cells with commas, quotation marks or line breaks must be wrapped in quotes,
  // and any quotation mark inside is doubled.
  if (/[",\r\n]/.test(text)) {
    text = `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

/**
 * Turns a list of column names and a list of rows into CSV text.
 * The first character is a byte-order mark, so Excel reads names
 * in any language correctly.
 */
export function buildCsv(headers, rows) {
  const lines = [headers, ...rows].map((row) =>
    row.map(escapeCsvCell).join(",")
  );
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}

/** Saves CSV text as a file in the person's Downloads folder. */
export function downloadCsv(filename, csvText) {
  const blob = new Blob([csvText], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();

  // Give the browser a moment to start the download, then free the memory.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The items the app marks as eligible for donation. */
export function getDonationItems(items) {
  return items.filter((item) => item.ranking.eligibleForDonation);
}

/** Builds the donation list as CSV text. today is YYYY-MM-DD. */
export function buildDonationCsv(items, today) {
  const headers = [
    "Name",
    "Category",
    "Quantity",
    "Unit",
    "Date on pack",
    "Days left",
    "Stored in",
    "Package",
    "Date it went into the fridge",
    "Exported on",
  ];

  const rows = getDonationItems(items).map((item) => [
    item.name,
    item.category,
    item.quantity,
    item.unit,
    item.expiry_date,
    item.ranking.daysLeft,
    item.storage,
    item.package_status,
    item.stored_on || "",
    today,
  ]);

  return buildCsv(headers, rows);
}