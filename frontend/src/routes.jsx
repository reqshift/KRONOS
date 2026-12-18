import Home from './pages/Home';
import Login from './pages/auth/Login';
import Identity from './pages/auth/Identity';
import AdminCourses from './pages/admin/Courses';
import AdminEnrollments from './pages/admin/Enrollments';
import AdminTerm from './pages/admin/Term';
import ProfessorCourses from './pages/professor/Courses';
import ProfessorCourse from './pages/professor/Course';
import StudentCourses from './pages/student/Courses';
import StudentEnrollmentRequests from './pages/student/EnrollmentRequests';
import StudentCourse from './pages/student/Course';
import StudentAssignments from './pages/student/Assignments';
import StudentAssignment from './pages/student/Assignment';
import StudentNotifications from './pages/student/Notifications';
import StudentTranscript from './pages/student/Transcript';
import StudentOfficialTranscript from './pages/student/OfficialTranscript';
import ProfessorGradeEntry from './pages/professor/GradeEntry';

/**
 * Every page is one entry: { path, element, public?, roles?, menu?: { role?, label, order } }.
 * `public` pages render without a session; all others need a signed-in user.
 * `roles` limits who may open the page; `menu` puts it in the side menu (for that role).
 * Stories add their pages here.
 */
export const routes = [
  { path: '/login', element: <Login />, public: true },
  { path: '/idp/login', element: <Identity />, public: true },
  { path: '/student', element: <Home />, roles: ['STUDENT'], menu: { role: 'STUDENT', label: 'Overview', order: 1 } },
  { path: '/professor', element: <Home />, roles: ['PROFESSOR'], menu: { role: 'PROFESSOR', label: 'Overview', order: 1 } },
  { path: '/admin', element: <Home />, roles: ['ADMIN'], menu: { role: 'ADMIN', label: 'Overview', order: 1 } },
  { path: '/admin/courses', element: <AdminCourses />, roles: ['ADMIN'], menu: { role: 'ADMIN', label: 'Courses', order: 2 } },
  { path: '/admin/enrollments', element: <AdminEnrollments />, roles: ['ADMIN'], menu: { role: 'ADMIN', label: 'Enrollments', order: 3 } },
  { path: '/admin/term', element: <AdminTerm />, roles: ['ADMIN'], menu: { role: 'ADMIN', label: 'Term management', order: 4 } },
  { path: '/professor/courses', element: <ProfessorCourses />, roles: ['PROFESSOR'], menu: { role: 'PROFESSOR', label: 'My courses', order: 2 } },
  { path: '/professor/courses/:courseId', element: <ProfessorCourse />, roles: ['PROFESSOR'] },
  { path: '/professor/assignments/:assignmentId/grades', element: <ProfessorGradeEntry />, roles: ['PROFESSOR'] },
  { path: '/student/courses', element: <StudentCourses />, roles: ['STUDENT'], menu: { role: 'STUDENT', label: 'My courses', order: 2 } },
  { path: '/student/enrollments', element: <StudentEnrollmentRequests />, roles: ['STUDENT'], menu: { role: 'STUDENT', label: 'Course registration', order: 3 } },
  { path: '/student/courses/:courseId', element: <StudentCourse />, roles: ['STUDENT'] },
  { path: '/student/assignments/:assignmentId', element: <StudentAssignment />, roles: ['STUDENT'] },
  { path: '/student/assignments', element: <StudentAssignments />, roles: ['STUDENT'], menu: { role: 'STUDENT', label: 'My assignments', order: 4 } },
  { path: '/student/notifications', element: <StudentNotifications />, roles: ['STUDENT'], menu: { role: 'STUDENT', label: 'Notifications', order: 5 } },
  { path: '/student/transcript', element: <StudentTranscript />, roles: ['STUDENT'], menu: { role: 'STUDENT', label: 'Transcript', order: 6 } },
  { path: '/student/official-transcript', element: <StudentOfficialTranscript />, roles: ['STUDENT'], menu: { role: 'STUDENT', label: 'Official transcript', order: 7 } },
];
