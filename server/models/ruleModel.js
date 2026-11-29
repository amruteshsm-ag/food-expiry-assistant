const supabase = require("../config/supabase");

const TABLE = "category_rules";

/** Returns all category rules. */
async function getAllRules() {
  const { data, error } = await supabase
    .from(TABLE)
    .select("*")
    .order("category", { ascending: true });

  if (error) throw error;
  return data;
}

module.exports = { getAllRules };