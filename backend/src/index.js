require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL || "http://localhost:5173", credentials: true }));
app.use(morgan("short"));
app.use(express.json({ limit: "5mb" }));

// Routes
app.use("/api/auth", require("./routes/auth"));
app.use("/api/repos", require("./routes/repos"));
app.use("/api/customers", require("./routes/customers"));

// Health check
app.get("/api/health", (req, res) => res.json({ status: "ok", version: "0.1.0" }));

// Serve frontend in production
if (process.env.NODE_ENV === "production") {
  app.use(express.static(path.join(__dirname, "../../frontend/dist")));
  app.get("*", (req, res) => res.sendFile(path.join(__dirname, "../../frontend/dist/index.html")));
}

app.listen(PORT, () => console.log(`DriftLens API running on :${PORT}`));
