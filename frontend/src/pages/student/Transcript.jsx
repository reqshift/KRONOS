import { useEffect, useState } from 'react';
import { api } from '../../api';
import Empty from '../../components/Empty';
import ErrorBanner from '../../components/ErrorBanner';
import Loading from '../../components/Loading';
import PageHeader from '../../components/PageHeader';

export default function Transcript() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => { api('/obs/students/me/transcript-scenario').then(setRows).catch(setError); }, []);

  return <>
    <PageHeader eyebrow="STUDENT / OBS" title="Transcript" />
    <ErrorBanner error={error} />
    {rows === null && !error ? <Loading /> : rows?.length ? <section className="panel">
      <div className="table-wrap"><table><thead><tr><th>Course</th><th>Grade</th><th>Last updated</th></tr></thead><tbody>
        {rows.map((row) => <tr key={row.enrollmentId}>
          <td><strong>{row.courseCode}</strong><small>{row.courseName}</small></td>
          <td>{row.courseGrade === null ? 'N/A' : row.courseGrade.toFixed(2)}</td>
          <td>{row.updatedAt ? new Date(row.updatedAt).toLocaleString() : '—'}</td>
        </tr>)}
      </tbody></table></div>
    </section> : rows && <section className="panel"><Empty>No approved courses yet.</Empty></section>}
  </>;
}
