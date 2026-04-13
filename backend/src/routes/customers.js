const express = require("express");
const { v4: uuid } = require("uuid");
const db = require("../db");
const { authMiddleware } = require("../middleware/auth");
const { fetchFileContent, getLatestCommit } = require("../utils/github");
const { diffValues } = require("../utils/diff");

const router = express.Router();
router.use(authMiddleware);

// Add customer — supports github (separate repo) or manual paste
router.post("/", (req, res) => {
  const { repo_id, name, source_type, github_repo, branch, values_path, manual_content } = req.body;
  if (!repo_id || !name) return res.status(400).json({ error: "repo_id and name required" });

  const repo = db.prepare("SELECT * FROM repos WHERE id = ? AND user_id = ?").get(repo_id, req.user.id);
  if (!repo) return res.status(404).json({ error: "Repo not found" });

  const type = source_type || "github";
  if (type === "github" && (!github_repo || !values_path)) return res.status(400).json({ error: "github_repo and values_path required for github source" });
  if (type === "manual" && !manual_content) return res.status(400).json({ error: "manual_content required for manual source" });

  const id = uuid();
  db.prepare("INSERT INTO customers (id, repo_id, name, source_type, github_repo, branch, values_path, manual_content) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(id, repo_id, name, type, github_repo || null, branch || null, values_path || null, manual_content || null);
  res.status(201).json({ id, name, source_type: type });
});

// List customers for a repo
router.get("/repo/:repoId", (req, res) => {
  const repo = db.prepare("SELECT * FROM repos WHERE id = ? AND user_id = ?").get(req.params.repoId, req.user.id);
  if (!repo) return res.status(404).json({ error: "Repo not found" });

  const customers = db.prepare(`
    SELECT c.*,
      (SELECT drift_score FROM snapshots WHERE customer_id = c.id ORDER BY created_at DESC LIMIT 1) as last_drift_score,
      (SELECT created_at FROM snapshots WHERE customer_id = c.id ORDER BY created_at DESC LIMIT 1) as last_scan
    FROM customers c WHERE c.repo_id = ?
    ORDER BY c.name
  `).all(req.params.repoId);
  res.json(customers);
});

// Delete customer
router.delete("/:id", (req, res) => {
  const customer = db.prepare(`
    SELECT c.* FROM customers c JOIN repos r ON r.id = c.repo_id WHERE c.id = ? AND r.user_id = ?
  `).get(req.params.id, req.user.id);
  if (!customer) return res.status(404).json({ error: "Not found" });
  db.prepare("DELETE FROM customers WHERE id = ?").run(req.params.id);
  res.json({ ok: true });
});

// Update manual content for a customer
router.put("/:id", (req, res) => {
  const { manual_content } = req.body;
  const customer = db.prepare(`
    SELECT c.* FROM customers c JOIN repos r ON r.id = c.repo_id WHERE c.id = ? AND r.user_id = ?
  `).get(req.params.id, req.user.id);
  if (!customer) return res.status(404).json({ error: "Not found" });
  db.prepare("UPDATE customers SET manual_content = ? WHERE id = ?").run(manual_content, req.params.id);
  res.json({ ok: true });
});

// Scan a single customer
router.post("/:id/scan", async (req, res) => {
  const customer = db.prepare(`
    SELECT c.*, r.github_repo as canonical_repo, r.branch as canonical_branch, r.canonical_path
    FROM customers c JOIN repos r ON r.id = c.repo_id
    WHERE c.id = ? AND r.user_id = ?
  `).get(req.params.id, req.user.id);
  if (!customer) return res.status(404).json({ error: "Not found" });

  try {
    const token = req.user.access_token;

    // Fetch canonical from the tracked repo
    const [cOwner, cRepo] = customer.canonical_repo.split("/");
    const canonicalFile = await fetchFileContent(token, cOwner, cRepo, customer.canonical_path, customer.canonical_branch || "master");

    // Fetch customer values based on source_type
    let customerContent, commitSha = null;
    if (customer.source_type === "manual") {
      customerContent = customer.manual_content;
    } else {
      const [uOwner, uRepo] = customer.github_repo.split("/");
      const customerFile = await fetchFileContent(token, uOwner, uRepo, customer.values_path, customer.branch || "master");
      customerContent = customerFile.content;
      try {
        const commit = await getLatestCommit(token, uOwner, uRepo, customer.branch || "master");
        commitSha = commit.sha;
      } catch (e) { /* ok */ }
    }

    const diff = diffValues(canonicalFile.content, customerContent);

    const snapId = uuid();
    db.prepare("INSERT INTO snapshots (id, customer_id, diff_json, drift_score, commit_sha) VALUES (?, ?, ?, ?, ?)")
      .run(snapId, customer.id, JSON.stringify(diff), diff.driftScore, commitSha);

    res.json({ snapshot_id: snapId, commit_sha: commitSha, ...diff });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Scan all customers in a repo
router.post("/repo/:repoId/scan-all", async (req, res) => {
  const repo = db.prepare("SELECT * FROM repos WHERE id = ? AND user_id = ?").get(req.params.repoId, req.user.id);
  if (!repo) return res.status(404).json({ error: "Repo not found" });

  const customers = db.prepare("SELECT * FROM customers WHERE repo_id = ?").all(req.params.repoId);
  const token = req.user.access_token;
  const [cOwner, cRepo] = repo.github_repo.split("/");

  let canonicalContent;
  try {
    const cf = await fetchFileContent(token, cOwner, cRepo, repo.canonical_path, repo.branch || "master");
    canonicalContent = cf.content;
  } catch (err) {
    return res.status(500).json({ error: "Canonical fetch failed: " + err.message });
  }

  const results = [];
  for (const c of customers) {
    try {
      let customerContent, commitSha = null;
      if (c.source_type === "manual") {
        customerContent = c.manual_content;
      } else {
        const [uOwner, uRepo] = c.github_repo.split("/");
        const cf = await fetchFileContent(token, uOwner, uRepo, c.values_path, c.branch || "master");
        customerContent = cf.content;
        try { commitSha = (await getLatestCommit(token, uOwner, uRepo, c.branch || "master")).sha; } catch(e) {}
      }
      const diff = diffValues(canonicalContent, customerContent);
      const snapId = uuid();
      db.prepare("INSERT INTO snapshots (id, customer_id, diff_json, drift_score, commit_sha) VALUES (?, ?, ?, ?, ?)")
        .run(snapId, c.id, JSON.stringify(diff), diff.driftScore, commitSha);
      results.push({ customer: c.name, driftScore: diff.driftScore, warnings: diff.warnings.length, ok: true });
    } catch (err) {
      results.push({ customer: c.name, ok: false, error: err.message });
    }
  }
  res.json(results);
});

// Ad-hoc diff
router.post("/diff", (req, res) => {
  const { canonical, customer } = req.body;
  if (!canonical || !customer) return res.status(400).json({ error: "canonical and customer YAML required" });
  try {
    const diff = diffValues(canonical, customer);
    res.json(diff);
  } catch (err) {
    res.status(400).json({ error: "YAML parse error: " + err.message });
  }
});

// Snapshot history
router.get("/:id/history", (req, res) => {
  const customer = db.prepare(`
    SELECT c.* FROM customers c JOIN repos r ON r.id = c.repo_id WHERE c.id = ? AND r.user_id = ?
  `).get(req.params.id, req.user.id);
  if (!customer) return res.status(404).json({ error: "Not found" });
  const snapshots = db.prepare("SELECT id, drift_score, commit_sha, created_at FROM snapshots WHERE customer_id = ? ORDER BY created_at DESC LIMIT 50").all(req.params.id);
  res.json(snapshots);
});

module.exports = router;
