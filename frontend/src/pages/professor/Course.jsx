import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, download, jsonApi, multipartApi } from '../../api';
import Empty from '../../components/Empty';
import ErrorBanner from '../../components/ErrorBanner';
import Loading from '../../components/Loading';
import PageHeader from '../../components/PageHeader';
import StatusChip from '../../components/StatusChip';

const emptyForm = { title: '', description: '', deadline: '' };
const emptyMaterialForm = { title: '', type: 'FILE', externalUrl: '' };

function deadlineText(deadline) {
  return deadline ? new Date(deadline).toLocaleString() : 'No deadline';
}

export default function Course() {
  const { courseId } = useParams();
  const [course, setCourse] = useState(null);
  const [assignments, setAssignments] = useState(null);
  const [materials, setMaterials] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [materialForm, setMaterialForm] = useState(emptyMaterialForm);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState('');
  const [open, setOpen] = useState(false);

  async function load() {
    try {
      const [courses, rows, materialRows] = await Promise.all([
        api('/obs/courses?mine=1'),
        api(`/lms/courses/${courseId}/assignments`),
        api(`/lms/courses/${courseId}/materials`),
      ]);
      setCourse((courses || []).find((item) => String(item.id) === String(courseId)) || null);
      setAssignments(rows || []);
      setMaterials(materialRows || []);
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

  async function createMaterial(event) {
    event.preventDefault(); setBusy('material'); setError(null); setSuccess('');
    const formElement = event.currentTarget;
    try {
      if (materialForm.type === 'FILE') {
        const file = formElement.elements.file.files?.[0];
        const body = new FormData();
        body.append('title', materialForm.title);
        body.append('file', file);
        await multipartApi(`/lms/courses/${courseId}/materials`, body);
      } else {
        await jsonApi(`/lms/courses/${courseId}/materials`, 'POST', {
          title: materialForm.title,
          externalUrl: materialForm.externalUrl,
        });
      }
      formElement.reset();
      setMaterialForm(emptyMaterialForm);
      setSuccess('Course material added.');
      await load();
    } catch (caught) { setError(caught); } finally { setBusy(''); }
  }

  async function downloadMaterial(material) {
    setBusy(`download-${material.id}`); setError(null);
    try { await download(`/lms/materials/${material.id}/download`, material.originalName); }
    catch (caught) { setError(caught); } finally { setBusy(''); }
  }

  if (!course && assignments === null && !error) return <Loading />;
  return <>
    <PageHeader eyebrow="PROFESSOR / COURSE" title={course ? `${course.code} · ${course.name}` : 'Course'}>
      <Link className="secondary-button" to="/professor/courses">Back to courses</Link>
      <button className="primary" onClick={() => setOpen(true)}>Create assignment</button>
    </PageHeader>
    <ErrorBanner error={error} />
    {success && <div className="success-banner" role="status">{success}</div>}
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
    <section className="panel material-panel">
      <div className="section-heading"><h2>Course materials</h2><span className="muted">PDF files up to 10 MB or web links.</span></div>
      {materials === null ? <Loading /> : materials.length ? <div className="resource-list">
        {materials.map((material) => <div className="resource-row" key={material.id}>
          <div><strong>{material.title}</strong><small>{material.type === 'FILE' ? material.originalName : material.externalUrl}</small></div>
          {material.type === 'FILE'
            ? <button className="secondary-button" onClick={() => downloadMaterial(material)} disabled={busy === `download-${material.id}`}>{busy === `download-${material.id}` ? 'Downloading…' : 'Download PDF'}</button>
            : <a className="secondary-button" href={material.externalUrl} target="_blank" rel="noreferrer">Open link</a>}
        </div>)}
      </div> : <Empty>No course materials yet.</Empty>}
      <form className="form-stack material-form" onSubmit={createMaterial}>
        <h3>Add material</h3>
        <label>Title<input required maxLength={150} value={materialForm.title} onChange={(event) => setMaterialForm({ ...materialForm, title: event.target.value })} /></label>
        <label>Material type<select value={materialForm.type} onChange={(event) => setMaterialForm({ ...materialForm, type: event.target.value })}>
          <option value="FILE">PDF file</option><option value="LINK">Web link</option>
        </select></label>
        {materialForm.type === 'FILE'
          ? <label>PDF file<input required name="file" type="file" accept=".pdf,application/pdf" /></label>
          : <label>URL<input required type="url" value={materialForm.externalUrl} onChange={(event) => setMaterialForm({ ...materialForm, externalUrl: event.target.value })} /></label>}
        <small>Only PDF files are accepted. Maximum file size: 10 MB.</small>
        <button className="primary" disabled={busy === 'material'}>{busy === 'material' ? 'Saving…' : 'Add material'}</button>
      </form>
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
