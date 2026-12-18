import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import Empty from '../../components/Empty';
import ErrorBanner from '../../components/ErrorBanner';
import Loading from '../../components/Loading';
import PageHeader from '../../components/PageHeader';
import StatusChip from '../../components/StatusChip';

export default function Assignments() {
  const [assignments, setAssignments] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const courses = await api('/lms/courses') || [];
        const groups = await Promise.all(courses.map(async (course) => {
          const rows = await api(`/lms/courses/${course.id}/assignments`);
          return (rows || []).map((assignment) => ({ ...assignment, courseCode: course.code, courseName: course.name }));
        }));
        const rows = groups.flat().sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline));
        if (active) setAssignments(rows);
      } catch (caught) { if (active) setError(caught); }
    }
    load();
    return () => { active = false; };
  }, []);

  return <>
    <PageHeader eyebrow="STUDENT / LMS" title="My assignments" />
    <ErrorBanner error={error} />
    {assignments === null && !error ? <Loading /> : null}
    {assignments?.length ? <section className="panel"><div className="assignment-list">{assignments.map((assignment) => <Link className="assignment-row" to={`/student/assignments/${assignment.id}`} key={assignment.id}>
      <span><strong>{assignment.title}</strong><small>{assignment.courseCode} · {assignment.courseName} · Due {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(assignment.deadline))}</small></span><StatusChip status={assignment.status} />
    </Link>)}</div></section> : assignments && <section className="panel"><Empty>No assignments available yet.</Empty></section>}
  </>;
}
