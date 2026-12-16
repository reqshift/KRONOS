import { useAuth } from '../auth';
import PageHeader from '../components/PageHeader';
import { roleLabel } from '../lib/format';

/** Role home until the dashboards (US-13) arrive. */
export default function Home() {
  const { user } = useAuth();
  return <><PageHeader eyebrow={`${roleLabel[user.role].toUpperCase()} WORKSPACE`} title={`Welcome, ${user.name}`} /><section className="panel"><p className="muted">One place for courses, enrollment, materials, assignments, grades and the transcript.</p></section></>;
}
