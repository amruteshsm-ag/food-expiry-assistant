const { parseExpiryDates } = require("../utils/dateParser");

function bestOf(text) {
  return parseExpiryDates(text).best;
}

describe("parseExpiryDates: formats", () => {
  test("reads EXP with a full numeric date", () => {
    expect(bestOf("EXP 15/12/2026")).toMatchObject({ date: "2026-12-15", confidence: "high" });
  });

  test("reads a date with the month in words", () => {
    expect(bestOf("BEST BEFORE 15 DEC 2026")).toMatchObject({ date: "2026-12-15", confidence: "high" });
  });

  test("reads a two-digit year", () => {
    expect(bestOf("USE BY 15-12-26")).toMatchObject({ date: "2026-12-15", confidence: "high" });
  });

  test("reads BB with a day, month name and two-digit year stuck together", () => {
    expect(bestOf("BB 15DEC26")).toMatchObject({ date: "2026-12-15", confidence: "high" });
  });

  test("reads dots as separators", () => {
    expect(bestOf("EXP 15.12.2026")).toMatchObject({ date: "2026-12-15" });
  });

  test("uses the last day of the month when only a month and year are printed", () => {
    expect(bestOf("EXP 12/2026")).toMatchObject({ date: "2026-12-31", monthOnly: true });
    expect(bestOf("EXP. DEC 2026")).toMatchObject({ date: "2026-12-31", monthOnly: true });
    expect(bestOf("EXP SEPT 2026")).toMatchObject({ date: "2026-09-30" });
    expect(bestOf("EXP FEB 2028")).toMatchObject({ date: "2028-02-29" });
  });

  test("reads a short month and year (12/26) only after an expiry word", () => {
    expect(bestOf("EXP 12/26")).toMatchObject({ date: "2026-12-31" });
    expect(bestOf("12/26")).toBeNull();
  });

  test("reads the day first, as in India", () => {
    expect(bestOf("EXP 05/12/2026")).toMatchObject({ date: "2026-12-05" });
  });
});

describe("parseExpiryDates: labels", () => {
  test("ignores a manufacture date", () => {
    const result = parseExpiryDates("MFG 10/06/2026 EXP 09/12/2026");
    expect(result.best).toMatchObject({ date: "2026-12-09", confidence: "high" });
    expect(result.ignored).toEqual(["2026-06-10"]);
    expect(result.candidates).toHaveLength(1);
  });

  test("works when the expiry date comes first", () => {
    const result = parseExpiryDates("EXP 15.12.2026 MFG 15.06.2026");
    expect(result.best).toMatchObject({ date: "2026-12-15" });
    expect(result.ignored).toEqual(["2026-06-15"]);
  });

  test("accepts EXP DATE and PKD wording", () => {
    const result = parseExpiryDates("PKD 01/11/2026 EXP DATE 01/05/2027");
    expect(result.best).toMatchObject({ date: "2027-05-01", confidence: "high" });
  });

  test("suggests the earlier date when two expiry dates are found", () => {
    const result = parseExpiryDates("USE BY 10/12/2026 BEST BEFORE 10/2027");
    expect(result.best).toMatchObject({ date: "2026-12-10", confidence: "high" });
    expect(result.candidates.map((item) => item.date)).toEqual(["2026-12-10", "2027-10-31"]);
  });

  test("gives medium confidence to one date without a label", () => {
    expect(bestOf("15/12/2026")).toMatchObject({ date: "2026-12-15", confidence: "medium" });
  });

  test("gives low confidence and the later date when several dates have no label", () => {
    expect(bestOf("10/06/2026 09/12/2026")).toMatchObject({ date: "2026-12-09", confidence: "low" });
  });

  test("does not treat a price as a date", () => {
    const result = parseExpiryDates("EXP 15/12/2026\nMRP 12.50");
    expect(result.candidates.map((item) => item.date)).toEqual(["2026-12-15"]);
  });
});

describe("parseExpiryDates: messy text", () => {
  test("fixes letters that OCR reads instead of zeros", () => {
    expect(bestOf("EXP 2O/12/2O26")).toMatchObject({ date: "2026-12-20" });
  });

  test("finds the date inside several lines of other text", () => {
    const text = "AMUL TAAZA\nBATCH B-114\nBest Before: 15 Dec 2026\nMRP Rs 60";
    expect(bestOf(text)).toMatchObject({ date: "2026-12-15", confidence: "high" });
  });

  test("returns nothing for a date that does not exist", () => {
    expect(bestOf("EXP 31/02/2026")).toBeNull();
  });

  test("returns nothing when the pack gives no printed date", () => {
    expect(bestOf("BEST BEFORE 6 MONTHS FROM THE DATE OF PACKING")).toBeNull();
  });

  test("returns nothing for empty or non-text input", () => {
    for (const input of ["", "   ", null, undefined, 42, {}]) {
      expect(parseExpiryDates(input)).toEqual({ best: null, candidates: [], ignored: [] });
    }
  });
});