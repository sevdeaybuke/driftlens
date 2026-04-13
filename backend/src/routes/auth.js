const express = require("express");
const { v4: uuid } = require("uuid");
const db = require("../db");
const { signToken } = require("../middleware/auth");

const router = express.Router();

// Step 1: Redirect to GitHub OAuth
router.get("/github", (req, res) => {
  const params = new URLSearchParams({
    client_id: process.env.GITHUB_CLIENT_ID,
    redirect_uri: process.env.GITHUB_CALLBACK_URL,
    scope: "repo read:user",
  });
  res.json({ url: `https://github.com/login/oauth/authorize?${params}` });
});

// Step 2: GitHub callback — exchange code for token
router.get("/github/callback", async (req, res) => {
  const { code } = req.query;
  if (!code) return res.status(400).json({ error: "Missing code" });

  try {
    // Exchange code for access token
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code,
      }),
    });
    const { access_token, error: ghError } = await tokenRes.json();
    if (ghError || !access_token) return res.status(400).json({ error: ghError || "No token" });

    // Get GitHub user info
    const userRes = await fetch("https://api.github.com/user", {
      headers: { Authorization: `Bearer ${access_token}` },
    });
    const ghUser = await userRes.json();

    // Upsert user
    const existing = db.prepare("SELECT * FROM users WHERE github_id = ?").get(ghUser.id);
    let userId;
    if (existing) {
      userId = existing.id;
      db.prepare("UPDATE users SET access_token = ?, username = ?, avatar_url = ?, updated_at = datetime('now') WHERE id = ?")
        .run(access_token, ghUser.login, ghUser.avatar_url, userId);
    } else {
      userId = uuid();
      db.prepare("INSERT INTO users (id, github_id, username, avatar_url, access_token) VALUES (?, ?, ?, ?, ?)")
        .run(userId, ghUser.id, ghUser.login, ghUser.avatar_url, access_token);
    }

    const jwt = signToken({ userId });

    // Redirect to frontend with token
    res.redirect(`${process.env.FRONTEND_URL}/auth/callback?token=${jwt}`);
  } catch (err) {
    console.error("GitHub OAuth error:", err);
    res.status(500).json({ error: "OAuth failed" });
  }
});

// Get current user
router.get("/me", require("../middleware/auth").authMiddleware, (req, res) => {
  const { access_token, ...safe } = req.user;
  res.json(safe);
});

module.exports = router;
