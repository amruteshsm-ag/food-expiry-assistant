const { buildDashboard, parseDays } = require("../utils/dashboard");

const today = "2026-11-28";

const rules = [
  { category: "Cooked food", grace_days: 0, donate_min_days: 1, max_fridge_days: 3 },
  { category: "Dairy", grace_days: 0, donate_min_days: 2, max_fridge_days: null },
  { category: "Vegetables", grace_days: 1, donate_min_days: 2, max_fridge_days: null },
];

// A sealed dairy item in the fridge. Each item below changes what it needs.
function makeItem(overrides) {
  return {
    id: "item-1",
    name: "Milk",
    category: "Dairy",
    quantity: 1,
    unit: "litre",
    expiry_date: "2026-12-30",
    storage: "Fridge",
    package_status: "Sealed",
    stored_on: null,
    ...overrides,
  };
}

// Seven items with known results for today = 2026-11-28
const items = [
  makeItem({ id: "a", name: "Milk today", expiry_date: "2026-11-28" }), // 0 days left
  makeItem({ id: "b", name: "Yogurt", expiry_date: "2026-12-02" }), // 4 days left
  makeItem({ id: "c", name: "Old cream", expiry_date: "2026-11-26" }), // 2 days past
  makeItem({
    id: "d",
    name: "Cooked curry",
    category: "Cooked food",
    expiry_date: "2026-12-01", // 3 days left, but no fridge date
  }),
  makeItem({ id: "e", name: "Carrots", category: "Vegetables", expiry_date: "2027-01-15" }),
  makeItem({ id: "f", name: "Spinach", category: "Vegetables", expiry_date: "2026-12-05" }), // 7 days left
  makeItem({ id: "g", name: "Cabbage", category: "Vegetables", expiry_date: "2026-12-06" }), // 8 days left
];

function makeEvent(event_type, quantity, unit, event_date) {
  return { event_type, quantity, unit, event_date };
}

// Events for the 30-day period that ends on 2026-11-28
const events = [
  makeEvent("EATEN", 1, "litre", "2026-11-28T10:00:00Z"),
  makeEvent("DONATED", 2, "litre", "2026-11-20T08:00:00Z"),
  makeEvent("WASTED", 0.5, "litre", "2026-11-10T08:00:00Z"),
  makeEvent("WASTED", 3, "pieces", "2026-11-05T12:00:00Z"),
  makeEvent("EATEN", 1, "kg", "2026-11-15T12:00:00Z"),
  makeEvent("EATEN", 1, "litre", "2026-10-30T12:00:00Z"), // 29 days ago: last day of the period
  makeEvent("WASTED", 9, "litre", "2026-10-29T12:00:00Z"), // 30 days ago: just outside
];

function build(overrides) {
  return buildDashboard({
    items: [],
    rules,
    events: [],
    today,
    days: 30,
    timeZone: "UTC",
    ...overrides,
  });
}

describe("parseDays", () => {
  test("uses 30 days when no value is given", () => {
    expect(parseDays(undefined)).toBe(30);
  });

  test("accepts whole numbers from 1 to 365", () => {
    expect(parseDays("1")).toBe(1);
    expect(parseDays("7")).toBe(7);
    expect(parseDays(" 14 ")).toBe(14);
    expect(parseDays("365")).toBe(365);
  });

  test("rejects anything else", () => {
    for (const value of ["0", "366", "abc", "", "-5", "2.5", ["1", "2"], 7, null]) {
      expect(parseDays(value)).toBeNull();
    }
  });
});

describe("buildDashboard: items", () => {
  test("counts the items and groups them by urgency", () => {
    const result = build({ items }).items;
    expect(result.total).toBe(7);
    expect(result.byUrgency).toEqual({
      USE_TODAY: 1,
      USE_SOON: 1,
      SAFE: 4,
      DISCARD: 1,
    });
  });

  test("counts past-date, need-verification and donation-eligible items", () => {
    const result = build({ items }).items;
    expect(result.pastDate).toBe(1); // Old cream
    expect(result.needVerification).toBe(1); // Cooked curry
    expect(result.donationEligible).toBe(4); // Yogurt, Carrots, Spinach, Cabbage
  });

  test("lists the items expiring within the next 7 days, soonest first", () => {
    const result = build({ items }).items;
    expect(result.expiringThisWeekCount).toBe(4);
    expect(result.expiringThisWeek.map((item) => item.name)).toEqual([
      "Milk today",
      "Cooked curry",
      "Yogurt",
      "Spinach",
    ]);
    expect(result.expiringThisWeek[0]).toEqual({
      id: "a",
      name: "Milk today",
      category: "Dairy",
      quantity: 1,
      unit: "litre",
      expiry_date: "2026-11-28",
      daysLeft: 0,
      urgency: "USE_TODAY",
      action: "EAT_FIRST",
    });
  });

  test("returns zeros and an empty list when there are no items", () => {
    expect(build({}).items).toEqual({
      total: 0,
      byUrgency: { USE_TODAY: 0, USE_SOON: 0, SAFE: 0, DISCARD: 0 },
      pastDate: 0,
      needVerification: 0,
      donationEligible: 0,
      expiringThisWeekCount: 0,
      expiringThisWeek: [],
    });
  });
});

describe("buildDashboard: events", () => {
  test("adds up the quantities by unit inside the period", () => {
    const result = build({ events }).events;
    expect(result.totals).toEqual([
      { unit: "kg", eaten: 1, donated: 0, wasted: 0, saved: 1 },
      { unit: "litre", eaten: 2, donated: 2, wasted: 0.5, saved: 4 },
      { unit: "pieces", eaten: 0, donated: 0, wasted: 3, saved: 0 },
    ]);
  });

  test("counts the events by type and leaves out events outside the period", () => {
    const result = build({ events }).events;
    expect(result.counts).toEqual({ EATEN: 3, DONATED: 1, WASTED: 2 });
  });

  test("rounds sums to avoid floating point noise", () => {
    const result = build({
      events: [
        makeEvent("EATEN", 0.1, "litre", "2026-11-28T10:00:00Z"),
        makeEvent("EATEN", 0.2, "litre", "2026-11-28T11:00:00Z"),
      ],
    }).events;
    expect(result.totals).toEqual([
      { unit: "litre", eaten: 0.3, donated: 0, wasted: 0, saved: 0.3 },
    ]);
  });

  test("uses the time zone to decide which day an event belongs to", () => {
    // 20:00 UTC on 27 Nov is 1:30 AM on 28 Nov in India
    const event = makeEvent("EATEN", 1, "kg", "2026-11-27T20:00:00Z");
    const india = build({ events: [event], days: 1, timeZone: "Asia/Kolkata" });
    const utc = build({ events: [event], days: 1, timeZone: "UTC" });
    expect(india.events.counts.EATEN).toBe(1);
    expect(utc.events.counts.EATEN).toBe(0);
  });
  test("returns empty totals when there are no events", () => {
    expect(build({}).events).toEqual({
      periodDays: 30,
      counts: { EATEN: 0, DONATED: 0, WASTED: 0 },
      totals: [],
      daily: [],
    });
  });

  test("reports the length of the period", () => {
    expect(build({ days: 7 }).events.periodDays).toBe(7);
  });
});