require("dotenv").config();
const express = require("express");
const cors = require("cors");
const itemRoutes = require("./routes/itemRoutes");
const ruleRoutes = require("./routes/ruleRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const ocrRoutes = require("./routes/ocrRoutes");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "Server is running" });
});

app.use("/api/items", itemRoutes);
app.use("/api/rules", ruleRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/ocr", ocrRoutes);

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