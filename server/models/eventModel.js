const supabase = require("../config/supabase");

const TABLE = "food_events";
const PAGE_SIZE = 1000;

/**
 * Records an event and reduces the item's quantity in one database step.
 * Returns { event, item }.
 * Throws an error whose message is ITEM_NOT_FOUND or QUANTITY_TOO_HIGH
 * when the request cannot be done.
 */
async function recordEvent(itemId, eventType, quantity) {
  const { data, error } = await supabase.rpc("record_food_event", {
    p_item_id: itemId,
    p_event_type: eventType,
    p_quantity: quantity,
  });

  if (error) throw error;
  return data;
}

/** Returns every event recorded at or after the given ISO timestamp. */
async function getEventsSince(sinceIso) {
  const rows = [];

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from(TABLE)
      .select("event_type, quantity, unit, event_date")
      .gte("event_date", sinceIso)
      .order("event_date", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE_SIZE) break;
  }

  return rows;
}

module.exports = { recordEvent, getEventsSince };