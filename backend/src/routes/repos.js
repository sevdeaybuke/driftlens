const express = require("express");
const { v4: uuid } = require("uuid");
const db = require("../db");
const { authMiddleware } = require("../middleware/auth");
const { listRepos, listBranches, listYamlFiles, fetchFileContent, getLatestCommit } = require("../utils/github");

const router = express.Router();
router.use(authMiddleware);

// List user's GitHub repos
router.get("/github/repos", async (req, res) => {
  try {
    const repos = await listRepos(req.user.access_token);
    res.json(repos);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// List branches for a repo
router.get("/github/branches", async (req, res) => {
  const { repo } = req.query;
  if (!repo) return res.status(400).json({ error: "repo required" });
  try {
    const [owner, name] = repo.split("/");
    const branches = await listBranches(req.user.access_token, owner, name);
    console.log(`Branches for ${repo}:`, branches.length, branches.slice(0, 10));
    res.json(branches);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// List YAML files in a repo (using Git Tree API - fast)
router.get("/github/files", async (req, res) => {
  const { repo, branch = "master" } = req.query;
  if (!repo) return res.status(400).json({ error: "repo required" });
  try {
    const [owner, name] = repo.split("/");
    const files = await listYamlFiles(req.user.access_token, owner, name, branch);
    res.json(files);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Fetch raw file content from GitHub
router.get("/github/file", async (req, res) => {
  const { repo, path, branch = "main" } = req.query;
  if (!repo || !path) return res.status(400).json({ error: "repo and path required" });
  try {
    const [owner, name] = repo.split("/");
    const file = await fetchFileContent(req.user.access_token, owner, name, path, branch);
    res.json(file);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// === Tracked Repos CRUD ===

// Add a tracked repo
router.post("/", (req, res) => {
  const { github_repo, label, canonical_path, branch } = req.body;
  if (!github_repo || !canonical_path) return res.status(400).json({ error: "github_repo and canonical_path required" });

  const id = uuid();
  try {
    db.prepare("INSERT INTO repos (id, user_id, github_repo, branch, label, canonical_path) VALUES (?, ?, ?, ?, ?, ?)")
      .run(id, req.user.id, github_repo, branch || "master", label || github_repo, canonical_path);
    res.status(201).json({ id, github_repo, branch, label, canonical_path });
  } catch (err) {
    if (err.message.includes("UNIQUE")) return res.status(409).json({ error: "Repo already tracked" });
    res.status(500).json({ error: err.message });
  }
});

// List tracked repos
router.get("/", (req, res) => {
  const repos = db.prepare(`
    SELECT r.*, COUNT(c.id) as customer_count
    FROM repos r LEFT JOIN customers c ON c.repo_id = r.id
    WHERE r.user_id = ?
    GROUP BY r.id
    ORDER BY r.created_at DESC
  `).all(req.user.id);
  res.json(repos);
});

// Delete tracked repo
router.delete("/:id", (req, res) => {
  const result = db.prepare("DELETE FROM repos WHERE id = ? AND user_id = ?").run(req.params.id, req.user.id);
  if (result.changes === 0) return res.status(404).json({ error: "Not found" });
  res.json({ ok: true });
});

module.exports = router;
