const { toDateOnly, getDaysLeft } = require("./ranking");

// Allowed values. The React form will use the same lists for its dropdowns.
const UNITS = ["kg", "g", "litre", "ml", "pieces", "packs"];
const STORAGE_TYPES = ["Fridge", "Freezer", "Pantry"];
const PACKAGE_STATUSES = ["Opened", "Sealed"];

const MAX_NAME_LENGTH = 100;
const MAX_CATEGORY_LENGTH = 50;
const MAX_CODE_LENGTH = 50; // barcode and batch number
const MAX_QUANTITY = 100000;
const MAX_PRICE = 1000000;
const MAX_FRIDGE_AGE_DAYS = 30; // how far back a fridge date may be

function isBlank(value) {
  return (
    value === undefined ||
    value === null ||
    (typeof value === "string" && value.trim() === "")
  );
}

/** Finds a value in a fixed list, ignoring capital letters. Returns the official spelling. */
function matchOption(value, options) {
  if (typeof value !== "string") return null;
  const wanted = value.trim().toLowerCase();
  return options.find((option) => option.toLowerCase() === wanted) || null;
}

/** Accepts a number, or text like "2.5" (HTML forms send numbers as text). */
function parseQuantity(value) {
  if (typeof value === "number") return value;
  if (typeof value === "string" && /^\d+(\.\d+)?$/.test(value.trim())) {
    return Number(value.trim());
  }
  return NaN;
}

/** Same rules as a quantity, used for prices. A price of 0 is allowed. */
const parsePrice = parseQuantity;

/** Returns the trimmed YYYY-MM-DD text if it is a real date, otherwise null. */
function parseDate(value) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  try {
    toDateOnly(text);
    return text;
  } catch {
    return null;
  }
}

/**
 * Checks the body of a create or update request for a stock item (one batch).
 * referenceDate is "today" (YYYY-MM-DD or Date), passed in so tests are stable.
 * Returns { isValid, errors, data }.
 *  - errors: one message per bad field, e.g. { quantity: "..." }
 *  - data: only the allowed fields, cleaned up (null when invalid)
 */
function validateItemInput(body, referenceDate) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      isValid: false,
      errors: { body: "Request body must be a JSON object." },
      data: null,
    };
  }

  const errors = {};
  const data = {};

  // name
  if (typeof body.name !== "string" || body.name.trim() === "") {
    errors.name = "Name is required.";
  } else if (body.name.trim().length > MAX_NAME_LENGTH) {
    errors.name = `Name must be ${MAX_NAME_LENGTH} characters or fewer.`;
  } else {
    data.name = body.name.trim();
  }

  // category
  if (typeof body.category !== "string" || body.category.trim() === "") {
    errors.category = "Category is required.";
  } else if (body.category.trim().length > MAX_CATEGORY_LENGTH) {
    errors.category = `Category must be ${MAX_CATEGORY_LENGTH} characters or fewer.`;
  } else {
    data.category = body.category.trim();
  }

  // quantity
  const quantity = parseQuantity(body.quantity);
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > MAX_QUANTITY) {
    errors.quantity = `Quantity must be a number greater than 0 and at most ${MAX_QUANTITY}.`;
  } else {
    data.quantity = quantity;
  }

  // unit
  const unit = matchOption(body.unit, UNITS);
  if (!unit) {
    errors.unit = `Unit must be one of: ${UNITS.join(", ")}.`;
  } else {
    data.unit = unit;
  }

  // expiry_date (a date in the past is allowed, so old items can be recorded)
  const expiryDate = parseDate(body.expiry_date);
  if (!expiryDate) {
    errors.expiry_date =
      "Expiry date is required in the format YYYY-MM-DD and must be a real date.";
  } else {
    data.expiry_date = expiryDate;
  }

  // storage
  const storage = matchOption(body.storage, STORAGE_TYPES);
  if (!storage) {
    errors.storage = `Storage must be one of: ${STORAGE_TYPES.join(", ")}.`;
  } else {
    data.storage = storage;
  }

  // package_status
  const packageStatus = matchOption(body.package_status, PACKAGE_STATUSES);
  if (!packageStatus) {
    errors.package_status = `Package status must be one of: ${PACKAGE_STATUSES.join(", ")}.`;
  } else {
    data.package_status = packageStatus;
  }

  // barcode and batch_no (optional text)
  for (const [field, label] of [
    ["barcode", "Barcode"],
    ["batch_no", "Batch number"],
  ]) {
    const raw = body[field];
    if (isBlank(raw)) {
      data[field] = null;
    } else if (typeof raw !== "string" && typeof raw !== "number") {
      errors[field] = `${label} must be text.`;
    } else if (String(raw).trim().length > MAX_CODE_LENGTH) {
      errors[field] = `${label} must be ${MAX_CODE_LENGTH} characters or fewer.`;
    } else {
      data[field] = String(raw).trim();
    }
  }

  // unit_cost and selling_price (optional, price per unit)
  for (const [field, label] of [
    ["unit_cost", "Cost price"],
    ["selling_price", "Selling price"],
  ]) {
    if (isBlank(body[field])) {
      data[field] = null;
    } else {
      const price = parsePrice(body[field]);
      if (!Number.isFinite(price) || price < 0 || price > MAX_PRICE) {
        errors[field] = `${label} must be a number from 0 to ${MAX_PRICE}.`;
      } else {
        data[field] = price;
      }
    }
  }

  // stored_on (optional): the date the item went into the fridge
  if (isBlank(body.stored_on)) {
    data.stored_on = null;
  } else {
    const storedOn = parseDate(body.stored_on);
    if (!storedOn) {
      errors.stored_on =
        "Fridge date must be in the format YYYY-MM-DD and must be a real date.";
    } else if (getDaysLeft(storedOn, referenceDate) > 0) {
      errors.stored_on = "Fridge date cannot be in the future.";
    } else if (getDaysLeft(storedOn, referenceDate) < -MAX_FRIDGE_AGE_DAYS) {
      errors.stored_on = `Fridge date cannot be more than ${MAX_FRIDGE_AGE_DAYS} days ago. Check the year. If the food really was in the fridge that long, discard it.`;
    } else {
      data.stored_on = storedOn;
    }
  }

  const isValid = Object.keys(errors).length === 0;
  return { isValid, errors, data: isValid ? data : null };
}

module.exports = {
  UNITS,
  STORAGE_TYPES,
  PACKAGE_STATUSES,
  validateItemInput,
};