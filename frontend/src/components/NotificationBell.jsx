import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

export default function NotificationBell({ user }) {
  const [count, setCount] = useState(0);
  const refresh = useCallback(() => {
    if (user?.role !== 'STUDENT') return;
    api('/notifications/unread-count')
      .then((result) => setCount(result.count))
      .catch(() => setCount(0));
  }, [user?.role]);

  useEffect(() => {
    refresh();
    window.addEventListener('notifications:changed', refresh);
    return () => window.removeEventListener('notifications:changed', refresh);
  }, [refresh]);

  if (user?.role !== 'STUDENT') return null;
  return <Link className="notification-link" to="/student/notifications" aria-label={`Notifications${count ? `, ${count} unread` : ''}`}>
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
      <path d="M10 21h4" />
    </svg>
    {count > 0 && <span className="notification-count">{count > 99 ? '99+' : count}</span>}
  </Link>;
}
