import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api';
import { useAuth } from '../../auth';
import ErrorBanner from '../../components/ErrorBanner';
import Loading from '../../components/Loading';
import { roleLabel } from '../../lib/format';

/** "Kronos Identity": mock SSO account picker. The API serves it only when MOCK_SSO=true (else 404). */
export default function Identity() {
  const { ssoLogin, user, roleHome, homeOf } = useAuth();
  const navigate = useNavigate();
  const [accounts, setAccounts] = useState(null); const [error, setError] = useState(null); const [busy, setBusy] = useState('');
  useEffect(() => { api('/auth/sso/mock/accounts').then(setAccounts).catch(setError); }, []);
  useEffect(() => { if (user) navigate(roleHome, { replace: true }); }, [user, roleHome, navigate]);
  async function choose(account) { setBusy(account.email); setError(null); try { const next = await ssoLogin(account.email); navigate(homeOf(next.role)); } catch (caught) { setError(caught); } finally { setBusy(''); } }
  const groups = useMemo(() => (accounts || []).reduce((acc, account) => { (acc[account.role] ||= []).push(account); return acc; }, {}), [accounts]);
  const disabled = error?.status === 404;
  return <main className="idp-page"><div className="idp-card"><div className="shield">◇</div><div className="idp-kicker">{disabled ? 'SCHOOL SIGN-IN' : 'KRONOS IDENTITY'}</div><h1>{disabled ? 'School sign-in unavailable' : 'One account for OBS and LMS'}</h1><p>{disabled ? 'Mock school sign-in is disabled in this environment. Use password sign-in instead.' : 'Choose a demo school account to continue.'}</p>{!disabled && <ErrorBanner error={error} />}{disabled ? <Link className="idp-link" to="/login">Back to sign in</Link> : accounts === null ? <Loading /> : <div className="account-groups">{Object.keys(groups).map((role) => <section key={role}><h2>{roleLabel[role] || role}</h2>{groups[role].map((account) => <button className="account-option" key={account.email} onClick={() => choose(account)} disabled={!!busy}><span className="account-avatar">{account.name?.slice(0, 1)}</span><span><strong>{account.name}</strong><small>{account.email}</small></span><span className="account-arrow">{busy === account.email ? '…' : '→'}</span></button>)}</section>)}</div>}{!disabled && <Link className="idp-back" to="/login">Use password sign in</Link>}</div></main>;
}
