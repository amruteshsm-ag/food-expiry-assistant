require("dotenv").config();
const express = require("express");
const cors = require("cors");
const supabase = require("./config/supabase");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "Server is running" });
});

// Temporary route to test the database connection
app.get("/api/db-check", async (req, res) => {
  const { count, error } = await supabase
    .from("food_items")
    .select("*", { count: "exact", head: true });

  if (error) {
    return res.status(500).json({ status: "error", message: error.message });
  }
  res.json({ status: "ok", message: "Database connected", itemCount: count });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});