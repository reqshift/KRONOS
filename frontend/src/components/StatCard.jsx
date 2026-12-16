import { Link } from 'react-router-dom';

export default function StatCard({ label, value, to, note }) {
  const content = <><div className="stat-label">{label}</div><div className="stat-value">{value}</div>{note && <div className="stat-note">{note}</div>}</>;
  return to ? <Link className="stat-card" to={to}>{content}</Link> : <div className="stat-card">{content}</div>;
}
