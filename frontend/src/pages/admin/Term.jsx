import { useEffect, useState } from 'react';
import { api, jsonApi } from '../../api';
import ErrorBanner from '../../components/ErrorBanner';
import Loading from '../../components/Loading';
import PageHeader from '../../components/PageHeader';
import StatusChip from '../../components/StatusChip';

export default function Term() {
  const [term, setTerm] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    try { setTerm(await api('/obs/terms/current')); } catch (caught) { setError(caught); }
  }
  useEffect(() => { load(); }, []);

  async function closeTerm() {
    if (!window.confirm(`Close ${term.name}? This creates the official transcript and cannot be undone.`)) return;
    setBusy(true); setError(null);
    try { setTerm((await jsonApi('/obs/terms/current/close', 'POST', {})).term); }
    catch (caught) { setError(caught); await load(); }
    finally { setBusy(false); }
  }

  return <>
    <PageHeader eyebrow="ADMIN / ACADEMIC TERM" title="Term management" />
    <ErrorBanner error={error} />
    <section className="panel">
      <h2>Current term</h2>
      {term ? <>
        <p><strong>{term.name}</strong> · <StatusChip status={term.status} /></p>
        {term.closedAt && <p className="muted">Closed {new Date(term.closedAt).toLocaleString()}</p>}
        {term.status === 'OPEN' && <><p>Closing the term freezes official transcript snapshots and prevents further grade changes.</p>
          <button className="primary" disabled={busy} onClick={closeTerm}>{busy ? 'Closing…' : 'Close term'}</button></>}
      </> : <Loading />}
    </section>
  </>;
}
