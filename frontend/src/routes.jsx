import Home from './pages/Home';
import Login from './pages/auth/Login';
import Identity from './pages/auth/Identity';
import AdminCourses from './pages/admin/Courses';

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
];
