const supabase = require("../config/supabase");

const TABLE = "food_items";

/** Saves one food item and returns the saved row. */
async function createItem(data) {
  const { data: row, error } = await supabase
    .from(TABLE)
    .insert(data)
    .select()
    .single();

  if (error) throw error;
  return row;
}

module.exports = { createItem };