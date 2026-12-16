import { normalizeStatus } from '../lib/format';

export default function StatusChip({ status }) {
  return <span className={`status status-${normalizeStatus(status)}`}>{status}</span>;
}
