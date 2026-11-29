const { validateRulesInput } = require("../utils/ruleValidation");

// A valid rule. Each test changes only what it needs.
function makeRule(overrides) {
  return {
    category: "Dairy",
    grace_days: 0,
    donate_min_days: 2,
    max_fridge_days: null,
    ...overrides,
  };
}

describe("validateRulesInput", () => {
  test("accepts valid rules and returns the cleaned data", () => {
    const body = {
      rules: [
        makeRule(),
        makeRule({ category: "Cooked food", donate_min_days: 1, max_fridge_days: 3 }),
      ],
    };
    const result = validateRulesInput(body);
    expect(result.isValid).toBe(true);
    expect(result.errors).toEqual({});
    expect(result.data).toEqual([
      { category: "Dairy", grace_days: 0, donate_min_days: 2, max_fridge_days: null },
      { category: "Cooked food", grace_days: 0, donate_min_days: 1, max_fridge_days: 3 },
    ]);
  });

  test("trims the category and accepts numbers sent as text", () => {
    const rule = makeRule({
      category: "  Dairy  ",
      grace_days: "1",
      donate_min_days: "5",
      max_fridge_days: "4",
    });
    const { data } = validateRulesInput({ rules: [rule] });
    expect(data[0]).toEqual({
      category: "Dairy",
      grace_days: 1,
      donate_min_days: 5,
      max_fridge_days: 4,
    });
  });

  test("treats a missing or blank max_fridge_days as no limit", () => {
    for (const max_fridge_days of [undefined, null, "", "  "]) {
      const result = validateRulesInput({ rules: [makeRule({ max_fridge_days })] });
      expect(result.isValid).toBe(true);
      expect(result.data[0].max_fridge_days).toBeNull();
    }
  });

  test("accepts values exactly at the limits", () => {
    const rule = makeRule({ grace_days: 7, donate_min_days: 365, max_fridge_days: 14 });
    expect(validateRulesInput({ rules: [rule] }).isValid).toBe(true);
    const lowest = makeRule({ grace_days: 0, donate_min_days: 0, max_fridge_days: 1 });
    expect(validateRulesInput({ rules: [lowest] }).isValid).toBe(true);
  });

  test("rejects a missing or blank category", () => {
    for (const category of [undefined, null, "", "   ", 5]) {
      const result = validateRulesInput({ rules: [makeRule({ category })] });
      expect(result.isValid).toBe(false);
      expect(result.errors["rules[0].category"]).toBeDefined();
    }
  });

  test("rejects a category that is too long", () => {
    const result = validateRulesInput({ rules: [makeRule({ category: "a".repeat(51) })] });
    expect(result.isValid).toBe(false);
    expect(result.errors["rules[0].category"]).toBeDefined();
  });

  test("rejects the same category twice, ignoring capital letters", () => {
    const body = {
      rules: [makeRule({ category: "Dairy" }), makeRule({ category: " dairy " })],
    };
    const result = validateRulesInput(body);
    expect(result.isValid).toBe(false);
    expect(result.errors["rules[1].category"]).toBeDefined();
    expect(result.errors["rules[0].category"]).toBeUndefined();
  });

  test("rejects a grace_days that is out of range or not a whole number", () => {
    for (const grace_days of [-1, 8, 1.5, "abc", "-1", "", null, undefined, NaN]) {
      const result = validateRulesInput({ rules: [makeRule({ grace_days })] });
      expect(result.isValid).toBe(false);
      expect(result.errors["rules[0].grace_days"]).toBeDefined();
    }
  });

  test("rejects a donate_min_days that is out of range or not a whole number", () => {
    for (const donate_min_days of [-1, 366, 2.5, "x", null, undefined]) {
      const result = validateRulesInput({ rules: [makeRule({ donate_min_days })] });
      expect(result.isValid).toBe(false);
      expect(result.errors["rules[0].donate_min_days"]).toBeDefined();
    }
  });

  test("rejects a max_fridge_days that is out of range or not a whole number", () => {
    for (const max_fridge_days of [0, 15, 1.5, "abc", "-1"]) {
      const result = validateRulesInput({ rules: [makeRule({ max_fridge_days })] });
      expect(result.isValid).toBe(false);
      expect(result.errors["rules[0].max_fridge_days"]).toBeDefined();
    }
  });

  test("rejects a missing, empty or non-list rules value", () => {
    for (const body of [{}, { rules: [] }, { rules: "x" }, { rules: {} }, { rules: null }]) {
      const result = validateRulesInput(body);
      expect(result.isValid).toBe(false);
      expect(result.errors.rules).toBeDefined();
    }
  });

  test("rejects more than 50 rules", () => {
    const rules = Array.from({ length: 51 }, (_, i) =>
      makeRule({ category: `Category ${i}` })
    );
    const result = validateRulesInput({ rules });
    expect(result.isValid).toBe(false);
    expect(result.errors.rules).toBeDefined();
  });

  test("rejects a rule that is not an object", () => {
    for (const rule of [null, "text", 5, []]) {
      const result = validateRulesInput({ rules: [rule] });
      expect(result.isValid).toBe(false);
      expect(result.errors["rules[0]"]).toBeDefined();
    }
  });

  test("ignores fields that are not part of a rule", () => {
    const rule = makeRule({ id: "x", updated_at: "2020-01-01", is_admin: true });
    const { data } = validateRulesInput({ rules: [rule] });
    expect(Object.keys(data[0]).sort()).toEqual([
      "category",
      "donate_min_days",
      "grace_days",
      "max_fridge_days",
    ]);
  });

  test("reports the errors of every bad rule and returns no data", () => {
    const body = {
      rules: [
        makeRule(),
        makeRule({ category: "Fruits", grace_days: -1 }),
        makeRule({ category: "", donate_min_days: "x" }),
      ],
    };
    const result = validateRulesInput(body);
    expect(result.isValid).toBe(false);
    expect(result.data).toBeNull();
    expect(Object.keys(result.errors).sort()).toEqual([
      "rules[1].grace_days",
      "rules[2].category",
      "rules[2].donate_min_days",
    ]);
  });

  test("rejects a body that is not an object", () => {
    for (const body of [null, undefined, "text", 5, []]) {
      const result = validateRulesInput(body);
      expect(result.isValid).toBe(false);
      expect(result.errors.body).toBeDefined();
    }
  });
});