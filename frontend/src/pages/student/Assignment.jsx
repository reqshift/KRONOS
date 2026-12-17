import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../api';
import ErrorBanner from '../../components/ErrorBanner';
import Loading from '../../components/Loading';
import PageHeader from '../../components/PageHeader';
import StatusChip from '../../components/StatusChip';

export default function Assignment() {
  const { assignmentId } = useParams();
  const [assignment, setAssignment] = useState(null);
  const [grade, setGrade] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    api(`/lms/assignments/${assignmentId}`).then(async (row) => {
      if (!active) return;
      setAssignment(row);
      if (row.status === 'Graded') {
        const ownGrade = await api(`/lms/assignments/${assignmentId}/grades/me`);
        if (active) setGrade(ownGrade);
      }
    }).catch((caught) => { if (active) setError(caught); });
    return () => { active = false; };
  }, [assignmentId]);

  if (!assignment && !error) return <Loading />;
  return <>
    <PageHeader eyebrow="STUDENT / ASSIGNMENT" title={assignment?.title || 'Assignment'}>
      {assignment && <Link className="secondary-button" to={`/student/courses/${assignment.courseId}`}>Back to course</Link>}
    </PageHeader>
    <ErrorBanner error={error} />
    {assignment && <section className="panel assignment-detail">
      <div className="detail-top"><StatusChip status={assignment.status} /><span className="deadline">{new Date(assignment.deadline).toLocaleString()}</span></div>
      <p className="description">{assignment.description || 'No description provided.'}</p>
      {assignment.status === 'Graded' && grade && <div className="grade-display"><small>Your published grade</small><span>{grade.score}</span><small>/ 100</small></div>}
    </section>}
  </>;
}
