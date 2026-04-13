const yaml = require("js-yaml");

function flatten(obj, prefix = "") {
  const out = {};
  if (!obj || typeof obj !== "object") return out;
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length > 0) {
      Object.assign(out, flatten(v, path));
    } else {
      out[path] = v;
    }
  }
  return out;
}

function diffValues(canonicalYaml, customerYaml) {
  const canonical = flatten(yaml.load(canonicalYaml) || {});
  const customer = flatten(yaml.load(customerYaml) || {});
  const allKeys = new Set([...Object.keys(canonical), ...Object.keys(customer)]);

  const added = [], removed = [], changed = [], unchanged = [];

  for (const key of allKeys) {
    const inC = key in canonical;
    const inU = key in customer;
    if (inC && !inU) {
      removed.push({ key, canonical: canonical[key] });
    } else if (!inC && inU) {
      added.push({ key, customer: customer[key] });
    } else {
      const cv = JSON.stringify(canonical[key]);
      const uv = JSON.stringify(customer[key]);
      if (cv !== uv) {
        changed.push({ key, canonical: canonical[key], customer: customer[key] });
      } else {
        unchanged.push({ key, value: canonical[key] });
      }
    }
  }

  const total = allKeys.size;
  const driftScore = total > 0 ? Math.round(((changed.length + added.length + removed.length) / total) * 100) : 0;

  // Smart warnings
  const warnings = [];
  changed.forEach(d => {
    if (d.key === "image.tag") warnings.push({ type: "version_mismatch", key: d.key, message: `Image tag mismatch: ${d.customer} vs canonical ${d.canonical}` });
    if (d.key === "timezone" && typeof d.customer === "string" && d.customer.startsWith("GMT")) warnings.push({ type: "timezone_drift", key: d.key, message: `Non-IANA timezone: ${d.customer}` });
    if (d.key.includes("password")) warnings.push({ type: "secret_diff", key: d.key, message: `Credential differs from canonical` });
  });
  removed.forEach(d => {
    if (d.key.startsWith("vaultConsul")) warnings.push({ type: "missing_config", key: d.key, message: `vaultConsul config missing in customer` });
  });

  return { added, removed, changed, unchanged, driftScore, warnings, total };
}

module.exports = { diffValues, flatten };
