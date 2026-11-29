const {
  getDaysLeft,
  getUrgency,
  rankItem,
  URGENCY,
} = require("../utils/ranking");

describe("getDaysLeft", () => {
  test("returns 0 when the expiry date is today", () => {
    expect(getDaysLeft("2026-11-28", "2026-11-28")).toBe(0);
  });

  test("returns 1 when the expiry date is tomorrow", () => {
    expect(getDaysLeft("2026-11-29", "2026-11-28")).toBe(1);
  });

  test("returns a negative number when the date has passed", () => {
    expect(getDaysLeft("2026-11-25", "2026-11-28")).toBe(-3);
  });

  test("counts correctly across a month end", () => {
    expect(getDaysLeft("2026-12-02", "2026-11-28")).toBe(4);
  });

  test("counts correctly across a leap day", () => {
    expect(getDaysLeft("2028-03-01", "2028-02-28")).toBe(2);
  });

  test("ignores the time of day when a Date is passed", () => {
    const lateEvening = new Date(2026, 10, 28, 23, 59); // 28 Nov 2026, 11:59 PM
    expect(getDaysLeft("2026-11-29", lateEvening)).toBe(1);
  });

  test("throws an error for invalid dates", () => {
    expect(() => getDaysLeft("2026-02-31", "2026-11-28")).toThrow();
    expect(() => getDaysLeft("not a date", "2026-11-28")).toThrow();
  });
});

describe("getUrgency", () => {
  test("returns USE_TODAY when the date is today", () => {
    expect(getUrgency(0, 0).urgency).toBe(URGENCY.USE_TODAY);
  });

  test("returns USE_SOON for 1 to 3 days left", () => {
    expect(getUrgency(1, 0).urgency).toBe(URGENCY.USE_SOON);
    expect(getUrgency(2, 0).urgency).toBe(URGENCY.USE_SOON);
    expect(getUrgency(3, 0).urgency).toBe(URGENCY.USE_SOON);
  });

  test("returns SAFE for more than 3 days left", () => {
    expect(getUrgency(4, 0).urgency).toBe(URGENCY.SAFE);
    expect(getUrgency(30, 0).urgency).toBe(URGENCY.SAFE);
  });

  test("returns DISCARD for a past date when there is no grace period", () => {
    expect(getUrgency(-1, 0).urgency).toBe(URGENCY.DISCARD);
  });

  test("returns USE_TODAY for a past date inside the grace period", () => {
    expect(getUrgency(-1, 1).urgency).toBe(URGENCY.USE_TODAY);
    expect(getUrgency(-3, 3).urgency).toBe(URGENCY.USE_TODAY);
  });

  test("returns DISCARD when the date is past the grace period", () => {
    expect(getUrgency(-2, 1).urgency).toBe(URGENCY.DISCARD);
    expect(getUrgency(-4, 3).urgency).toBe(URGENCY.DISCARD);
  });

  test("throws an error for invalid input", () => {
    expect(() => getUrgency(1.5, 0)).toThrow();
    expect(() => getUrgency("2", 0)).toThrow();
    expect(() => getUrgency(1, -1)).toThrow();
  });
});

describe("rankItem", () => {
  const today = "2026-11-28";
  const rules = [
    { category: "Dairy", grace_days: 0, donate_min_days: 2, max_fridge_days: null },
    { category: "Vegetables", grace_days: 1, donate_min_days: 2, max_fridge_days: null },
  ];

  test("returns days left, urgency and reason for a valid item", () => {
    const item = { category: "Dairy", expiry_date: "2026-11-30" };
    const result = rankItem(item, rules, today);
    expect(result.daysLeft).toBe(2);
    expect(result.urgency).toBe(URGENCY.USE_SOON);
    expect(result.warnings).toEqual([]);
  });

  test("marks an item past its date as DISCARD when the category has no grace period", () => {
    const item = { category: "Dairy", expiry_date: "2026-11-27" };
    const result = rankItem(item, rules, today);
    expect(result.daysLeft).toBe(-1);
    expect(result.urgency).toBe(URGENCY.DISCARD);
  });

  test("uses the grace period of the category", () => {
    const oneDayPast = { category: "Vegetables", expiry_date: "2026-11-27" };
    const twoDaysPast = { category: "Vegetables", expiry_date: "2026-11-26" };
    expect(rankItem(oneDayPast, rules, today).urgency).toBe(URGENCY.USE_TODAY);
    expect(rankItem(twoDaysPast, rules, today).urgency).toBe(URGENCY.DISCARD);
  });

  test("matches category names ignoring capital letters", () => {
    const item = { category: "VEGETABLES", expiry_date: "2026-11-27" };
    const result = rankItem(item, rules, today);
    expect(result.urgency).toBe(URGENCY.USE_TODAY);
    expect(result.warnings).toEqual([]);
  });

  test("uses the strictest default and adds a warning when no rule exists", () => {
    const item = { category: "Snacks", expiry_date: "2026-12-30" };
    const result = rankItem(item, rules, today);
    expect(result.urgency).toBe(URGENCY.SAFE);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toContain("Snacks");
  });

  test("throws an error when the item is missing", () => {
    expect(() => rankItem(null, rules, today)).toThrow();
  });
});