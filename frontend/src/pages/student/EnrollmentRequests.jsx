import { useEffect, useState } from 'react';
import { api, jsonApi } from '../../api';
import Empty from '../../components/Empty';
import ErrorBanner from '../../components/ErrorBanner';
import Loading from '../../components/Loading';
import PageHeader from '../../components/PageHeader';
import StatusChip from '../../components/StatusChip';
import { dayNames } from '../../lib/format';

function conflictMessages(error) {
  if (error?.code !== 'SCHEDULE_CONFLICT') return [];
  return error.details.map((item) => `Conflicts with ${item.conflictingCourseName} (${item.conflictingCourseCode}) — ${dayNames[item.dayOfWeek]} ${item.startTime}–${item.endTime}`);
}

export default function EnrollmentRequests() {
  const [courses, setCourses] = useState(null);
  const [enrollments, setEnrollments] = useState([]);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);

  async function load() {
    try {
      const [catalog, mine] = await Promise.all([api('/obs/courses'), api('/obs/enrollments/me')]);
      setCourses(catalog || []); setEnrollments(mine || []);
    } catch (caught) { setError(caught); }
  }
  useEffect(() => { load(); }, []);

  async function request(courseId) {
    setBusy(courseId); setError(null);
    try {
      await jsonApi('/obs/enrollments', 'POST', { courseId });
      await load();
    } catch (caught) { setError(caught); } finally { setBusy(null); }
  }

  const byCourse = new Map(enrollments.map((item) => [item.courseId, item]));
  const conflicts = conflictMessages(error);

  return <>
    <PageHeader eyebrow="STUDENT / OBS" title="Course registration" />
    <ErrorBanner error={error && !conflicts.length ? error : null} />
    {conflicts.map((message) => <div className="row-note bad" role="alert" key={message}>{message}</div>)}
    <section className="panel"><h2>Available courses</h2>
      {courses === null ? <Loading /> : courses.length ? <div className="course-list">{courses.map((course) => {
        const enrollment = byCourse.get(course.id);
        return <div className="course-row" key={course.id}>
          <span className="course-code">{course.code}</span>
          <span><strong>{course.name}</strong><small>{course.professorName || 'No professor'} · {course.schedules.map((s) => `${dayNames[s.dayOfWeek]} ${s.startTime}–${s.endTime}`).join(', ')}</small></span>
          {enrollment ? <StatusChip status={enrollment.status} /> : <button className="primary" disabled={busy !== null} onClick={() => request(course.id)}>{busy === course.id ? 'Sending…' : 'Request enrollment'}</button>}
        </div>;
      })}</div> : <Empty>No courses available.</Empty>}
    </section>
  </>;
}
