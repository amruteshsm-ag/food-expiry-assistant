const supabase = require("../config/supabase");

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

module.exports = { recordEvent };