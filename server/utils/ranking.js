const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Items with this many days left (or fewer) are labelled USE_SOON.
// Eligible donation items count as "Donate Soon" when they are this close
// to the point where they would no longer qualify for donation.
const USE_SOON_DAYS = 3;

const URGENCY = Object.freeze({
  USE_TODAY: "USE_TODAY",
  USE_SOON: "USE_SOON",
  SAFE: "SAFE",
  DISCARD: "DISCARD",
});

const ACTION = Object.freeze({
  EAT_FIRST: "EAT_FIRST",
  DONATE_SOON: "DONATE_SOON",
  DISCARD: "DISCARD",
});

// What the storage check found. None of these mean "the food is safe".
const SAFETY_STATUS = Object.freeze({
  WITHIN_LIMIT: "WITHIN_LIMIT", // inside the configured storage limit
  OVER_LIMIT: "OVER_LIMIT", // past the configured storage limit
  UNCERTAIN: "UNCERTAIN", // information missing, user must verify
  NO_LIMIT: "NO_LIMIT", // no storage limit is configured or applicable
});

// Higher number = more urgent
const URGENCY_RANK = Object.freeze({
  [URGENCY.SAFE]: 0,
  [URGENCY.USE_SOON]: 1,
  [URGENCY.USE_TODAY]: 2,
  [URGENCY.DISCARD]: 3,
});

/**
 * Turns a date into a "date only" value (midnight UTC of that calendar day).
 * Accepts "YYYY-MM-DD" text or a JavaScript Date object.
 * Ignoring the time of day avoids timezone bugs.
 */
function toDateOnly(value) {
  if (typeof value === "string") {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) {
      throw new Error(`Invalid date "${value}". Use the format YYYY-MM-DD.`);
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const result = new Date(Date.UTC(year, month - 1, day));

    // Rejects days that do not exist, like 2026-02-31
    if (
      result.getUTCFullYear() !== year ||
      result.getUTCMonth() !== month - 1 ||
      result.getUTCDate() !== day
    ) {
      throw new Error(`Invalid date "${value}". That day does not exist.`);
    }
    return result;
  }

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return new Date(
      Date.UTC(value.getFullYear(), value.getMonth(), value.getDate())
    );
  }

  throw new Error("Invalid date. Use a YYYY-MM-DD string or a Date.");
}

/**
 * Number of calendar days from referenceDate until expiryDate.
 * 0 = today, 1 = tomorrow, negative = already past.
 * The reference date is passed in (never read from the clock here),
 * so the tests always give the same answer.
 */
function getDaysLeft(expiryDate, referenceDate) {
  const expiry = toDateOnly(expiryDate);
  const today = toDateOnly(referenceDate);
  return Math.round((expiry - today) / MS_PER_DAY);
}

/**
 * Number of calendar days that have passed since pastDate.
 * 0 = today, 2 = two days ago, negative = the date is in the future.
 */
function getDaysSince(pastDate, referenceDate) {
  // Same calculation as getDaysLeft with the two dates swapped
  return getDaysLeft(referenceDate, pastDate);
}

/**
 * Chooses an urgency label from the days left and the category's grace days.
 * Grace days are a configured quality rule. They are never a safety override.
 */
function getUrgency(daysLeft, graceDays = 0) {
  if (!Number.isInteger(daysLeft)) {
    throw new Error("daysLeft must be a whole number.");
  }
  if (!Number.isInteger(graceDays) || graceDays < 0) {
    throw new Error("graceDays must be a whole number, 0 or more.");
  }

  if (daysLeft < -graceDays) {
    return {
      urgency: URGENCY.DISCARD,
      reason: "Past the date and beyond the configured grace period",
    };
  }
  if (daysLeft < 0) {
    return {
      urgency: URGENCY.USE_TODAY,
      reason:
        "Past the date but within the configured grace period. Check it carefully before use",
    };
  }
  if (daysLeft === 0) {
    return { urgency: URGENCY.USE_TODAY, reason: "Reaches its date today" };
  }
  if (daysLeft <= USE_SOON_DAYS) {
    return { urgency: URGENCY.USE_SOON, reason: "Approaching the supplied date" };
  }
  return {
    urgency: URGENCY.SAFE,
    reason: "No immediate urgency based on the supplied date",
  };
}

/** Finds the rule for a category, ignoring capital letters and extra spaces. */
function findRule(category, rules) {
  if (typeof category !== "string" || !Array.isArray(rules)) return null;
  const wanted = category.trim().toLowerCase();
  return (
    rules.find(
      (rule) =>
        typeof rule.category === "string" &&
        rule.category.trim().toLowerCase() === wanted
    ) || null
  );
}

/**
 * Storage check, separate from the printed date.
 * Only the fridge limit is checked. If the information needed is missing,
 * the status is UNCERTAIN so the user is asked to verify.
 * fridgeDaysLeft is only filled in when the fridge limit was really checked.
 */
function checkStorageSafety(item, rule, referenceDate) {
  const maxFridgeDays = rule ? rule.max_fridge_days : null;

  if (!Number.isInteger(maxFridgeDays)) {
    return {
      status: SAFETY_STATUS.NO_LIMIT,
      reason: "No storage limit is configured for this category",
      fridgeDaysLeft: null,
    };
  }

  if (item.storage === "Freezer") {
    return {
      status: SAFETY_STATUS.NO_LIMIT,
      reason: "Frozen, so the fridge limit does not apply",
      fridgeDaysLeft: null,
    };
  }

  if (item.storage === "Pantry") {
    return {
      status: SAFETY_STATUS.UNCERTAIN,
      reason:
        "This category normally needs refrigeration. Verify how it was stored before use",
      fridgeDaysLeft: null,
    };
  }

  if (item.storage !== "Fridge") {
    return {
      status: SAFETY_STATUS.UNCERTAIN,
      reason: "Storage is missing or unknown. Verify how it was stored before use",
      fridgeDaysLeft: null,
    };
  }

  if (!item.stored_on) {
    return {
      status: SAFETY_STATUS.UNCERTAIN,
      reason:
        "The date it went into the fridge is not recorded. Verify before use",
      fridgeDaysLeft: null,
    };
  }

  const daysInFridge = getDaysSince(item.stored_on, referenceDate);

  if (daysInFridge < 0) {
    return {
      status: SAFETY_STATUS.UNCERTAIN,
      reason: "The fridge date is in the future. Check the date",
      fridgeDaysLeft: null,
    };
  }

  const fridgeDaysLeft = maxFridgeDays - daysInFridge;

  if (fridgeDaysLeft < 0) {
    return {
      status: SAFETY_STATUS.OVER_LIMIT,
      reason: `In the fridge for ${daysInFridge} days. The configured limit is ${maxFridgeDays} days`,
      fridgeDaysLeft,
    };
  }

  return {
    status: SAFETY_STATUS.WITHIN_LIMIT,
    reason: `In the fridge for ${daysInFridge} of ${maxFridgeDays} configured days`,
    fridgeDaysLeft,
  };
}

/**
 * Donation policy used by the app (a conservative app rule, not a law).
 * Local law and the receiving food bank's requirements always come first.
 */
function isEligibleForDonation(item, rule, remainingDays, safetyStatus) {
  if (!rule || !Number.isInteger(rule.donate_min_days)) return false;
  if (item.package_status !== "Sealed") return false;
  if (
    safetyStatus === SAFETY_STATUS.OVER_LIMIT ||
    safetyStatus === SAFETY_STATUS.UNCERTAIN
  ) {
    return false;
  }
  return remainingDays >= 0 && remainingDays >= rule.donate_min_days;
}

/** Picks the suggested action. Returns null when no action is needed. */
function chooseAction({
  urgency,
  safetyStatus,
  eligibleForDonation,
  remainingDays,
  rule,
}) {
  if (urgency === URGENCY.DISCARD) return ACTION.DISCARD;

  // Never suggest eating or donating when the storage history is unclear
  if (safetyStatus === SAFETY_STATUS.UNCERTAIN) return null;

  if (
    eligibleForDonation &&
    remainingDays <= rule.donate_min_days + USE_SOON_DAYS
  ) {
    return ACTION.DONATE_SOON;
  }

  if (urgency === URGENCY.USE_TODAY || urgency === URGENCY.USE_SOON) {
    return ACTION.EAT_FIRST;
  }

  return null;
}

/**
 * Ranks one food item.
 * item: a row like { category, expiry_date, storage, package_status, stored_on }
 *       (same names as the database)
 * rules: array of category_rules rows
 * referenceDate: "today" as YYYY-MM-DD or a Date (passed in, so tests are stable)
 */
function rankItem(item, rules, referenceDate) {
  if (!item || typeof item !== "object") {
    throw new Error("item is required.");
  }

  const warnings = []; // things the user should act on
  const notes = []; // extra guidance

  const rule = findRule(item.category, rules);
  if (!rule) {
    warnings.push(
      `No rule found for category "${item.category}". Using the strictest default (no grace period).`
    );
  }
  const graceDays = rule ? rule.grace_days ?? 0 : 0;

  // 1. Quality: the printed date
  const daysLeft = getDaysLeft(item.expiry_date, referenceDate);
  const dateResult = getUrgency(daysLeft, graceDays);
  let urgency = dateResult.urgency;
  let reason = dateResult.reason;

  // 2. Safety: the storage check
  const safety = checkStorageSafety(item, rule, referenceDate);

  if (safety.status === SAFETY_STATUS.OVER_LIMIT) {
    urgency = URGENCY.DISCARD;
    reason = safety.reason;
  } else if (safety.fridgeDaysLeft !== null) {
    const fridgeUrgency = getUrgency(safety.fridgeDaysLeft, 0).urgency;
    if (URGENCY_RANK[fridgeUrgency] > URGENCY_RANK[urgency]) {
      urgency = fridgeUrgency;
      reason = "Approaching the configured fridge storage limit";
    }
  }

  if (safety.status === SAFETY_STATUS.UNCERTAIN) {
    warnings.push(safety.reason);
  }
  if (item.storage === "Freezer") {
    notes.push("Freezing does not make food that was already unsafe safe.");
  }
  if (item.package_status === "Opened") {
    notes.push(
      "Opened: follow the product label for how long it keeps after opening."
    );
  }

  // 3. Donation and action
  const remainingDays =
    safety.fridgeDaysLeft === null
      ? daysLeft
      : Math.min(daysLeft, safety.fridgeDaysLeft);

  const eligibleForDonation = isEligibleForDonation(
    item,
    rule,
    remainingDays,
    safety.status
  );

  const action = chooseAction({
    urgency,
    safetyStatus: safety.status,
    eligibleForDonation,
    remainingDays,
    rule,
  });

  return {
    daysLeft,
    urgency,
    action,
    reason,
    eligibleForDonation,
    safetyStatus: safety.status,
    safetyReason: safety.reason,
    warnings,
    notes,
  };
}

module.exports = {
  USE_SOON_DAYS,
  URGENCY,
  ACTION,
  SAFETY_STATUS,
  toDateOnly,
  getDaysLeft,
  getDaysSince,
  getUrgency,
  checkStorageSafety,
  rankItem,
};