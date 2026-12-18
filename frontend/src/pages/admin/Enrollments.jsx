import { useEffect, useState } from 'react';
import { api, jsonApi } from '../../api';
import Empty from '../../components/Empty';
import ErrorBanner from '../../components/ErrorBanner';
import Loading from '../../components/Loading';
import PageHeader from '../../components/PageHeader';
import StatusChip from '../../components/StatusChip';
import { dayNames, fieldError } from '../../lib/format';

function conflictText(error) {
  if (error?.code !== 'SCHEDULE_CONFLICT') return null;
  return error.details?.map((detail) => `Conflicts with ${detail.conflictingCourseName} (${detail.conflictingCourseCode}) — ${dayNames[detail.dayOfWeek]} ${detail.startTime}–${detail.endTime}`);
}

export default function Enrollments() {
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [members, setMembers] = useState([]);
  const [pending, setPending] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [form, setForm] = useState({ studentId: '', courseId: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const conflicts = conflictText(error);

  async function load() {
    try {
      const [studentRows, courseRows, pendingRows] = await Promise.all([
        api('/admin/users?role=STUDENT'), api('/obs/courses'), api('/obs/enrollments?status=PENDING'),
      ]);
      setStudents(studentRows || []); setCourses(courseRows || []); setPending(pendingRows || []);
    } catch (caught) { setError(caught); }
  }

  async function processRequest(id, status) {
    setBusy(true); setError(null);
    try {
      await jsonApi(`/obs/enrollments/${id}`, 'PATCH', { status });
      await load();
      if (selectedCourse) await loadMembers(selectedCourse);
    } catch (caught) { setError(caught); } finally { setBusy(false); }
  }

  async function loadMembers(courseId) {
    if (!courseId) { setMembers([]); return; }
    try { setMembers(await api(`/obs/enrollments?courseId=${courseId}`) || []); } catch (caught) { setError(caught); }
  }

  useEffect(() => { load(); }, []);
  useEffect(() => { loadMembers(selectedCourse); }, [selectedCourse]);

  async function enroll(event) {
    event.preventDefault(); setBusy(true); setError(null);
    try {
      await jsonApi('/obs/enrollments', 'POST', { studentId: Number(form.studentId), courseId: Number(form.courseId) });
      setForm({ studentId: '', courseId: form.courseId });
      setSelectedCourse(form.courseId);
      await loadMembers(form.courseId);
    } catch (caught) { setError(caught); } finally { setBusy(false); }
  }

  return <>
    <PageHeader eyebrow="ADMIN / ENROLLMENTS" title="Enrollments" />
    <ErrorBanner error={error && !conflicts ? error : null} />
    <section className="panel" style={{ marginBottom: '1rem' }}><h2>Pending student requests</h2>
      {pending.length ? <div className="member-list">{pending.map((request) => <div className="member-row" key={request.id}>
        <span><strong>{request.studentName} · {request.courseCode} — {request.courseName}</strong>
          <small>{request.schedules.map((s) => `${dayNames[s.dayOfWeek]} ${s.startTime}–${s.endTime}`).join(', ') || 'No scheduled sessions'}</small></span>
        <span style={{ display: 'flex', gap: '8px' }}><button className="primary" disabled={busy} onClick={() => processRequest(request.id, 'APPROVED')}>Approve</button>
          <button className="secondary-button" disabled={busy} onClick={() => processRequest(request.id, 'REJECTED')}>Reject</button></span>
      </div>)}</div> : <Empty>No pending requests.</Empty>}
      {conflicts?.map((message) => <div className="row-note bad" role="alert" key={message}>{message}</div>)}
    </section>
    <div className="two-column">
      <section className="panel"><h2>Enroll student</h2>
        <form className="form-stack" onSubmit={enroll}>
          <label>Student<select required value={form.studentId} onChange={(event) => setForm({ ...form, studentId: event.target.value })}><option value="">Select a student</option>{students.map((student) => <option value={student.id} key={student.id}>{student.name} · {student.studentNo || student.email}</option>)}</select>{fieldError(error, 'studentId') && <span className="field-error">{fieldError(error, 'studentId')}</span>}</label>
          <label>Course<select required value={form.courseId} onChange={(event) => setForm({ ...form, courseId: event.target.value })}><option value="">Select a course</option>{courses.map((course) => <option value={course.id} key={course.id}>{course.code} · {course.name}</option>)}</select>{fieldError(error, 'courseId') && <span className="field-error">{fieldError(error, 'courseId')}</span>}</label>
          <button className="primary" disabled={busy}>{busy ? 'Enrolling…' : 'Enroll student'}</button>
          {conflicts?.map((message) => <div className="row-note bad" role="alert" key={message}>{message}</div>)}
        </form>
      </section>
      <section className="panel"><h2>Course enrollments</h2>
        <select value={selectedCourse} onChange={(event) => setSelectedCourse(event.target.value)}><option value="">Select a course</option>{courses.map((course) => <option value={course.id} key={course.id}>{course.code} · {course.name}</option>)}</select>
        {selectedCourse && (members === null ? <Loading /> : members.length ? <div className="member-list">{members.map((member) => <div className="member-row" key={member.id}><span><strong>{member.studentName}</strong><small>{member.studentNo || '—'} · <StatusChip status={member.status} /></small></span></div>)}</div> : <Empty>No enrollments for this course.</Empty>)}
      </section>
    </div>
  </>;
}
