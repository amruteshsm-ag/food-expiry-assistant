const MAX_RULES = 50;
const MAX_CATEGORY_LENGTH = 50;

const LIMITS = {
  grace_days: { min: 0, max: 7 },
  donate_min_days: { min: 0, max: 365 },
  max_fridge_days: { min: 1, max: 14 },
};

function isBlank(value) {
  return (
    value === undefined ||
    value === null ||
    (typeof value === "string" && value.trim() === "")
  );
}

/** Accepts a whole number, or text like "3" (HTML forms send numbers as text). */
function parseWholeNumber(value) {
  if (typeof value === "number") return Number.isInteger(value) ? value : NaN;
  if (typeof value === "string" && /^\d+$/.test(value.trim())) {
    return Number(value.trim());
  }
  return NaN;
}

function checkNumber(value, field, errors, errorKey) {
  const { min, max } = LIMITS[field];
  const number = parseWholeNumber(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    errors[errorKey] = `${field} must be a whole number from ${min} to ${max}.`;
    return null;
  }
  return number;
}

/**
 * Checks the body of a "save category rules" request: { rules: [ ... ] }.
 * Returns { isValid, errors, data }. Only the four rule fields are kept.
 * Error keys include the position of the rule, like "rules[1].grace_days".
 */
function validateRulesInput(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      isValid: false,
      errors: { body: "Request body must be a JSON object." },
      data: null,
    };
  }

  if (!Array.isArray(body.rules) || body.rules.length === 0) {
    return {
      isValid: false,
      errors: { rules: "rules must be a list with at least one category rule." },
      data: null,
    };
  }

  if (body.rules.length > MAX_RULES) {
    return {
      isValid: false,
      errors: { rules: `rules can contain at most ${MAX_RULES} categories.` },
      data: null,
    };
  }

  const errors = {};
  const data = [];
  const seen = new Set();

  body.rules.forEach((rule, index) => {
    const prefix = `rules[${index}]`;

    if (!rule || typeof rule !== "object" || Array.isArray(rule)) {
      errors[prefix] = "Each rule must be an object.";
      return;
    }

    const clean = {};

    // category
    if (typeof rule.category !== "string" || rule.category.trim() === "") {
      errors[`${prefix}.category`] = "Category is required.";
    } else if (rule.category.trim().length > MAX_CATEGORY_LENGTH) {
      errors[`${prefix}.category`] = `Category must be ${MAX_CATEGORY_LENGTH} characters or fewer.`;
    } else {
      const category = rule.category.trim();
      const key = category.toLowerCase();
      if (seen.has(key)) {
        errors[`${prefix}.category`] = "This category appears more than once.";
      } else {
        seen.add(key);
        clean.category = category;
      }
    }

    // required numbers
    clean.grace_days = checkNumber(
      rule.grace_days,
      "grace_days",
      errors,
      `${prefix}.grace_days`
    );
    clean.donate_min_days = checkNumber(
      rule.donate_min_days,
      "donate_min_days",
      errors,
      `${prefix}.donate_min_days`
    );

    // optional number: empty means "no fridge limit"
    if (isBlank(rule.max_fridge_days)) {
      clean.max_fridge_days = null;
    } else {
      clean.max_fridge_days = checkNumber(
        rule.max_fridge_days,
        "max_fridge_days",
        errors,
        `${prefix}.max_fridge_days`
      );
    }

    data.push(clean);
  });

  const isValid = Object.keys(errors).length === 0;
  return { isValid, errors, data: isValid ? data : null };
}

module.exports = { LIMITS, validateRulesInput };