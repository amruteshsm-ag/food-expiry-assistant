const EVENT_TYPES = ["EATEN", "DONATED", "WASTED"];
const MAX_QUANTITY = 100000;

/** Accepts a number, or text like "2.5" (HTML forms send numbers as text). */
function parseQuantity(value) {
  if (typeof value === "number") return value;
  if (typeof value === "string" && /^\d+(\.\d+)?$/.test(value.trim())) {
    return Number(value.trim());
  }
  return NaN;
}

/**
 * Checks the body of a "record event" request.
 * Returns { isValid, errors, data }. Only event_type and quantity are kept,
 * so a client cannot set the item, the owner or the date.
 */
function validateEventInput(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      isValid: false,
      errors: { body: "Request body must be a JSON object." },
      data: null,
    };
  }

  const errors = {};
  const data = {};

  const eventType =
    typeof body.event_type === "string"
      ? EVENT_TYPES.find((type) => type === body.event_type.trim().toUpperCase())
      : undefined;
  if (!eventType) {
    errors.event_type = `Event type must be one of: ${EVENT_TYPES.join(", ")}.`;
  } else {
    data.event_type = eventType;
  }

  const quantity = parseQuantity(body.quantity);
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > MAX_QUANTITY) {
    errors.quantity = `Quantity must be a number greater than 0 and at most ${MAX_QUANTITY}.`;
  } else {
    data.quantity = quantity;
  }

  const isValid = Object.keys(errors).length === 0;
  return { isValid, errors, data: isValid ? data : null };
}

module.exports = { EVENT_TYPES, validateEventInput };