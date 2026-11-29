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
/** Returns the food items that still have some quantity left, soonest expiry first. */
async function getAllItems() {
  const { data, error } = await supabase
    .from(TABLE)
    .select("*")
    .gt("quantity", 0)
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

/** Updates one food item and returns the updated row, or null when the id does not exist. */
async function updateItem(id, data) {
  const { data: row, error } = await supabase
    .from(TABLE)
    .update(data)
    .eq("id", id)
    .select()
    .maybeSingle();

  if (error) throw error;
  return row;
}

/** Deletes one food item and returns the deleted row, or null when the id does not exist. */
async function deleteItem(id) {
  const { data: row, error } = await supabase
    .from(TABLE)
    .delete()
    .eq("id", id)
    .select()
    .maybeSingle();

  if (error) throw error;
  return row;
}

module.exports = { createItem, getAllItems, getItemById, updateItem, deleteItem };