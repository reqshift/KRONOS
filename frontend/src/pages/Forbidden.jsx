import PageHeader from '../components/PageHeader';

export default function Forbidden() {
  return <main className="center-page">
    <section className="panel narrow">
      <PageHeader eyebrow="ACCESS DENIED" title="403 - not allowed" />
      <p className="muted">You do not have permission to view this page.</p>
    </section>
  </main>;
}
