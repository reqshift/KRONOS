import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, download } from '../../api';
import Empty from '../../components/Empty';
import ErrorBanner from '../../components/ErrorBanner';
import Loading from '../../components/Loading';
import PageHeader from '../../components/PageHeader';
import StatusChip from '../../components/StatusChip';

export default function Course() {
  const { courseId } = useParams();
  const [course, setCourse] = useState(null);
  const [assignments, setAssignments] = useState(null);
  const [materials, setMaterials] = useState(null);
  const [error, setError] = useState(null);

  async function downloadMaterial(material) {
    try { await download(`/lms/materials/${material.id}/download`, material.originalName); }
    catch (caught) { setError(caught); }
  }

  useEffect(() => {
    Promise.all([
      api('/lms/courses'),
      api(`/lms/courses/${courseId}/assignments`),
      api(`/lms/courses/${courseId}/materials`),
    ]).then(([courses, rows, materialRows]) => {
      setCourse((courses || []).find((item) => String(item.id) === String(courseId)) || null);
      setAssignments(rows || []);
      setMaterials(materialRows || []);
    }).catch(setError);
  }, [courseId]);

  if (!course && assignments === null && !error) return <Loading />;
  return <>
    <PageHeader eyebrow="STUDENT / COURSE" title={course ? `${course.code} · ${course.name}` : 'Course'}><Link className="secondary-button" to="/student/courses">Back to courses</Link></PageHeader>
    <ErrorBanner error={error} />
    <section className="panel">
      <div className="section-heading"><h2>Course materials</h2></div>
      {materials === null ? <Loading /> : materials.length ? <div className="resource-list">
        {materials.map((material) => <div className="resource-row" key={material.id}>
          <div><strong>{material.title}</strong><small>{material.type === 'FILE' ? material.originalName : material.externalUrl}</small></div>
          {material.type === 'FILE'
            ? <button className="secondary-button" onClick={() => downloadMaterial(material)}>Download PDF</button>
            : <a className="secondary-button" href={material.externalUrl} target="_blank" rel="noreferrer">Open link</a>}
        </div>)}
      </div> : <Empty>No course materials yet.</Empty>}
    </section>
    <section className="panel"><div className="section-heading"><h2>Assignments</h2></div>
      {assignments === null ? <Loading /> : assignments.length ? <div className="assignment-list">
        {assignments.map((assignment) => <Link className="assignment-row" to={`/student/assignments/${assignment.id}`} key={assignment.id}>
          <span><strong>{assignment.title}</strong><small>{new Date(assignment.deadline).toLocaleString()}</small></span><StatusChip status={assignment.status} />
        </Link>)}
      </div> : <Empty>No published assignments.</Empty>}
    </section>
  </>;
}
