import { useEffect, useState } from 'react';
import { api, jsonApi } from '../../api';
import Empty from '../../components/Empty';
import ErrorBanner from '../../components/ErrorBanner';
import Loading from '../../components/Loading';
import PageHeader from '../../components/PageHeader';
import { dayNames, dayOptions, fieldError } from '../../lib/format';

const newSession = () => ({ dayOfWeek: '1', startTime: '09:00', endTime: '10:00' });
const emptyForm = () => ({ code: '', name: '', professorId: '', schedules: [newSession()] });

/** US-03: the admin defines a course with one or more weekly sessions. */
export default function Courses() {
  const [courses, setCourses] = useState(null);
  const [professors, setProfessors] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const [c, p] = await Promise.all([api('/obs/courses'), api('/admin/users?role=PROFESSOR')]);
      setCourses(c || []); setProfessors(p || []);
    } catch (e) { setError(e); }
  }
  useEffect(() => { load(); }, []);

  function updateSession(index, key, value) {
    setForm({ ...form, schedules: form.schedules.map((s, i) => (i === index ? { ...s, [key]: value } : s)) });
  }

  async function submit(e) {
    e.preventDefault(); setError(null); setBusy(true);
    try {
      await jsonApi('/obs/courses', 'POST', {
        ...form,
        professorId: Number(form.professorId),
        schedules: form.schedules.map((s) => ({ ...s, dayOfWeek: Number(s.dayOfWeek) })),
      });
      setForm(emptyForm()); await load();
    } catch (caught) { setError(caught); } finally { setBusy(false); }
  }

  return <><PageHeader eyebrow="ADMIN / COURSES" title="Course catalogue" /><ErrorBanner error={error} />
    <div className="admin-course-layout">
      <section className="panel"><div className="section-heading"><h2>Courses</h2></div>
        {courses === null ? <Loading /> : courses.length
          ? <div className="course-list">{courses.map((c) => <div className="course-row" key={c.id}><span className="course-code">{c.code}</span><span><strong>{c.name}</strong><small>{c.professorName || 'No professor'} · {c.schedules.map((s) => `${dayNames[s.dayOfWeek]} ${s.startTime}–${s.endTime}`).join(', ')}</small></span></div>)}</div>
          : <Empty>No courses yet.</Empty>}
      </section>
      <section className="panel"><h2>Create course</h2>
        <form className="form-stack" onSubmit={submit}>
          <label>Course code<input required maxLength={30} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />{fieldError(error, 'code') && <span className="field-error">{fieldError(error, 'code')}</span>}</label>
          <label>Course name<input required maxLength={150} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />{fieldError(error, 'name') && <span className="field-error">{fieldError(error, 'name')}</span>}</label>
          <label>Professor<select required value={form.professorId} onChange={(e) => setForm({ ...form, professorId: e.target.value })}><option value="">Select a professor</option>{professors.map((p) => <option value={p.id} key={p.id}>{p.name} · {p.email}</option>)}</select>{fieldError(error, 'professorId') && <span className="field-error">{fieldError(error, 'professorId')}</span>}</label>
          <div className="schedule-editor">
            <div className="section-heading"><h3>Weekly sessions</h3><button type="button" className="text-button" onClick={() => setForm({ ...form, schedules: [...form.schedules, newSession()] })}>+ Add session</button></div>
            {form.schedules.map((s, i) => <div key={i}><div className="schedule-row">
              <select value={s.dayOfWeek} onChange={(e) => updateSession(i, 'dayOfWeek', e.target.value)}>{dayOptions.map((d) => <option value={d} key={d}>{dayNames[d]}</option>)}</select>
              <input type="time" value={s.startTime} onChange={(e) => updateSession(i, 'startTime', e.target.value)} /><span>to</span>
              <input type="time" value={s.endTime} onChange={(e) => updateSession(i, 'endTime', e.target.value)} />
              {form.schedules.length > 1 && <button type="button" className="icon-button" aria-label="Remove session" onClick={() => setForm({ ...form, schedules: form.schedules.filter((_, j) => i !== j) })}>×</button>}
            </div>{fieldError(error, `schedules[${i}].endTime`) && <span className="field-error">{fieldError(error, `schedules[${i}].endTime`)}</span>}</div>)}
            {fieldError(error, 'schedules') && <span className="field-error">{fieldError(error, 'schedules')}</span>}
          </div>
          <button className="primary" disabled={busy}>{busy ? 'Creating…' : 'Create course'}</button>
        </form>
      </section>
    </div></>;
}
