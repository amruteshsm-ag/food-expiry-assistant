const { buildDashboard } = require("../utils/dashboard");

function makeEvent(event_type, quantity, unit, event_date) {
  return { event_type, quantity, unit, event_date };
}

// Builds a dashboard with no items, so only the events matter.
function buildEvents({
  events,
  days,
  today = "2026-11-28",
  timeZone = "UTC",
}) {
  return buildDashboard({
    items: [],
    rules: [],
    events,
    today,
    days,
    timeZone,
  }).events;
}

describe("daily series", () => {
  test("has one entry per day of the period, oldest first, ending today", () => {
    const events = [makeEvent("EATEN", 1, "kg", "2026-11-28T10:00:00Z")];
    const { daily } = buildEvents({ events, days: 3 });
    expect(daily).toHaveLength(1);
    expect(daily[0].unit).toBe("kg");
    expect(daily[0].days.map((day) => day.date)).toEqual([
      "2026-11-26",
      "2026-11-27",
      "2026-11-28",
    ]);
  });

  test("puts each event on the right day and fills quiet days with zeros", () => {
    const events = [
      makeEvent("EATEN", 1, "kg", "2026-11-28T10:00:00Z"),
      makeEvent("DONATED", 2, "kg", "2026-11-26T08:00:00Z"),
      makeEvent("WASTED", 0.5, "kg", "2026-11-26T09:00:00Z"),
    ];
    const { daily } = buildEvents({ events, days: 3 });
    expect(daily[0].days).toEqual([
      { date: "2026-11-26", eaten: 0, donated: 2, saved: 2, wasted: 0.5 },
      { date: "2026-11-27", eaten: 0, donated: 0, saved: 0, wasted: 0 },
      { date: "2026-11-28", eaten: 1, donated: 0, saved: 1, wasted: 0 },
    ]);
  });

  test("adds up several events on the same day without rounding noise", () => {
    const events = [
      makeEvent("EATEN", 0.1, "litre", "2026-11-28T10:00:00Z"),
      makeEvent("EATEN", 0.2, "litre", "2026-11-28T11:00:00Z"),
    ];
    const { daily } = buildEvents({ events, days: 1 });
    expect(daily[0].days[0]).toEqual({
      date: "2026-11-28",
      eaten: 0.3,
      donated: 0,
      saved: 0.3,
      wasted: 0,
    });
  });

  test("keeps different units in separate series", () => {
    const events = [
      makeEvent("EATEN", 1, "litre", "2026-11-28T10:00:00Z"),
      makeEvent("WASTED", 2, "kg", "2026-11-27T10:00:00Z"),
    ];
    const { daily } = buildEvents({ events, days: 2 });
    expect(daily.map((series) => series.unit)).toEqual(["kg", "litre"]);
    expect(daily[0].days).toEqual([
      { date: "2026-11-27", eaten: 0, donated: 0, saved: 0, wasted: 2 },
      { date: "2026-11-28", eaten: 0, donated: 0, saved: 0, wasted: 0 },
    ]);
    expect(daily[1].days).toEqual([
      { date: "2026-11-27", eaten: 0, donated: 0, saved: 0, wasted: 0 },
      { date: "2026-11-28", eaten: 1, donated: 0, saved: 1, wasted: 0 },
    ]);
  });

  test("leaves out events outside the period", () => {
    const events = [makeEvent("EATEN", 1, "kg", "2026-11-25T10:00:00Z")];
    const result = buildEvents({ events, days: 3 });
    expect(result.daily).toEqual([]);
    expect(result.counts).toEqual({ EATEN: 0, DONATED: 0, WASTED: 0 });
  });

  test("returns an empty list when there are no events", () => {
    expect(buildEvents({ events: [], days: 7 }).daily).toEqual([]);
  });

  test("uses the time zone to place an event on a day", () => {
    // 20:00 UTC on 27 Nov is 1:30 AM on 28 Nov in India
    const events = [makeEvent("EATEN", 1, "kg", "2026-11-27T20:00:00Z")];
    const { daily } = buildEvents({
      events,
      days: 2,
      timeZone: "Asia/Kolkata",
    });
    expect(daily[0].days.map((day) => day.date)).toEqual([
      "2026-11-27",
      "2026-11-28",
    ]);
    expect(daily[0].days[0].eaten).toBe(0);
    expect(daily[0].days[1].eaten).toBe(1);
  });

  test("daily numbers add up to the period totals", () => {
    const events = [
      makeEvent("EATEN", 1, "kg", "2026-11-28T10:00:00Z"),
      makeEvent("EATEN", 2, "kg", "2026-11-27T10:00:00Z"),
      makeEvent("DONATED", 1.5, "kg", "2026-11-27T12:00:00Z"),
      makeEvent("WASTED", 0.5, "kg", "2026-11-26T10:00:00Z"),
    ];
    const { daily, totals } = buildEvents({ events, days: 5 });
    const sum = (field) =>
      daily[0].days.reduce((total, day) => total + day[field], 0);
    expect(sum("eaten")).toBe(totals[0].eaten);
    expect(sum("donated")).toBe(totals[0].donated);
    expect(sum("wasted")).toBe(totals[0].wasted);
    expect(sum("saved")).toBe(totals[0].saved);
  });

  test("lists the dates correctly across a month end", () => {
    const events = [makeEvent("EATEN", 1, "kg", "2026-12-02T09:00:00Z")];
    const { daily } = buildEvents({ events, days: 4, today: "2026-12-02" });
    expect(daily[0].days.map((day) => day.date)).toEqual([
      "2026-11-29",
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
    ]);
  });
});