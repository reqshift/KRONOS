import { useEffect, useState } from 'react';
import { api } from '../../api';
import Empty from '../../components/Empty';
import ErrorBanner from '../../components/ErrorBanner';
import Loading from '../../components/Loading';
import PageHeader from '../../components/PageHeader';
import StatusChip from '../../components/StatusChip';

export default function OfficialTranscript() {
  const [transcript, setTranscript] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => { api('/obs/students/me/transcript').then(setTranscript).catch(setError); }, []);

  return <>
    <PageHeader eyebrow="STUDENT / OBS" title="Official transcript" />
    <ErrorBanner error={error} />
    {!transcript && !error ? <Loading /> : transcript && <>
      <section className="panel"><h2>{transcript.term.name}</h2><p><StatusChip status={transcript.term.status} />
        {transcript.term.closedAt && <small> · Closed {new Date(transcript.term.closedAt).toLocaleString()}</small>}</p>
      </section>
      {transcript.term.status === 'OPEN' ? <section className="panel"><Empty>The official transcript will be available after the term closes.</Empty></section>
        : transcript.rows.length ? <section className="panel"><div className="table-wrap"><table>
          <thead><tr><th>Course code</th><th>Course</th><th>Final grade</th><th>Finalized</th></tr></thead>
          <tbody>{transcript.rows.map((row) => <tr key={row.courseId}>
            <td><strong>{row.courseCode}</strong></td><td>{row.courseName}</td>
            <td>{row.courseGrade === null ? 'N/A' : row.courseGrade.toFixed(2)}</td>
            <td>{new Date(row.finalizedAt).toLocaleString()}</td>
          </tr>)}</tbody>
        </table></div></section> : <section className="panel"><Empty>No approved courses were included in this term.</Empty></section>}
    </>}
  </>;
}
