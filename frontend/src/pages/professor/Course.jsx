import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, jsonApi } from '../../api';
import Empty from '../../components/Empty';
import ErrorBanner from '../../components/ErrorBanner';
import Loading from '../../components/Loading';
import PageHeader from '../../components/PageHeader';
import StatusChip from '../../components/StatusChip';

const emptyForm = { title: '', description: '', deadline: '' };

function deadlineText(deadline) {
  return deadline ? new Date(deadline).toLocaleString() : 'No deadline';
}

export default function Course() {
  const { courseId } = useParams();
  const [course, setCourse] = useState(null);
  const [assignments, setAssignments] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState('');
  const [open, setOpen] = useState(false);

  async function load() {
    try {
      const [courses, rows] = await Promise.all([api('/obs/courses?mine=1'), api(`/lms/courses/${courseId}/assignments`)]);
      setCourse((courses || []).find((item) => String(item.id) === String(courseId)) || null);
      setAssignments(rows || []);
    } catch (caught) { setError(caught); }
  }

  useEffect(() => { load(); }, [courseId]);

  async function create(event) {
    event.preventDefault(); setBusy('create'); setError(null);
    try {
      await jsonApi(`/lms/courses/${courseId}/assignments`, 'POST', {
        title: form.title,
        description: form.description,
        deadline: new Date(form.deadline).toISOString(),
      });
      setForm(emptyForm); setOpen(false); await load();
    } catch (caught) { setError(caught); } finally { setBusy(''); }
  }

  async function publish(id) {
    setBusy(`publish-${id}`); setError(null);
    try { await jsonApi(`/lms/assignments/${id}/status`, 'PATCH', { status: 'Published' }); await load(); }
    catch (caught) { setError(caught); } finally { setBusy(''); }
  }

  if (!course && assignments === null && !error) return <Loading />;
  return <>
    <PageHeader eyebrow="PROFESSOR / COURSE" title={course ? `${course.code} · ${course.name}` : 'Course'}>
      <Link className="secondary-button" to="/professor/courses">Back to courses</Link>
      <button className="primary" onClick={() => setOpen(true)}>Create assignment</button>
    </PageHeader>
    <ErrorBanner error={error} />
    <section className="panel">
      <div className="section-heading"><h2>Assignments</h2><span className="muted">Drafts are visible here.</span></div>
      {assignments === null ? <Loading /> : assignments.length ? <div className="assignment-list">
        {assignments.map((assignment) => <div className="assignment-row" key={assignment.id}>
          <span><strong>{assignment.title}</strong><small>{deadlineText(assignment.deadline)}</small></span>
          <StatusChip status={assignment.status} />
          {['Published', 'Closed', 'Graded'].includes(assignment.status) && <Link className="secondary-button" to={`/professor/assignments/${assignment.id}/grades`}>{assignment.status === 'Graded' ? 'View grades' : 'Enter grades'}</Link>}
          {assignment.status === 'Draft' && <button className="primary small-button" onClick={() => publish(assignment.id)} disabled={busy === `publish-${assignment.id}`}>
            {busy === `publish-${assignment.id}` ? 'Publishing…' : 'Publish'}
          </button>}
        </div>)}
      </div> : <Empty>No assignments yet.</Empty>}
    </section>
    {open && <div className="modal-backdrop" role="presentation"><section className="modal panel" role="dialog" aria-modal="true" aria-labelledby="create-assignment-title">
      <div className="section-heading"><h2 id="create-assignment-title">Create assignment</h2><button className="icon-button" onClick={() => setOpen(false)} aria-label="Close">×</button></div>
      <form className="form-stack" onSubmit={create}>
        <label>Title<input required maxLength={150} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
        <label>Description<textarea rows="4" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
        <label>Deadline<input required type="datetime-local" value={form.deadline} onChange={(event) => setForm({ ...form, deadline: event.target.value })} /></label>
        <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setOpen(false)}>Cancel</button><button className="primary" disabled={busy === 'create'}>{busy === 'create' ? 'Creating…' : 'Create draft'}</button></div>
      </form>
    </section></div>}
  </>;
}
