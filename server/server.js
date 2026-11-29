require("dotenv").config();
const express = require("express");
const cors = require("cors");
const supabase = require("./config/supabase");
const itemRoutes = require("./routes/itemRoutes");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "Server is running" });
});

// Temporary route to test the database connection (we will remove it later)
app.get("/api/db-check", async (req, res) => {
  const { count, error } = await supabase
    .from("food_items")
    .select("*", { count: "exact", head: true });

  if (error) {
    return res.status(500).json({ status: "error", message: error.message });
  }
  res.json({ status: "ok", message: "Database connected", itemCount: count });
});

app.use("/api/items", itemRoutes);

// Unknown address
app.use((req, res) => {
  res.status(404).json({ status: "error", message: "Route not found." });
});

// Broken JSON and other unexpected errors
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res
      .status(400)
      .json({ status: "error", message: "Request body is not valid JSON." });
  }
  console.error(err);
  res
    .status(500)
    .json({ status: "error", message: "Something went wrong on the server." });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});