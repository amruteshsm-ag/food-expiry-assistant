// Emoji for common food words. The words are matched against the item's name.
const WORD_ICONS = {
  milk: "🥛", curd: "🥛", yogurt: "🥛", yoghurt: "🥛", cream: "🥛",
  cheese: "🧀", paneer: "🧀", butter: "🧈", egg: "🥚",
  rice: "🍚", bread: "🍞", loaf: "🍞", toast: "🍞", bun: "🍞", cake: "🍰",
  curry: "🍲", dal: "🍲", soup: "🍲", stew: "🍲", pasta: "🍝", noodle: "🍜", pizza: "🍕",
  chicken: "🍗", fish: "🐟", prawn: "🍤", meat: "🥩", mutton: "🥩", beef: "🥩",
  apple: "🍎", banana: "🍌", orange: "🍊", mango: "🥭", grape: "🍇",
  lemon: "🍋", strawberry: "🍓", watermelon: "🍉", pineapple: "🍍",
  tomato: "🍅", carrot: "🥕", potato: "🥔", onion: "🧅", garlic: "🧄",
  spinach: "🥬", cabbage: "🥬", lettuce: "🥬", broccoli: "🥦", corn: "🌽",
  cucumber: "🥒", pepper: "🫑", pea: "🫛", mushroom: "🍄",
};

// Used when no word in the name is recognised.
const CATEGORY_ICONS = {
  "cooked food": "🍲",
  dairy: "🥛",
  "meat & fish": "🥩",
  vegetables: "🥦",
  fruits: "🍎",
  "bread & bakery": "🍞",
  "packaged & dry goods": "📦",
};

const DEFAULT_ICON = "🍽️";

function findWordIcon(word) {
  // Also tries the singular, so "tomatoes" and "grapes" work
  const candidates = [word, word.replace(/s$/, ""), word.replace(/es$/, "")];
  for (const candidate of candidates) {
    if (WORD_ICONS[candidate]) return WORD_ICONS[candidate];
  }
  return null;
}

/** Returns an emoji for a food item, based on its name first, then its category. */
export function getFoodIcon(item) {
  const words = String(item.name || "").toLowerCase().match(/[a-z]+/g) || [];
  for (const word of words) {
    const icon = findWordIcon(word);
    if (icon) return icon;
  }

  const category = String(item.category || "").trim().toLowerCase();
  return CATEGORY_ICONS[category] || DEFAULT_ICON;
}