import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../api';
import Empty from '../../components/Empty';
import ErrorBanner from '../../components/ErrorBanner';
import Loading from '../../components/Loading';
import PageHeader from '../../components/PageHeader';
import StatusChip from '../../components/StatusChip';

export default function Course() {
  const { courseId } = useParams();
  const [course, setCourse] = useState(null);
  const [assignments, setAssignments] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    Promise.all([api('/lms/courses'), api(`/lms/courses/${courseId}/assignments`)]).then(([courses, rows]) => {
      setCourse((courses || []).find((item) => String(item.id) === String(courseId)) || null);
      setAssignments(rows || []);
    }).catch(setError);
  }, [courseId]);

  if (!course && assignments === null && !error) return <Loading />;
  return <>
    <PageHeader eyebrow="STUDENT / COURSE" title={course ? `${course.code} · ${course.name}` : 'Course'}><Link className="secondary-button" to="/student/courses">Back to courses</Link></PageHeader>
    <ErrorBanner error={error} />
    <section className="panel"><div className="section-heading"><h2>Assignments</h2></div>
      {assignments === null ? <Loading /> : assignments.length ? <div className="assignment-list">
        {assignments.map((assignment) => <Link className="assignment-row" to={`/student/assignments/${assignment.id}`} key={assignment.id}>
          <span><strong>{assignment.title}</strong><small>{new Date(assignment.deadline).toLocaleString()}</small></span><StatusChip status={assignment.status} />
        </Link>)}
      </div> : <Empty>No published assignments.</Empty>}
    </section>
  </>;
}
