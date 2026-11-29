const {
  getDaysSince,
  checkStorageSafety,
  rankItem,
  URGENCY,
  ACTION,
  SAFETY_STATUS,
} = require("../utils/ranking");

const today = "2026-11-28";

const rules = [
  { category: "Cooked food", grace_days: 0, donate_min_days: 1, max_fridge_days: 3 },
  { category: "Dairy", grace_days: 0, donate_min_days: 2, max_fridge_days: null },
  { category: "Vegetables", grace_days: 1, donate_min_days: 2, max_fridge_days: null },
  { category: "Packaged & dry goods", grace_days: 3, donate_min_days: 30, max_fridge_days: null },
];

const cookedRule = rules[0];
const dairyRule = rules[1];

// A sealed dairy item in the fridge with 2 days left. Tests change what they need.
function makeItem(overrides) {
  return {
    category: "Dairy",
    expiry_date: "2026-11-30",
    storage: "Fridge",
    package_status: "Sealed",
    stored_on: null,
    ...overrides,
  };
}

describe("getDaysSince", () => {
  test("counts the days since a past date", () => {
    expect(getDaysSince("2026-11-26", today)).toBe(2);
  });

  test("returns 0 for today", () => {
    expect(getDaysSince(today, today)).toBe(0);
  });

  test("returns a negative number for a future date", () => {
    expect(getDaysSince("2026-11-30", today)).toBe(-2);
  });
});

describe("checkStorageSafety", () => {
  test("returns NO_LIMIT when the category has no fridge limit", () => {
    const result = checkStorageSafety({ storage: "Fridge" }, dairyRule, today);
    expect(result.status).toBe(SAFETY_STATUS.NO_LIMIT);
  });

  test("returns NO_LIMIT when there is no rule", () => {
    const result = checkStorageSafety({ storage: "Fridge" }, null, today);
    expect(result.status).toBe(SAFETY_STATUS.NO_LIMIT);
  });

  test("returns WITHIN_LIMIT and the days left in the fridge", () => {
    const item = { storage: "Fridge", stored_on: "2026-11-26" };
    const result = checkStorageSafety(item, cookedRule, today);
    expect(result.status).toBe(SAFETY_STATUS.WITHIN_LIMIT);
    expect(result.fridgeDaysLeft).toBe(1);
  });

  test("is still WITHIN_LIMIT on the last allowed day", () => {
    const item = { storage: "Fridge", stored_on: "2026-11-25" };
    const result = checkStorageSafety(item, cookedRule, today);
    expect(result.status).toBe(SAFETY_STATUS.WITHIN_LIMIT);
    expect(result.fridgeDaysLeft).toBe(0);
  });

  test("returns OVER_LIMIT after the allowed days", () => {
    const item = { storage: "Fridge", stored_on: "2026-11-24" };
    const result = checkStorageSafety(item, cookedRule, today);
    expect(result.status).toBe(SAFETY_STATUS.OVER_LIMIT);
    expect(result.fridgeDaysLeft).toBe(-1);
  });

  test("returns UNCERTAIN when the fridge date is missing", () => {
    const item = { storage: "Fridge", stored_on: null };
    expect(checkStorageSafety(item, cookedRule, today).status).toBe(
      SAFETY_STATUS.UNCERTAIN
    );
  });

  test("returns UNCERTAIN when the fridge date is in the future", () => {
    const item = { storage: "Fridge", stored_on: "2026-11-30" };
    expect(checkStorageSafety(item, cookedRule, today).status).toBe(
      SAFETY_STATUS.UNCERTAIN
    );
  });

  test("returns UNCERTAIN for a fridge-only category kept in the pantry", () => {
    const item = { storage: "Pantry", stored_on: null };
    expect(checkStorageSafety(item, cookedRule, today).status).toBe(
      SAFETY_STATUS.UNCERTAIN
    );
  });

  test("returns NO_LIMIT for frozen items", () => {
    const item = { storage: "Freezer", stored_on: null };
    expect(checkStorageSafety(item, cookedRule, today).status).toBe(
      SAFETY_STATUS.NO_LIMIT
    );
  });

  test("returns UNCERTAIN when the storage is missing", () => {
    expect(checkStorageSafety({}, cookedRule, today).status).toBe(
      SAFETY_STATUS.UNCERTAIN
    );
  });
});

describe("rankItem: storage, donation and actions", () => {
  test("discards cooked food kept in the fridge past the limit", () => {
    const item = makeItem({
      category: "Cooked food",
      expiry_date: "2026-12-05",
      stored_on: "2026-11-24",
    });
    const result = rankItem(item, rules, today);
    expect(result.safetyStatus).toBe(SAFETY_STATUS.OVER_LIMIT);
    expect(result.urgency).toBe(URGENCY.DISCARD);
    expect(result.action).toBe(ACTION.DISCARD);
    expect(result.eligibleForDonation).toBe(false);
  });

  test("suggests no action and warns when the fridge date is missing", () => {
    const item = makeItem({ category: "Cooked food", expiry_date: "2026-11-30" });
    const result = rankItem(item, rules, today);
    expect(result.safetyStatus).toBe(SAFETY_STATUS.UNCERTAIN);
    expect(result.urgency).toBe(URGENCY.USE_SOON);
    expect(result.action).toBeNull();
    expect(result.warnings).toHaveLength(1);
    expect(result.eligibleForDonation).toBe(false);
  });

  test("raises urgency when the fridge limit is closer than the printed date", () => {
    const item = makeItem({
      category: "Cooked food",
      expiry_date: "2026-12-10",
      stored_on: "2026-11-26",
      package_status: "Opened",
    });
    const result = rankItem(item, rules, today);
    expect(result.urgency).toBe(URGENCY.USE_SOON);
    expect(result.reason).toContain("fridge");
    expect(result.action).toBe(ACTION.EAT_FIRST);
    expect(result.notes).toHaveLength(1);
  });

  test("suggests donating a sealed item whose donation window is closing", () => {
    const result = rankItem(makeItem(), rules, today);
    expect(result.eligibleForDonation).toBe(true);
    expect(result.action).toBe(ACTION.DONATE_SOON);
  });

  test("never suggests donating an opened item", () => {
    const result = rankItem(makeItem({ package_status: "Opened" }), rules, today);
    expect(result.eligibleForDonation).toBe(false);
    expect(result.action).toBe(ACTION.EAT_FIRST);
  });

  test("suggests eating first when there is too little time to donate", () => {
    const result = rankItem(makeItem({ expiry_date: "2026-11-29" }), rules, today);
    expect(result.eligibleForDonation).toBe(false);
    expect(result.action).toBe(ACTION.EAT_FIRST);
  });

  test("suggests no action when there is plenty of time", () => {
    const result = rankItem(makeItem({ expiry_date: "2027-01-28" }), rules, today);
    expect(result.urgency).toBe(URGENCY.SAFE);
    expect(result.eligibleForDonation).toBe(true);
    expect(result.action).toBeNull();
  });

  test("suggests donating packaged goods a few days before the donation cutoff", () => {
    const item = makeItem({
      category: "Packaged & dry goods",
      expiry_date: "2026-12-29",
      storage: "Pantry",
    });
    const result = rankItem(item, rules, today);
    expect(result.urgency).toBe(URGENCY.SAFE);
    expect(result.eligibleForDonation).toBe(true);
    expect(result.action).toBe(ACTION.DONATE_SOON);
  });

  test("allows donating cooked food that still has fridge time left", () => {
    const item = makeItem({
      category: "Cooked food",
      expiry_date: "2026-12-03",
      stored_on: "2026-11-27",
    });
    const result = rankItem(item, rules, today);
    expect(result.eligibleForDonation).toBe(true);
    expect(result.action).toBe(ACTION.DONATE_SOON);
  });

  test("does not suggest donating cooked food on its last fridge day", () => {
    const item = makeItem({
      category: "Cooked food",
      expiry_date: "2026-12-03",
      stored_on: "2026-11-25",
    });
    const result = rankItem(item, rules, today);
    expect(result.eligibleForDonation).toBe(false);
    expect(result.urgency).toBe(URGENCY.USE_TODAY);
    expect(result.action).toBe(ACTION.EAT_FIRST);
  });

  test("adds a note for frozen items", () => {
    const item = makeItem({
      category: "Cooked food",
      expiry_date: "2026-12-20",
      storage: "Freezer",
    });
    const result = rankItem(item, rules, today);
    expect(result.safetyStatus).toBe(SAFETY_STATUS.NO_LIMIT);
    expect(result.notes).toHaveLength(1);
    expect(result.notes[0]).toContain("Freezing");
  });

  test("suggests discarding an item past its date with no grace period", () => {
    const result = rankItem(makeItem({ expiry_date: "2026-11-27" }), rules, today);
    expect(result.urgency).toBe(URGENCY.DISCARD);
    expect(result.action).toBe(ACTION.DISCARD);
  });

  test("suggests eating first when past the date but inside the grace period", () => {
    const item = makeItem({ category: "Vegetables", expiry_date: "2026-11-27" });
    const result = rankItem(item, rules, today);
    expect(result.urgency).toBe(URGENCY.USE_TODAY);
    expect(result.eligibleForDonation).toBe(false);
    expect(result.action).toBe(ACTION.EAT_FIRST);
  });

  test("still suggests discarding a past-date item when the storage is uncertain", () => {
    const item = makeItem({
      category: "Cooked food",
      storage: "Pantry",
      expiry_date: "2026-11-27",
    });
    const result = rankItem(item, rules, today);
    expect(result.safetyStatus).toBe(SAFETY_STATUS.UNCERTAIN);
    expect(result.action).toBe(ACTION.DISCARD);
  });
});