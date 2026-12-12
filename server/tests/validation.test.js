const { validateItemInput } = require("../utils/validation");

const today = "2026-11-28";

// A valid item. Each test changes only what it needs.
function makeBody(overrides) {
  return {
    name: "Milk",
    category: "Dairy",
    quantity: 2,
    unit: "litre",
    expiry_date: "2026-12-01",
    storage: "Fridge",
    package_status: "Sealed",
    ...overrides,
  };
}

describe("validateItemInput", () => {
  test("accepts a valid item and returns the cleaned data", () => {
    const result = validateItemInput(makeBody(), today);
    expect(result.isValid).toBe(true);
    expect(result.errors).toEqual({});
    expect(result.data).toEqual({
      name: "Milk",
      category: "Dairy",
      quantity: 2,
      unit: "litre",
      expiry_date: "2026-12-01",
      storage: "Fridge",
      package_status: "Sealed",
      barcode: null,
      batch_no: null,
      unit_cost: null,
      selling_price: null,
      stored_on: null,
    });
  });

  test("trims text and fixes the capital letters of fixed options", () => {
    const body = makeBody({
      name: "  Milk  ",
      category: " Dairy ",
      unit: "LITRE",
      storage: "fridge",
      package_status: "SEALED",
    });
    const { data } = validateItemInput(body, today);
    expect(data.name).toBe("Milk");
    expect(data.category).toBe("Dairy");
    expect(data.unit).toBe("litre");
    expect(data.storage).toBe("Fridge");
    expect(data.package_status).toBe("Sealed");
  });

  test("accepts a quantity sent as text", () => {
    const { data } = validateItemInput(makeBody({ quantity: "2.5" }), today);
    expect(data.quantity).toBe(2.5);
  });

  test("rejects a missing or blank name", () => {
    for (const name of [undefined, null, "", "   ", 42]) {
      const result = validateItemInput(makeBody({ name }), today);
      expect(result.isValid).toBe(false);
      expect(result.errors.name).toBeDefined();
    }
  });

  test("rejects a name that is too long", () => {
    const result = validateItemInput(makeBody({ name: "a".repeat(101) }), today);
    expect(result.isValid).toBe(false);
    expect(result.errors.name).toBeDefined();
  });

  test("rejects a missing or blank category", () => {
    for (const category of [undefined, null, "", "   "]) {
      const result = validateItemInput(makeBody({ category }), today);
      expect(result.isValid).toBe(false);
      expect(result.errors.category).toBeDefined();
    }
  });

  test("rejects quantities that are zero, negative, not numbers or too large", () => {
    const badQuantities = [0, -1, "abc", "-2", "", null, undefined, NaN, Infinity, 100001];
    for (const quantity of badQuantities) {
      const result = validateItemInput(makeBody({ quantity }), today);
      expect(result.isValid).toBe(false);
      expect(result.errors.quantity).toBeDefined();
    }
  });

  test("rejects an unknown unit", () => {
    const result = validateItemInput(makeBody({ unit: "bucket" }), today);
    expect(result.isValid).toBe(false);
    expect(result.errors.unit).toBeDefined();
  });

  test("rejects an unknown storage type", () => {
    const result = validateItemInput(makeBody({ storage: "Garage" }), today);
    expect(result.isValid).toBe(false);
    expect(result.errors.storage).toBeDefined();
  });

  test("rejects an unknown package status", () => {
    const result = validateItemInput(makeBody({ package_status: "Half open" }), today);
    expect(result.isValid).toBe(false);
    expect(result.errors.package_status).toBeDefined();
  });

  test("rejects expiry dates that are missing, badly formatted or not real", () => {
    const badDates = ["", null, undefined, "28/11/2026", "2026-02-31", "tomorrow", 20261201];
    for (const expiry_date of badDates) {
      const result = validateItemInput(makeBody({ expiry_date }), today);
      expect(result.isValid).toBe(false);
      expect(result.errors.expiry_date).toBeDefined();
    }
  });

  test("accepts an expiry date in the past", () => {
    const result = validateItemInput(makeBody({ expiry_date: "2026-11-01" }), today);
    expect(result.isValid).toBe(true);
  });

  test("treats a missing or blank stored_on as null", () => {
    for (const stored_on of [undefined, null, "", "  "]) {
      const result = validateItemInput(makeBody({ stored_on }), today);
      expect(result.isValid).toBe(true);
      expect(result.data.stored_on).toBeNull();
    }
  });

  test("accepts a stored_on of today or earlier", () => {
    expect(validateItemInput(makeBody({ stored_on: "2026-11-28" }), today).data.stored_on).toBe("2026-11-28");
    expect(validateItemInput(makeBody({ stored_on: "2026-11-20" }), today).data.stored_on).toBe("2026-11-20");
  });

  test("rejects a stored_on in the future", () => {
    const result = validateItemInput(makeBody({ stored_on: "2026-11-29" }), today);
    expect(result.isValid).toBe(false);
    expect(result.errors.stored_on).toBeDefined();
  });

  test("accepts a stored_on exactly 30 days ago", () => {
    const result = validateItemInput(makeBody({ stored_on: "2026-10-29" }), today);
    expect(result.isValid).toBe(true);
  });

  test("rejects a stored_on 31 days ago", () => {
    const result = validateItemInput(makeBody({ stored_on: "2026-10-28" }), today);
    expect(result.isValid).toBe(false);
    expect(result.errors.stored_on).toBeDefined();
  });

  test("rejects a stored_on a year ago", () => {
    const result = validateItemInput(makeBody({ stored_on: "2025-11-28" }), today);
    expect(result.isValid).toBe(false);
    expect(result.errors.stored_on).toBeDefined();
  });

  test("rejects a stored_on that is not a real date", () => {
    for (const stored_on of ["2026-02-31", "yesterday", 5]) {
      const result = validateItemInput(makeBody({ stored_on }), today);
      expect(result.isValid).toBe(false);
      expect(result.errors.stored_on).toBeDefined();
    }
  });

  test("accepts barcode, batch number and prices and cleans them up", () => {
    const body = makeBody({
      barcode: " 8901234567890 ",
      batch_no: "B-102",
      unit_cost: "42.5",
      selling_price: 55,
    });
    const { isValid, data } = validateItemInput(body, today);
    expect(isValid).toBe(true);
    expect(data.barcode).toBe("8901234567890");
    expect(data.batch_no).toBe("B-102");
    expect(data.unit_cost).toBe(42.5);
    expect(data.selling_price).toBe(55);
  });

  test("treats blank barcode, batch number and prices as null, and allows a price of 0", () => {
    for (const blank of [undefined, null, "", "  "]) {
      const body = makeBody({ barcode: blank, batch_no: blank, unit_cost: blank, selling_price: blank });
      const { isValid, data } = validateItemInput(body, today);
      expect(isValid).toBe(true);
      expect(data.barcode).toBeNull();
      expect(data.batch_no).toBeNull();
      expect(data.unit_cost).toBeNull();
      expect(data.selling_price).toBeNull();
    }
    expect(validateItemInput(makeBody({ unit_cost: 0 }), today).data.unit_cost).toBe(0);
  });

  test("rejects prices that are negative, not numbers or too large", () => {
    for (const price of [-1, "abc", "-2", 1000001, NaN, Infinity, {}]) {
      for (const field of ["unit_cost", "selling_price"]) {
        const result = validateItemInput(makeBody({ [field]: price }), today);
        expect(result.isValid).toBe(false);
        expect(result.errors[field]).toBeDefined();
      }
    }
  });

  test("rejects a barcode or batch number that is too long or not text", () => {
    for (const field of ["barcode", "batch_no"]) {
      for (const value of ["a".repeat(51), { x: 1 }, ["a"]]) {
        const result = validateItemInput(makeBody({ [field]: value }), today);
        expect(result.isValid).toBe(false);
        expect(result.errors[field]).toBeDefined();
      }
    }
  });

  test("ignores fields that are not part of a stock item", () => {
    const body = makeBody({ id: "x", user_id: "y", created_at: "z", is_admin: true });
    const { data } = validateItemInput(body, today);
    expect(data).not.toHaveProperty("id");
    expect(data).not.toHaveProperty("user_id");
    expect(data).not.toHaveProperty("created_at");
    expect(data).not.toHaveProperty("is_admin");
    expect(Object.keys(data)).toHaveLength(12);
  });

  test("reports every error at once and returns no data", () => {
    const result = validateItemInput({}, today);
    expect(result.isValid).toBe(false);
    expect(result.data).toBeNull();
    expect(Object.keys(result.errors).sort()).toEqual([
      "category",
      "expiry_date",
      "name",
      "package_status",
      "quantity",
      "storage",
      "unit",
    ]);
  });

  test("rejects a body that is not an object", () => {
    for (const body of [null, undefined, "text", 5, []]) {
      const result = validateItemInput(body, today);
      expect(result.isValid).toBe(false);
      expect(result.errors.body).toBeDefined();
    }
  });
});