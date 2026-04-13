import { Routes, Route, Navigate, useNavigate, useSearchParams, useParams, Link } from "react-router-dom";
import { useAuth } from "./hooks/useAuth";
import { apiFetch } from "./utils/api";
import { useState, useEffect, useCallback } from "react";

// ─── Layout ───
function Layout({ children }) {
  const { user, logout } = useAuth();
  return (
    <div style={{ minHeight: "100vh" }}>
      <header style={{ borderBottom: "1px solid var(--border)", padding: "14px 28px", display: "flex", alignItems: "center", justifyContent: "space-between", background: "linear-gradient(180deg, rgba(56,189,248,0.04) 0%, transparent 100%)" }}>
        <Link to="/" style={{ display: "flex", alignItems: "center", gap: 12, textDecoration: "none" }}>
          <div style={{ width: 34, height: 34, borderRadius: 8, background: "linear-gradient(135deg, #38bdf8, #818cf8)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 800, color: "#0a0e17" }}>D</div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text-bright)", letterSpacing: "-0.02em" }}>DriftLens</div>
            <div style={{ fontSize: 10, color: "var(--text-dim)", letterSpacing: "0.05em" }}>HELM VALUES COMPARATOR</div>
          </div>
        </Link>
        {user && (
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <Link to="/adhoc" className="btn" style={{ fontSize: 11 }}>Ad-hoc Diff</Link>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <img src={user.avatar_url} alt="" style={{ width: 28, height: 28, borderRadius: "50%", border: "1px solid var(--border)" }} />
              <span style={{ fontSize: 12, color: "var(--text-dim)" }}>{user.username}</span>
            </div>
            <button onClick={logout} className="btn" style={{ fontSize: 11, color: "var(--text-dim)" }}>Logout</button>
          </div>
        )}
      </header>
      <main style={{ padding: "24px 28px", maxWidth: 1100, margin: "0 auto" }}>{children}</main>
    </div>
  );
}

// ─── Auth Callback ───
function AuthCallback() {
  const [params] = useSearchParams();
  const { handleCallback } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    const token = params.get("token");
    if (token) handleCallback(token).then(() => navigate("/")).catch(() => navigate("/"));
  }, []);
  return <Layout><p style={{ color: "var(--text-dim)", padding: 40, textAlign: "center" }}>Signing in...</p></Layout>;
}

// ─── Landing / Login ───
function Landing() {
  const { login } = useAuth();
  return (
    <Layout>
      <div style={{ textAlign: "center", padding: "80px 20px" }}>
        <div style={{ fontSize: 48, fontWeight: 800, background: "linear-gradient(135deg, #38bdf8, #818cf8)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", marginBottom: 16 }}>DriftLens</div>
        <p style={{ color: "var(--text-dim)", fontSize: 14, maxWidth: 500, margin: "0 auto 40px", lineHeight: 1.7 }}>
          Detect config drift in Helm values.yaml files. Compare canonical vs customer configs, get warnings, track history.
        </p>
        <button onClick={login} className="btn-primary btn" style={{ fontSize: 14, padding: "12px 32px" }}>
          Sign in with GitHub
        </button>
        <p style={{ color: "var(--text-muted)", fontSize: 11, marginTop: 12 }}>Uses GitHub OAuth for repo access</p>
      </div>
    </Layout>
  );
}

// ─── Dashboard ───
function Dashboard() {
  const [repos, setRepos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);

  const load = useCallback(() => {
    apiFetch("/repos").then(setRepos).finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  const deleteRepo = async (id) => {
    if (!confirm("This repo and all customer records will be deleted. Are you sure?")) return;
    await apiFetch(`/repos/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <Layout>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <h2 style={{ fontSize: 18, fontWeight: 700, color: "var(--text-bright)" }}>Tracked Repos</h2>
        <button onClick={() => setShowAdd(true)} className="btn btn-primary" style={{ fontSize: 12 }}>+ Add Repo</button>
      </div>

      {showAdd && <AddRepoForm onDone={() => { setShowAdd(false); load(); }} onCancel={() => setShowAdd(false)} />}

      {loading ? (
        <p style={{ color: "var(--text-dim)", textAlign: "center", padding: 40 }}>Loading...</p>
      ) : repos.length === 0 ? (
        <div className="card" style={{ padding: 40, textAlign: "center" }}>
          <p style={{ color: "var(--text-dim)", marginBottom: 16 }}>No tracked repos yet</p>
          <button onClick={() => setShowAdd(true)} className="btn btn-primary">Add Your First Repo</button>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          {repos.map(r => (
            <Link key={r.id} to={`/repo/${r.id}`} style={{ textDecoration: "none" }}>
              <div className="card" style={{ padding: "16px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer", transition: "border-color 0.15s" }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text-bright)" }}>{r.label || r.github_repo}</div>
                  <div style={{ fontSize: 11, color: "var(--text-dim)", marginTop: 4 }}>
                    {r.github_repo} · canonical: {r.canonical_path} · {r.customer_count} customer
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <span style={{ fontSize: 12, color: "var(--text-dim)" }}>→</span>
                  <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); deleteRepo(r.id); }} className="btn btn-danger" style={{ fontSize: 10, padding: "4px 8px" }}>Delete</button>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </Layout>
  );
}

// ─── Add Repo Form ───
function AddRepoForm({ onDone, onCancel }) {
  const [ghRepos, setGhRepos] = useState([]);
  const [selectedRepo, setSelectedRepo] = useState("");
  const [yamlFiles, setYamlFiles] = useState([]);
  const [canonicalPath, setCanonicalPath] = useState("");
  const [label, setLabel] = useState("");
  const [branch, setBranch] = useState("");
  const [branches, setBranches] = useState([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => { apiFetch("/repos/github/repos").then(setGhRepos); }, []);

  useEffect(() => {
    if (!selectedRepo) return;
    apiFetch(`/repos/github/branches?repo=${selectedRepo}`).then(b => {
      setBranches(b);
      const def = b.find(x => x === "master") || b.find(x => x === "main") || b[0] || "";
      setBranch(def);
    });
  }, [selectedRepo]);

  useEffect(() => {
    if (!selectedRepo || !branch) return;
    setLoadingFiles(true);
    setCanonicalPath("");
    apiFetch(`/repos/github/files?repo=${selectedRepo}&branch=${branch}`).then(setYamlFiles).catch(() => setYamlFiles([])).finally(() => setLoadingFiles(false));
  }, [selectedRepo, branch]);

  const save = async () => {
    if (!selectedRepo || !canonicalPath) return;
    setSaving(true);
    try {
      await apiFetch("/repos", { method: "POST", body: JSON.stringify({ github_repo: selectedRepo, label, canonical_path: canonicalPath, branch }) });
      onDone();
    } catch (e) {
      alert(e.message);
    } finally { setSaving(false); }
  };

  return (
    <div className="card" style={{ marginBottom: 20, padding: 20 }}>
      <div style={{ display: "grid", gap: 14 }}>
        <div>
          <label style={{ fontSize: 11, color: "var(--text-dim)", display: "block", marginBottom: 6 }}>GitHub Repo</label>
          <select className="input" value={selectedRepo} onChange={e => setSelectedRepo(e.target.value)}>
            <option value="">Select repo...</option>
            {ghRepos.map(r => <option key={r.full_name} value={r.full_name}>{r.full_name} {r.private ? "🔒" : ""}</option>)}
          </select>
        </div>

        {selectedRepo && (
          <div>
            <label style={{ fontSize: 11, color: "var(--text-dim)", display: "block", marginBottom: 6 }}>Branch {branches.length > 0 && <span style={{ color: "var(--text-muted)" }}>({branches.length} branches found)</span>}</label>
            <input className="input" list="branches-canonical" value={branch} onChange={e => setBranch(e.target.value)} placeholder="master" />
            <datalist id="branches-canonical">
              {branches.map(b => <option key={b} value={b} />)}
            </datalist>
          </div>
        )}

        {selectedRepo && (
          <div>
            <label style={{ fontSize: 11, color: "var(--text-dim)", display: "block", marginBottom: 6 }}>Canonical values.yaml</label>
            {loadingFiles ? <p style={{ fontSize: 12, color: "var(--text-dim)" }}>Scanning YAML files...</p> : (
              <select className="input" value={canonicalPath} onChange={e => setCanonicalPath(e.target.value)}>
                <option value="">Select file...</option>
                {yamlFiles.map(f => <option key={f} value={f}>{f}</option>)}
              </select>
            )}
          </div>
        )}

        <div>
          <label style={{ fontSize: 11, color: "var(--text-dim)", display: "block", marginBottom: 6 }}>Label (optional)</label>
          <input className="input" value={label} onChange={e => setLabel(e.target.value)} placeholder="e.g. Platform Config" />
        </div>

        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button onClick={onCancel} className="btn">Cancel</button>
          <button onClick={save} disabled={!selectedRepo || !canonicalPath || saving} className="btn btn-primary">{saving ? "Saving..." : "Save"}</button>
        </div>
      </div>
    </div>
  );
}

// ─── Repo Detail (Customers + Scan) ───
function RepoDetail() {
  const { id } = useParams();
  const [customers, setCustomers] = useState([]);
  const [repo, setRepo] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanResults, setScanResults] = useState(null);
  const [selectedDiff, setSelectedDiff] = useState(null);

  const load = useCallback(() => {
    apiFetch("/repos").then(repos => setRepo(repos.find(r => r.id === id)));
    apiFetch(`/customers/repo/${id}`).then(setCustomers);
  }, [id]);
  useEffect(load, [load]);

  const scanAll = async () => {
    setScanning(true);
    setScanResults(null);
    try {
      const results = await apiFetch(`/customers/repo/${id}/scan-all`, { method: "POST" });
      setScanResults(results);
      load();
    } finally { setScanning(false); }
  };

  const scanOne = async (custId) => {
    try {
      const diff = await apiFetch(`/customers/${custId}/scan`, { method: "POST" });
      setSelectedDiff(diff);
      load();
    } catch (e) { alert(e.message); }
  };

  const deleteCust = async (custId) => {
    await apiFetch(`/customers/${custId}`, { method: "DELETE" });
    load();
  };

  if (!repo) return <Layout><p style={{ color: "var(--text-dim)", padding: 40, textAlign: "center" }}>Loading...</p></Layout>;

  return (
    <Layout>
      <div style={{ marginBottom: 20 }}>
        <Link to="/" style={{ fontSize: 11, color: "var(--text-dim)" }}>← Dashboard</Link>
        <h2 style={{ fontSize: 18, fontWeight: 700, color: "var(--text-bright)", marginTop: 8 }}>{repo.label || repo.github_repo}</h2>
        <p style={{ fontSize: 12, color: "var(--text-dim)" }}>canonical: {repo.canonical_path}</p>
      </div>

      <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        <button onClick={() => setShowAdd(true)} className="btn btn-primary" style={{ fontSize: 12 }}>+ Add Customer</button>
        {customers.length > 0 && (
          <button onClick={scanAll} disabled={scanning} className="btn" style={{ fontSize: 12, borderColor: "rgba(34,197,94,0.3)", color: "var(--green)" }}>
            {scanning ? "Scanning..." : "Scan All"}
          </button>
        )}
      </div>

      {showAdd && <AddCustomerForm repoId={id} repo={repo} onDone={() => { setShowAdd(false); load(); }} onCancel={() => setShowAdd(false)} />}

      {/* Scan results summary */}
      {scanResults && (
        <div className="card" style={{ marginBottom: 16, padding: 16 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text-bright)", marginBottom: 10 }}>Scan Results</div>
          <div style={{ display: "grid", gap: 6 }}>
            {scanResults.map((r, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0", borderBottom: "1px solid var(--border)" }}>
                <span style={{ fontSize: 12 }}>{r.customer}</span>
                {r.ok ? (
                  <span style={{ fontSize: 12, fontWeight: 700, color: r.driftScore > 50 ? "var(--red)" : r.driftScore > 25 ? "var(--yellow)" : "var(--green)" }}>
                    %{r.driftScore} drift · {r.warnings} warning
                  </span>
                ) : (
                  <span style={{ fontSize: 12, color: "var(--red)" }}>Hata: {r.error}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Customer list */}
      {customers.length === 0 && !showAdd ? (
        <div className="card" style={{ padding: 40, textAlign: "center", color: "var(--text-dim)" }}>No customers added yet</div>
      ) : (
        <div style={{ display: "grid", gap: 10 }}>
          {customers.map(c => (
            <div key={c.id} className="card" style={{ padding: "14px 18px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text-bright)" }}>{c.name}</div>
                  <div style={{ fontSize: 11, color: "var(--text-dim)", marginTop: 3 }}>
                    {c.source_type === "manual" ? "📋 manuel" : `${c.github_repo} · ${c.values_path} · ${c.branch}`}
                    {c.last_drift_score != null && (
                      <span style={{ marginLeft: 8, fontWeight: 700, color: c.last_drift_score > 50 ? "var(--red)" : c.last_drift_score > 25 ? "var(--yellow)" : "var(--green)" }}>
                        %{c.last_drift_score} drift
                      </span>
                    )}
                    {c.last_scan && <span style={{ marginLeft: 8, color: "var(--text-muted)" }}>· last: {new Date(c.last_scan).toLocaleDateString("en")}</span>}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button onClick={() => scanOne(c.id)} className="btn" style={{ fontSize: 11 }}>Scan</button>
                  <button onClick={() => deleteCust(c.id)} className="btn btn-danger" style={{ fontSize: 11, padding: "4px 8px" }}>×</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Diff detail modal */}
      {selectedDiff && <DiffView diff={selectedDiff} onClose={() => setSelectedDiff(null)} />}
    </Layout>
  );
}

// ─── Add Customer Form ───
function AddCustomerForm({ repoId, repo, onDone, onCancel }) {
  const [name, setName] = useState("");
  const [sourceType, setSourceType] = useState("github"); // github | manual
  // GitHub source
  const [ghRepos, setGhRepos] = useState([]);
  const [selectedRepo, setSelectedRepo] = useState("");
  const [branch, setBranch] = useState("");
  const [branches, setBranches] = useState([]);
  const [yamlFiles, setYamlFiles] = useState([]);
  const [valuesPath, setValuesPath] = useState("");
  const [loadingFiles, setLoadingFiles] = useState(false);
  // Manual source
  const [manualContent, setManualContent] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => { apiFetch("/repos/github/repos").then(setGhRepos); }, []);

  useEffect(() => {
    if (!selectedRepo) return;
    apiFetch(`/repos/github/branches?repo=${selectedRepo}`).then(b => {
      setBranches(b);
      setBranch(b.find(x => x === "master") || b.find(x => x === "main") || b[0] || "");
    });
  }, [selectedRepo]);

  useEffect(() => {
    if (!selectedRepo || !branch) return;
    setLoadingFiles(true);
    setValuesPath("");
    apiFetch(`/repos/github/files?repo=${selectedRepo}&branch=${branch}`).then(setYamlFiles).catch(() => setYamlFiles([])).finally(() => setLoadingFiles(false));
  }, [selectedRepo, branch]);

  const canSave = name && (sourceType === "github" ? (selectedRepo && valuesPath) : manualContent.trim());

  const save = async () => {
    setSaving(true);
    try {
      const body = { repo_id: repoId, name, source_type: sourceType };
      if (sourceType === "github") {
        body.github_repo = selectedRepo;
        body.branch = branch;
        body.values_path = valuesPath;
      } else {
        body.manual_content = manualContent;
      }
      await apiFetch("/customers", { method: "POST", body: JSON.stringify(body) });
      onDone();
    } catch (e) { alert(e.message); } finally { setSaving(false); }
  };

  const tabStyle = (active) => ({
    flex: 1, padding: "8px", fontSize: 12, fontFamily: "var(--font)", cursor: "pointer",
    background: active ? "var(--surface)" : "transparent", border: "none",
    borderBottom: active ? "2px solid var(--accent-blue)" : "2px solid transparent",
    color: active ? "var(--accent-blue)" : "var(--text-dim)"
  });

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div style={{ padding: "14px 20px 0" }}>
        <label style={{ fontSize: 11, color: "var(--text-dim)", display: "block", marginBottom: 6 }}>Customer Name</label>
        <input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. acme-corp, staging, client-a" />
      </div>

      {/* Source type tabs */}
      <div style={{ display: "flex", borderBottom: "1px solid var(--border)", margin: "14px 0 0" }}>
        <button style={tabStyle(sourceType === "github")} onClick={() => setSourceType("github")}>GitHub Repo</button>
        <button style={tabStyle(sourceType === "manual")} onClick={() => setSourceType("manual")}>Paste Manually</button>
      </div>

      <div style={{ padding: "14px 20px 20px" }}>
        {sourceType === "github" ? (
          <div style={{ display: "grid", gap: 12 }}>
            <div>
              <label style={{ fontSize: 11, color: "var(--text-dim)", display: "block", marginBottom: 6 }}>Customer Config Repo</label>
              <select className="input" value={selectedRepo} onChange={e => setSelectedRepo(e.target.value)}>
                <option value="">Select repo...</option>
                {ghRepos.map(r => <option key={r.full_name} value={r.full_name}>{r.full_name} {r.private ? "🔒" : ""}</option>)}
              </select>
            </div>
            {selectedRepo && (
              <div>
                <label style={{ fontSize: 11, color: "var(--text-dim)", display: "block", marginBottom: 6 }}>Branch {branches.length > 0 && <span style={{ color: "var(--text-muted)" }}>({branches.length} branch)</span>}</label>
                <input className="input" list="branches-customer" value={branch} onChange={e => setBranch(e.target.value)} placeholder="master" />
                <datalist id="branches-customer">
                  {branches.map(b => <option key={b} value={b} />)}
                </datalist>
              </div>
            )}
            {selectedRepo && (
              <div>
                <label style={{ fontSize: 11, color: "var(--text-dim)", display: "block", marginBottom: 6 }}>Customer values.yaml</label>
                {loadingFiles ? <p style={{ fontSize: 12, color: "var(--text-dim)" }}>Scanning...</p> : (
                  <select className="input" value={valuesPath} onChange={e => setValuesPath(e.target.value)}>
                    <option value="">Select file...</option>
                    {yamlFiles.map(f => <option key={f} value={f}>{f}</option>)}
                  </select>
                )}
              </div>
            )}
          </div>
        ) : (
          <div>
            <label style={{ fontSize: 11, color: "var(--text-dim)", display: "block", marginBottom: 6 }}>Customer values.yaml (paste)</label>
            <textarea
              value={manualContent}
              onChange={e => setManualContent(e.target.value)}
              placeholder="Paste customer values.yaml content here..."
              spellCheck={false}
              style={{ width: "100%", height: 200, padding: 12, background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--text)", fontSize: 12, fontFamily: "var(--font)", resize: "vertical", outline: "none" }}
            />
          </div>
        )}

        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 14 }}>
          <button onClick={onCancel} className="btn">Cancel</button>
          <button onClick={save} disabled={!canSave || saving} className="btn btn-primary">{saving ? "..." : "Add"}</button>
        </div>
      </div>
    </div>
  );
}

// ─── Diff Viewer ───
const CAT = {
  changed: { label: "Changed", icon: "⚡", color: "var(--yellow)" },
  added: { label: "Addnen", icon: "➕", color: "var(--green)" },
  removed: { label: "Missing", icon: "🚫", color: "var(--red)" },
};

function DiffView({ diff, onClose }) {
  const [tab, setTab] = useState("changed");
  const [search, setSearch] = useState("");

  const filter = (items) => {
    if (!search) return items;
    const q = search.toLowerCase();
    return items.filter(i => i.key.toLowerCase().includes(q));
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 999 }} onClick={onClose}>
      <div style={{ background: "var(--bg)", border: "1px solid var(--border-active)", borderRadius: 14, width: "90%", maxWidth: 800, maxHeight: "85vh", overflow: "hidden", display: "flex", flexDirection: "column" }} onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <span style={{ fontSize: 28, fontWeight: 800, color: diff.driftScore > 50 ? "var(--red)" : diff.driftScore > 25 ? "var(--yellow)" : "var(--green)" }}>%{diff.driftScore}</span>
            <span style={{ fontSize: 12, color: "var(--text-dim)" }}>drift · {diff.total} key · commit: {diff.commit_sha?.slice(0, 7)}</span>
          </div>
          <button onClick={onClose} className="btn" style={{ fontSize: 14, padding: "4px 10px" }}>✕</button>
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: 0, borderBottom: "1px solid var(--border)" }}>
          {Object.entries(CAT).map(([key, meta]) => (
            <button key={key} onClick={() => setTab(key)} style={{
              flex: 1, padding: "10px", background: tab === key ? "var(--surface)" : "transparent", border: "none",
              borderBottom: tab === key ? `2px solid ${meta.color}` : "2px solid transparent",
              color: tab === key ? meta.color : "var(--text-dim)", fontSize: 12, fontFamily: "var(--font)", cursor: "pointer"
            }}>
              {meta.icon} {meta.label} ({diff[key]?.length || 0})
            </button>
          ))}
        </div>

        {/* Search */}
        <div style={{ padding: "10px 16px" }}>
          <input className="input" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search keys..." style={{ fontSize: 12 }} />
        </div>

        {/* Items */}
        <div style={{ flex: 1, overflow: "auto", padding: "0 16px 16px" }}>
          {tab === "changed" && filter(diff.changed || []).map((d, i) => (
            <div key={i} style={{ padding: "10px 0", borderBottom: "1px solid var(--border)" }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text-bright)", marginBottom: 6 }}>{d.key}</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, fontSize: 11 }}>
                <div style={{ padding: "5px 8px", borderRadius: 4, background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.12)" }}>
                  <span style={{ color: "var(--text-dim)" }}>canonical: </span><span style={{ color: "#f87171" }}>{JSON.stringify(d.canonical)}</span>
                </div>
                <div style={{ padding: "5px 8px", borderRadius: 4, background: "rgba(34,197,94,0.06)", border: "1px solid rgba(34,197,94,0.12)" }}>
                  <span style={{ color: "var(--text-dim)" }}>customer: </span><span style={{ color: "#4ade80" }}>{JSON.stringify(d.customer)}</span>
                </div>
              </div>
            </div>
          ))}
          {tab === "added" && filter(diff.added || []).map((d, i) => (
            <div key={i} style={{ padding: "8px 0", borderBottom: "1px solid var(--border)", fontSize: 12, display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#4ade80", fontWeight: 600 }}>{d.key}</span>
              <span style={{ color: "var(--text-dim)" }}>{JSON.stringify(d.customer)}</span>
            </div>
          ))}
          {tab === "removed" && filter(diff.removed || []).map((d, i) => (
            <div key={i} style={{ padding: "8px 0", borderBottom: "1px solid var(--border)", fontSize: 12, display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#f87171", fontWeight: 600 }}>{d.key}</span>
              <span style={{ color: "var(--text-dim)" }}>{JSON.stringify(d.canonical)}</span>
            </div>
          ))}
        </div>

        {/* Warnings */}
        {diff.warnings?.length > 0 && (
          <div style={{ padding: "12px 16px", borderTop: "1px solid rgba(245,158,11,0.2)", background: "rgba(245,158,11,0.04)" }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "var(--yellow)", marginBottom: 6 }}>⚠ Warnings</div>
            {diff.warnings.map((w, i) => (
              <div key={i} style={{ fontSize: 11, color: "#fbbf24", marginBottom: 3 }}>{w.message}</div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Ad-hoc Diff Page ───
function AdhocDiff() {
  const [canonical, setCanonical] = useState("");
  const [customer, setCustomer] = useState("");
  const [diff, setDiff] = useState(null);
  const [error, setError] = useState(null);

  const run = async () => {
    setError(null);
    try {
      const result = await apiFetch("/customers/diff", { method: "POST", body: JSON.stringify({ canonical, customer }) });
      setDiff(result);
    } catch (e) { setError(e.message); }
  };

  return (
    <Layout>
      <Link to="/" style={{ fontSize: 11, color: "var(--text-dim)" }}>← Dashboard</Link>
      <h2 style={{ fontSize: 18, fontWeight: 700, color: "var(--text-bright)", margin: "8px 0 20px" }}>Ad-hoc Diff</h2>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 16 }}>
        {[["Canonical", canonical, setCanonical], ["Customer", customer, setCustomer]].map(([label, val, setter]) => (
          <div key={label} className="card">
            <div className="card-header"><span style={{ fontSize: 11, color: "var(--accent-blue)", fontWeight: 600 }}>{label}</span></div>
            <textarea value={val} onChange={e => setter(e.target.value)} placeholder={`Paste ${label} values.yaml...`} spellCheck={false}
              style={{ width: "100%", height: 250, padding: 14, background: "transparent", border: "none", color: "var(--text)", fontSize: 12, fontFamily: "var(--font)", resize: "vertical", outline: "none" }} />
          </div>
        ))}
      </div>
      <button onClick={run} disabled={!canonical || !customer} className="btn btn-primary" style={{ width: "100%", padding: 12, fontSize: 14 }}>COMPARE</button>
      {error && <p style={{ color: "var(--red)", fontSize: 12, marginTop: 12 }}>{error}</p>}
      {diff && <div style={{ marginTop: 20 }}><DiffView diff={diff} onClose={() => setDiff(null)} /></div>}
    </Layout>
  );
}

// ─── App Routes ───
export default function App() {
  const { user, loading } = useAuth();

  if (loading) return <Layout><p style={{ textAlign: "center", padding: 40, color: "var(--text-dim)" }}>...</p></Layout>;

  return (
    <Routes>
      <Route path="/auth/callback" element={<AuthCallback />} />
      <Route path="/" element={user ? <Dashboard /> : <Landing />} />
      <Route path="/repo/:id" element={user ? <RepoDetail /> : <Navigate to="/" />} />
      <Route path="/adhoc" element={user ? <AdhocDiff /> : <Navigate to="/" />} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}
