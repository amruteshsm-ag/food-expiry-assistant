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

/**
 * Saves rules in one database step: updates the category if it exists,
 * adds it if it is new. If one rule fails, none are saved.
 */
async function upsertRules(rules) {
  const now = new Date().toISOString();
  const rows = rules.map((rule) => ({ ...rule, updated_at: now }));

  const { error } = await supabase
    .from(TABLE)
    .upsert(rows, { onConflict: "category" });

  if (error) throw error;
}

module.exports = { getAllRules, upsertRules };