import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, multipartApi } from '../../api';
import ErrorBanner from '../../components/ErrorBanner';
import Loading from '../../components/Loading';
import PageHeader from '../../components/PageHeader';
import StatusChip from '../../components/StatusChip';

export default function Assignment() {
  const { assignmentId } = useParams();
  const [assignment, setAssignment] = useState(null);
  const [grade, setGrade] = useState(null);
  const [submission, setSubmission] = useState(null);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      api(`/lms/assignments/${assignmentId}`),
      api(`/lms/assignments/${assignmentId}/submissions/me`),
    ]).then(async ([row, ownSubmission]) => {
      if (!active) return;
      setAssignment(row);
      setSubmission(ownSubmission);
      if (row.status === 'Graded') {
        const ownGrade = await api(`/lms/assignments/${assignmentId}/grades/me`);
        if (active) setGrade(ownGrade);
      }
    }).catch((caught) => { if (active) setError(caught); });
    return () => { active = false; };
  }, [assignmentId]);

  async function submitFile(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    if (!file) return;
    setBusy(true);
    setError(null);
    setResult('');
    try {
      const form = new FormData();
      form.append('file', file);
      const saved = await multipartApi(`/lms/assignments/${assignmentId}/submissions`, form);
      setSubmission(saved);
      setFile(null);
      formElement.reset();
      setResult('Your PDF was submitted successfully.');
    } catch (caught) { setError(caught); }
    finally { setBusy(false); }
  }

  if (!assignment && !error) return <Loading />;
  return <>
    <PageHeader eyebrow="STUDENT / ASSIGNMENT" title={assignment?.title || 'Assignment'}>
      {assignment && <Link className="secondary-button" to={`/student/courses/${assignment.courseId}`}>Back to course</Link>}
    </PageHeader>
    <ErrorBanner error={error} />
    {assignment && <section className="panel assignment-detail">
      <div className="detail-top"><StatusChip status={assignment.status} /><span className="deadline">{new Date(assignment.deadline).toLocaleString()}</span></div>
      <p className="description">{assignment.description || 'No description provided.'}</p>
      {assignment.status === 'Published' && <div className="submission-box">
        <strong>{submission ? 'Your submission' : 'Submit your assignment'}</strong>
        {submission && <small>{submission.originalName} · Submitted {new Date(submission.submittedAt).toLocaleString()}</small>}
        <form className="upload-form" onSubmit={submitFile}>
          <label htmlFor="assignment-pdf">PDF file (maximum 10 MB){submission ? ' · submitting again replaces your file' : ''}</label>
          <input id="assignment-pdf" type="file" accept="application/pdf,.pdf" onChange={(event) => setFile(event.target.files?.[0] || null)} required />
          <button className="primary" type="submit" disabled={busy || !file}>{busy ? 'Submitting…' : submission ? 'Replace submission' : 'Submit PDF'}</button>
        </form>
        {result && <small role="status">{result}</small>}
      </div>}
      {assignment.status === 'Graded' && grade && <div className="grade-display"><small>Your published grade</small><span>{grade.score}</span><small>/ 100</small></div>}
    </section>}
  </>;
}
