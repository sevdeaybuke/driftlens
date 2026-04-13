const crypto = require("crypto");
const db = require("../db");

const JWT_SECRET = process.env.JWT_SECRET || "dev_secret";

// Simple JWT-like token (no external deps)
function signToken(payload) {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify({ ...payload, iat: Date.now() })).toString("base64url");
  const sig = crypto.createHmac("sha256", JWT_SECRET).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${sig}`;
}

function verifyToken(token) {
  const [header, body, sig] = token.split(".");
  const expected = crypto.createHmac("sha256", JWT_SECRET).update(`${header}.${body}`).digest("base64url");
  if (sig !== expected) return null;
  return JSON.parse(Buffer.from(body, "base64url").toString());
}

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) return res.status(401).json({ error: "Unauthorized" });

  const payload = verifyToken(authHeader.slice(7));
  if (!payload) return res.status(401).json({ error: "Invalid token" });

  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(payload.userId);
  if (!user) return res.status(401).json({ error: "User not found" });

  req.user = user;
  next();
}

module.exports = { signToken, verifyToken, authMiddleware };
