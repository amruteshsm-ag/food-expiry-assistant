const { validateEventInput } = require("../utils/eventValidation");

describe("validateEventInput", () => {
  test("accepts a valid event", () => {
    const result = validateEventInput({ event_type: "EATEN", quantity: 1 });
    expect(result.isValid).toBe(true);
    expect(result.errors).toEqual({});
    expect(result.data).toEqual({ event_type: "EATEN", quantity: 1 });
  });

  test("fixes capital letters and trims the event type", () => {
    const { data } = validateEventInput({ event_type: "  wasted ", quantity: 2 });
    expect(data.event_type).toBe("WASTED");
  });

  test("accepts a quantity sent as text", () => {
    const { data } = validateEventInput({ event_type: "DONATED", quantity: "2.5" });
    expect(data.quantity).toBe(2.5);
  });

  test("rejects a missing or unknown event type", () => {
    for (const event_type of [undefined, null, "", "COOKED", 5, "EATEN EATEN"]) {
      const result = validateEventInput({ event_type, quantity: 1 });
      expect(result.isValid).toBe(false);
      expect(result.errors.event_type).toBeDefined();
    }
  });

  test("rejects quantities that are zero, negative, not numbers or too large", () => {
    const badQuantities = [0, -1, "abc", "-2", "", null, undefined, NaN, Infinity, 100001];
    for (const quantity of badQuantities) {
      const result = validateEventInput({ event_type: "EATEN", quantity });
      expect(result.isValid).toBe(false);
      expect(result.errors.quantity).toBeDefined();
    }
  });

  test("ignores fields that are not part of an event", () => {
    const body = {
      event_type: "EATEN",
      quantity: 1,
      food_item_id: "x",
      user_id: "y",
      event_date: "2020-01-01",
    };
    const { data } = validateEventInput(body);
    expect(Object.keys(data).sort()).toEqual(["event_type", "quantity"]);
  });

  test("reports both errors at once and returns no data", () => {
    const result = validateEventInput({});
    expect(result.isValid).toBe(false);
    expect(result.data).toBeNull();
    expect(Object.keys(result.errors).sort()).toEqual(["event_type", "quantity"]);
  });

  test("rejects a body that is not an object", () => {
    for (const body of [null, undefined, "text", 5, []]) {
      const result = validateEventInput(body);
      expect(result.isValid).toBe(false);
      expect(result.errors.body).toBeDefined();
    }
  });
});
