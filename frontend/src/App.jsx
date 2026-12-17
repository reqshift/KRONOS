import { Navigate, Route, Routes } from 'react-router-dom';
import { RequireAuth, useAuth } from './auth';
import Layout from './components/Layout';
import RequireRole from './components/RequireRole';
import UserMenu from './components/UserMenu';
import NotificationBell from './components/NotificationBell';
import { routes } from './routes';

function HomeRedirect() {
  const { roleHome } = useAuth();
  return <Navigate to={roleHome} replace />;
}

function Shell() {
  const { user } = useAuth();
  return <Layout user={user} topbarExtra={<><NotificationBell user={user} /><UserMenu /></>} />;
}

export default function App() {
  return <Routes>
    {routes.filter((r) => r.public).map((r) => <Route key={r.path} path={r.path} element={r.element} />)}
    <Route element={<RequireAuth><Shell /></RequireAuth>}>
      {routes.filter((r) => !r.public).map((r) => (
        <Route key={r.path} path={r.path} element={r.roles ? <RequireRole roles={r.roles}>{r.element}</RequireRole> : r.element} />
      ))}
      <Route path="*" element={<HomeRedirect />} />
    </Route>
  </Routes>;
}
