import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import Empty from '../components/Empty';
import ErrorBanner from '../components/ErrorBanner';
import Loading from '../components/Loading';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/StatCard';
import StatusChip from '../components/StatusChip';
import { roleLabel } from '../lib/format';

async function assignmentsFor(courses) {
  const groups = await Promise.all(courses.map(async (course) => {
    const assignments = await api(`/lms/courses/${course.id}/assignments`);
    return (assignments || []).map((assignment) => ({
      ...assignment,
      courseCode: course.code,
      courseName: course.name,
    }));
  }));
  return groups.flat();
}

async function loadStudentDashboard() {
  const courses = await api('/lms/courses') || [];
  const assignments = await assignmentsFor(courses);
  const now = Date.now();
  const upcoming = assignments
    .filter((assignment) => assignment.status === 'Published' && Date.parse(assignment.deadline) > now)
    .sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline))
    .slice(0, 5);
  const graded = assignments.filter((assignment) => assignment.status === 'Graded');
  const grades = await Promise.all(graded.map(async (assignment) => {
    const grade = await api(`/lms/assignments/${assignment.id}/grades/me`);
    return grade ? { ...grade, ...assignment } : null;
  }));
  const unreadCount = await api('/notifications/unread-count');
  return {
    courses,
    upcoming,
    recentGrades: grades.filter(Boolean).sort((a, b) => Date.parse(b.gradedAt) - Date.parse(a.gradedAt)).slice(0, 5),
    unreadCount: unreadCount?.count ?? unreadCount?.unreadCount ?? unreadCount ?? 0,
  };
}

async function loadProfessorDashboard() {
  const courses = await api('/lms/courses') || [];
  const assignments = await assignmentsFor(courses);
  const candidates = assignments.filter((assignment) => ['Published', 'Closed'].includes(assignment.status));
  const waitingGroups = await Promise.all(candidates.map(async (assignment) => {
    const roster = await api(`/lms/assignments/${assignment.id}/roster`);
    const pending = (roster || []).filter((student) => student.submission && student.score === null);
    return pending.length ? [{ ...assignment, waitingCount: pending.length }] : [];
  }));
  const waiting = waitingGroups.flat().sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline));
  return { courses, waiting };
}

async function loadAdminDashboard() {
  const [courses, enrollments] = await Promise.all([api('/obs/courses'), api('/obs/enrollments')]);
  return { courses: courses || [], enrollments: enrollments || [] };
}

function ActionCard({ to, title, description }) {
  return <Link className="action-card" to={to}><strong>{title}</strong><span>{description}</span></Link>;
}

function dateLabel(value) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));
}

function StudentDashboard({ data }) {
  return <>
    <div className="stat-grid">
      <StatCard label="My courses" value={data.courses.length} to="/student/courses" />
      <StatCard label="Upcoming deadlines" value={data.upcoming.length} to="/student/assignments" />
      <StatCard label="Unread notifications" value={data.unreadCount} to="/student/notifications" />
    </div>
    <section className="quick-links" aria-label="Student actions">
      <ActionCard to="/student/courses" title="My courses" description="Open course materials and assignments." />
      <ActionCard to="/student/assignments" title="My assignments" description="Review deadlines and open an assignment." />
      <ActionCard to="/student/transcript" title="My transcript" description="See grades published to your transcript." />
    </section>
    <div className="dashboard-grid" style={{ marginTop: 20 }}>
      <section className="panel">
        <div className="section-heading"><h2>Upcoming deadlines</h2><Link to="/student/assignments">All assignments</Link></div>
        {data.upcoming.length ? <div className="assignment-list">{data.upcoming.map((assignment) => <Link className="assignment-row" to={`/student/assignments/${assignment.id}`} key={assignment.id}>
          <span><strong>{assignment.title}</strong><small>{assignment.courseCode} · Due {dateLabel(assignment.deadline)}</small></span><span aria-hidden="true">→</span>
        </Link>)}</div> : <Empty>No upcoming deadlines.</Empty>}
      </section>
      <section className="panel">
        <div className="section-heading"><h2>Recent grades</h2><Link to="/student/transcript">Transcript</Link></div>
        {data.recentGrades.length ? <div className="assignment-list">{data.recentGrades.map((grade) => <div className="assignment-row" key={grade.assignmentId}>
          <span><strong>{grade.title}</strong><small>{grade.courseCode} · {dateLabel(grade.gradedAt)}</small></span><strong>{grade.score}</strong>
        </div>)}</div> : <Empty>No published grades yet.</Empty>}
      </section>
    </div>
  </>;
}

function ProfessorDashboard({ data }) {
  const gradeEntry = data.waiting[0] ? `/professor/assignments/${data.waiting[0].id}/grades` : '/professor/courses';
  return <>
    <div className="stat-grid">
      <StatCard label="My courses" value={data.courses.length} to="/professor/courses" />
      <StatCard label="Assignments waiting for grading" value={data.waiting.length} to={gradeEntry} />
      <StatCard label="Submissions to review" value={data.waiting.reduce((count, assignment) => count + assignment.waitingCount, 0)} to={gradeEntry} />
    </div>
    <section className="quick-links" aria-label="Professor actions">
      <ActionCard to="/professor/courses" title="My courses" description="Open a course and manage its assignments." />
      <ActionCard to={gradeEntry} title="Grade entry" description={data.waiting.length ? 'Continue with an assignment that has submissions to review.' : 'Open your courses to find assignment grade entry.'} />
    </section>
    <div className="dashboard-grid" style={{ marginTop: 20 }}>
      <section className="panel">
        <div className="section-heading"><h2>Assignments waiting for grading</h2><Link to="/professor/courses">All courses</Link></div>
        {data.waiting.length ? <div className="assignment-list">{data.waiting.map((assignment) => <Link className="assignment-row" to={`/professor/assignments/${assignment.id}/grades`} key={assignment.id}>
          <span><strong>{assignment.title}</strong><small>{assignment.courseCode} · {assignment.waitingCount} submission(s) to review · Due {dateLabel(assignment.deadline)}</small></span><StatusChip status={assignment.status} />
        </Link>)}</div> : <Empty>No assignments are waiting for grading.</Empty>}
      </section>
      <section className="panel">
        <div className="section-heading"><h2>My courses</h2><Link to="/professor/courses">Open courses</Link></div>
        {data.courses.length ? <div className="course-list">{data.courses.slice(0, 5).map((course) => <Link className="course-row" to={`/professor/courses/${course.id}`} key={course.id}>
          <span className="course-code">{course.code}</span><span><strong>{course.name}</strong><small>Open course workspace</small></span><span aria-hidden="true">→</span>
        </Link>)}</div> : <Empty>No courses assigned to you.</Empty>}
      </section>
    </div>
  </>;
}

function AdminDashboard({ data }) {
  const pending = data.enrollments.filter((enrollment) => enrollment.status === 'PENDING');
  return <>
    <div className="stat-grid">
      <StatCard label="Courses" value={data.courses.length} to="/admin/courses" />
      <StatCard label="Enrollments" value={data.enrollments.length} to="/admin/enrollments" />
      <StatCard label="Pending enrollment requests" value={pending.length} to="/admin/enrollments" />
    </div>
    <section className="quick-links" aria-label="Administrator actions">
      <ActionCard to="/admin/courses" title="Manage courses" description="Define a course and its schedule." />
      <ActionCard to="/admin/enrollments" title="Manage enrollments" description="Enroll students and review course membership." />
    </section>
    <div className="dashboard-grid" style={{ marginTop: 20 }}>
      <section className="panel">
        <div className="section-heading"><h2>Courses</h2><Link to="/admin/courses">Manage courses</Link></div>
        {data.courses.length ? <div className="course-list">{data.courses.slice(0, 5).map((course) => <div className="course-row" key={course.id}>
          <span className="course-code">{course.code}</span><span><strong>{course.name}</strong><small>{course.professorName}</small></span>
        </div>)}</div> : <Empty>No courses defined yet.</Empty>}
      </section>
      <section className="panel">
        <div className="section-heading"><h2>Pending enrollment requests</h2><Link to="/admin/enrollments">Manage enrollments</Link></div>
        {pending.length ? <div className="member-list">{pending.slice(0, 5).map((enrollment) => <div className="member-row" key={enrollment.id}>
          <span><strong>{enrollment.studentName}</strong><small>{enrollment.courseCode} · {enrollment.courseName} · <StatusChip status={enrollment.status} /></small></span>
        </div>)}</div> : <Empty>No pending enrollment requests.</Empty>}
      </section>
    </div>
  </>;
}

export default function Home() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setData(null);
    setError(null);
    const loader = user?.role === 'STUDENT' ? loadStudentDashboard
      : user?.role === 'PROFESSOR' ? loadProfessorDashboard : loadAdminDashboard;
    loader().then((result) => { if (active) setData(result); }).catch((caught) => { if (active) setError(caught); });
    return () => { active = false; };
  }, [user?.id, user?.role]);

  return <>
    <PageHeader eyebrow={`${roleLabel[user.role].toUpperCase()} WORKSPACE`} title={`Welcome, ${user.name}`} />
    <ErrorBanner error={error} />
    {data === null && !error ? <Loading /> : null}
    {data && user.role === 'STUDENT' && <StudentDashboard data={data} />}
    {data && user.role === 'PROFESSOR' && <ProfessorDashboard data={data} />}
    {data && user.role === 'ADMIN' && <AdminDashboard data={data} />}
  </>;
}
