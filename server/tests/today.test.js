const { getToday } = require("../utils/today");

describe("getToday", () => {
  test("returns the UTC date when the zone is UTC", () => {
    const now = new Date("2026-11-28T20:00:00Z");
    expect(getToday("UTC", now)).toBe("2026-11-28");
  });

  test("moves to the next day in India when it is already past midnight there", () => {
    const now = new Date("2026-11-28T20:00:00Z"); // 1:30 AM on 29 Nov in India
    expect(getToday("Asia/Kolkata", now)).toBe("2026-11-29");
  });

  test("stays on the same day just before midnight in India", () => {
    const now = new Date("2026-11-28T18:29:00Z"); // 11:59 PM on 28 Nov in India
    expect(getToday("Asia/Kolkata", now)).toBe("2026-11-28");
  });

  test("goes back a day for a zone behind UTC", () => {
    const now = new Date("2026-11-28T03:00:00Z"); // evening of 27 Nov in Los Angeles
    expect(getToday("America/Los_Angeles", now)).toBe("2026-11-27");
  });

  test("throws a clear error for an invalid time zone", () => {
    expect(() => getToday("Not/AZone", new Date())).toThrow("Invalid time zone");
  });
});