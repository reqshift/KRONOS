import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api';
import { useAuth } from '../../auth';
import ErrorBanner from '../../components/ErrorBanner';
import ThemeToggle from '../../components/ThemeToggle';
import { fieldError } from '../../lib/format';

export default function Login() {
  const { user, login, roleHome, homeOf } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [mockSsoAvailable, setMockSsoAvailable] = useState(false);
  useEffect(() => { if (user) navigate(roleHome, { replace: true }); }, [user, roleHome, navigate]);
  useEffect(() => {
    let active = true;
    api('/auth/sso/mock/accounts')
      .then(() => { if (active) setMockSsoAvailable(true); })
      .catch(() => { if (active) setMockSsoAvailable(false); });
    return () => { active = false; };
  }, []);
  async function submit(event) {
    event.preventDefault(); setError(null); setBusy(true);
    try { const next = await login(form.email, form.password); navigate(homeOf(next.role)); }
    catch (caught) { setError(caught); } finally { setBusy(false); }
  }
  return <main className="auth-page"><ThemeToggle className="floating" /><div className="auth-card panel"><div className="brand-mark">KRONOS</div><div className="eyebrow">UNIVERSITY LEARNING PLATFORM</div><h1>Welcome back</h1><p className="muted">Sign in to continue to your academic workspace.</p><ErrorBanner error={error} /><form onSubmit={submit} className="form-stack"><label>Email<input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />{fieldError(error, 'email') && <span className="field-error">{fieldError(error, 'email')}</span>}</label><label>Password<input type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />{fieldError(error, 'password') && <span className="field-error">{fieldError(error, 'password')}</span>}</label><button className="primary full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button></form>{mockSsoAvailable && <><div className="divider"><span>or</span></div><Link className="secondary-button full" to="/idp/login">Sign in with school account</Link></>}</div></main>;
}
