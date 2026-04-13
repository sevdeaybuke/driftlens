import { createContext, useContext, useState, useEffect } from "react";
import { apiFetch, getToken, setToken, clearToken } from "../utils/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getToken();
    if (!token) { setLoading(false); return; }
    apiFetch("/auth/me").then(setUser).catch(() => clearToken()).finally(() => setLoading(false));
  }, []);

  const login = () => apiFetch("/auth/github").then(d => window.location.href = d.url);
  const logout = () => { clearToken(); setUser(null); };
  const handleCallback = (token) => { setToken(token); return apiFetch("/auth/me").then(u => { setUser(u); return u; }); };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, handleCallback }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
