const API = "/api";

function getToken() {
  return localStorage.getItem("driftlens_token");
}

function setToken(token) {
  localStorage.setItem("driftlens_token", token);
}

function clearToken() {
  localStorage.removeItem("driftlens_token");
}

async function apiFetch(path, opts = {}) {
  const token = getToken();
  const res = await fetch(`${API}${path}`, {
    ...opts,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...opts.headers,
    },
  });
  if (res.status === 401) {
    clearToken();
    window.location.href = "/";
    return;
  }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "API error");
  return data;
}

export { apiFetch, getToken, setToken, clearToken };
