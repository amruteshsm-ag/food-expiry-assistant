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

/** Returns all food items, the ones expiring soonest first. */
async function getAllItems() {
  const { data, error } = await supabase
    .from(TABLE)
    .select("*")
    .order("expiry_date", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) throw error;
  return data;
}

/** Returns one food item, or null when no item has that id. */
async function getItemById(id) {
  const { data, error } = await supabase
    .from(TABLE)
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  return data;
}

module.exports = { createItem, getAllItems, getItemById };