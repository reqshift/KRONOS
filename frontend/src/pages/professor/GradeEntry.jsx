import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, download, jsonApi } from '../../api';
import Empty from '../../components/Empty';
import ErrorBanner from '../../components/ErrorBanner';
import Loading from '../../components/Loading';
import PageHeader from '../../components/PageHeader';
import StatusChip from '../../components/StatusChip';

export default function GradeEntry() {
  const { assignmentId } = useParams();
  const [assignment, setAssignment] = useState(null);
  const [roster, setRoster] = useState(null);
  const [scores, setScores] = useState({});
  const [rowErrors, setRowErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState('');
  const [result, setResult] = useState(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [details, rows] = await Promise.all([
        api(`/lms/assignments/${assignmentId}`),
        api(`/lms/assignments/${assignmentId}/roster`),
      ]);
      setAssignment(details);
      setRoster(rows);
      setScores(Object.fromEntries(rows.map((row) => [row.studentId, row.score === null ? '' : String(row.score)])));
    } catch (caught) { setError(caught); }
  }, [assignmentId]);

  useEffect(() => { load(); }, [load]);

  async function saveGrades() {
    setBusy('save'); setError(null); setRowErrors({}); setResult(null);
    const payloadRows = roster.filter((row) => scores[row.studentId] !== '').map((row) => ({
      studentId: row.studentId,
      score: Number(scores[row.studentId]),
    }));
    try {
      await jsonApi(`/lms/assignments/${assignmentId}/grades`, 'PUT', { grades: payloadRows });
      await load();
      setResult('Grades saved. They will appear on the transcript only after you publish them.');
    } catch (caught) {
      setError(caught);
      const nextErrors = {};
      for (const detail of caught.details || []) {
        const index = detail.field?.match(/^grades\[(\d+)\]/)?.[1];
        const row = index === undefined ? null : payloadRows[Number(index)];
        if (row) nextErrors[row.studentId] = detail.message;
      }
      setRowErrors(nextErrors);
    } finally { setBusy(''); }
  }

  async function publishGrades() {
    setBusy('publish'); setError(null); setResult(null);
    try {
      const published = await jsonApi(`/lms/assignments/${assignmentId}/publish-grades`, 'POST', {});
      await load();
      setResult(`Grades published. ${published.zeroed} student(s) without a submission received 0; the transcript was updated.`);
    } catch (caught) { setError(caught); } finally { setBusy(''); }
  }

  if (roster === null && !error) return <Loading />;
  return <>
    <PageHeader eyebrow="PROFESSOR / GRADING" title={assignment?.title || 'Grade assignment'}>
      {assignment && <><StatusChip status={assignment.status} /><Link className="secondary-button" to={`/professor/courses/${assignment.courseId}`}>Back to course</Link></>}
      {assignment && ['Published', 'Closed'].includes(assignment.status) && <button className="primary" onClick={publishGrades} disabled={busy !== ''}>{busy === 'publish' ? 'Publishing…' : 'Publish grades'}</button>}
    </PageHeader>
    <ErrorBanner error={error} />
    {result && <div className="success-banner" role="status">{result}</div>}
    {roster?.length ? <section className="panel">
      <div className="section-heading"><h2>Students</h2><span className="muted">Leave a score blank to skip it. Saving does not publish grades.</span></div>
      <div className="table-wrap"><table className="stack-table"><thead><tr><th>Student</th><th>Submission</th><th>Score</th></tr></thead><tbody>
        {roster.map((row) => <tr key={row.studentId} className={rowErrors[row.studentId] ? 'invalid-row' : ''}>
          <td data-label="Student"><strong>{row.name}</strong><small>{row.studentNo || `ID ${row.studentId}`}</small></td>
          <td data-label="Submission">{row.submission ? <><strong>{row.submission.originalName}</strong><small>{new Date(row.submission.submittedAt).toLocaleString()}</small><button className="secondary-button small-button" onClick={() => download(`/lms/submissions/${row.submission.id}/download`, row.submission.originalName).catch(setError)}>Download PDF</button></> : 'No submission'}</td>
          <td data-label="Score"><div>
            <input className="score-input" type="number" min="0" max="100" step="1" aria-label={`Score for ${row.name}`}
              disabled={assignment?.status === 'Graded'} value={scores[row.studentId] ?? ''}
              onChange={(event) => { setScores({ ...scores, [row.studentId]: event.target.value }); setRowErrors({ ...rowErrors, [row.studentId]: null }); }} />
            {rowErrors[row.studentId] && <small className="field-error">{rowErrors[row.studentId]}</small>}
          </div></td>
        </tr>)}
      </tbody></table></div>
      {assignment && ['Published', 'Closed'].includes(assignment.status) && <div className="modal-actions"><button className="secondary-button" onClick={saveGrades} disabled={busy !== ''}>{busy === 'save' ? 'Saving…' : 'Save grades'}</button></div>}
    </section> : roster && <section className="panel"><Empty>No approved students are enrolled in this course.</Empty></section>}
  </>;
}
