import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { api, jsonApi, SESSION_KEY } from './api';
import Loading from './components/Loading';

const AuthContext = createContext(null);
const homeOf = (role) => (role === 'STUDENT' ? '/student' : role === 'PROFESSOR' ? '/professor' : '/admin');

function readSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { return null; }
}

/** Session = { token, user } in localStorage. Logout is client-side only (decision 10: the JWT lives 8 h). */
export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const [session, setSession] = useState(readSession);
  const [checking, setChecking] = useState(() => Boolean(readSession()?.token));

  useEffect(() => {
    const existing = readSession();
    if (!existing?.token) return;
    let active = true;
    api('/auth/me')
      .then((user) => { if (active) setSession({ ...existing, user }); })
      .catch(() => {
        if (!active) return;
        localStorage.removeItem(SESSION_KEY);
        localStorage.removeItem('kronos.user');
        setSession(null);
      })
      .finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, []);

  function store(data) {
    const next = { token: data.token, user: data.user };
    localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    setSession(next);
    setChecking(false);
    return data.user;
  }

  const value = useMemo(() => ({
    user: checking ? null : session?.user || null,
    checking,
    roleHome: homeOf(session?.user?.role),
    homeOf,
    login: async (email, password) => store(await jsonApi('/auth/login', 'POST', { email, password })),
    ssoLogin: async (email) => store(await jsonApi('/auth/sso/mock', 'POST', { email })),
    logout: () => { localStorage.removeItem(SESSION_KEY); setSession(null); navigate('/login'); },
  }), [session, checking, navigate]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() { return useContext(AuthContext); }

export function RequireAuth({ children }) {
  const { user, checking } = useAuth();
  if (checking) return <Loading />;
  return user ? children : <Navigate to="/login" replace />;
}
