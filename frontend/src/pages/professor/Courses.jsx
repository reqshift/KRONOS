import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import Empty from '../../components/Empty';
import ErrorBanner from '../../components/ErrorBanner';
import Loading from '../../components/Loading';
import PageHeader from '../../components/PageHeader';

export default function Courses() {
  const [courses, setCourses] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api('/lms/courses').then((data) => setCourses(data || [])).catch(setError);
  }, []);

  return <>
    <PageHeader eyebrow="PROFESSOR / LMS" title="My courses" />
    <ErrorBanner error={error} />
    {courses === null ? <Loading /> : courses.length ? <div className="card-grid">
      {courses.map((course) => <Link className="panel course-card" to={`/professor/courses/${course.id}`} key={course.id}>
        <span className="course-code">{course.code}</span>
        <h2>{course.name}</h2>
        <p>{course.professorName}</p>
        <small>Open assignments</small>
      </Link>)}
    </div> : <section className="panel"><Empty>No courses assigned to you.</Empty></section>}
  </>;
}
