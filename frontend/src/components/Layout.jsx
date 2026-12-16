import { Link, Outlet } from 'react-router-dom';
import { routes } from '../routes';
import ThemeToggle from './ThemeToggle';

/** Top bar + role-based side menu. The menu is built from the `menu` field of src/routes.jsx. */
export default function Layout({ user = null, topbarExtra = null }) {
  const menu = routes
    .filter((route) => route.menu && (!route.menu.role || route.menu.role === user?.role))
    .sort((a, b) => a.menu.order - b.menu.order);
  return <div className="app-shell">
    <header className="topbar"><Link to="/" className="logo">KRONOS</Link><div className="topbar-right"><ThemeToggle />{topbarExtra}</div></header>
    <div className="shell-body">
      <aside className="sidebar"><div className="sidebar-caption">WORKSPACE</div>{menu.map((route) => <Link key={route.path} to={route.path} className="side-link">{route.menu.label}</Link>)}</aside>
      <main className="content"><Outlet /></main>
    </div>
  </div>;
}
