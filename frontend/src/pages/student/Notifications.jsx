import { useCallback, useEffect, useState } from 'react';
import { api, jsonApi } from '../../api';
import Empty from '../../components/Empty';
import ErrorBanner from '../../components/ErrorBanner';
import Loading from '../../components/Loading';
import PageHeader from '../../components/PageHeader';

export default function Notifications() {
  const [notifications, setNotifications] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setNotifications(await api('/notifications'));
    } catch (caught) { setError(caught); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function markRead(id) {
    try {
      await jsonApi(`/notifications/${id}/read`, 'PATCH', { isRead: true });
      setNotifications((rows) => rows.map((row) => row.id === id ? { ...row, isRead: true } : row));
      window.dispatchEvent(new Event('notifications:changed'));
    } catch (caught) { setError(caught); }
  }

  return <>
    <PageHeader eyebrow="STUDENT" title="Notifications" />
    <ErrorBanner error={error} />
    <section className="panel">
      {notifications === null ? <Loading /> : notifications.length ? <div className="notification-list">
        {notifications.map((item) => <article className={`notification-row${item.isRead ? ' read' : ''}`} key={item.id}>
          <span className="notification-dot" aria-hidden="true" />
          <div><strong>{item.message}</strong><small>{new Date(item.createdAt).toLocaleString()}</small></div>
          {!item.isRead && <button className="text-button" onClick={() => markRead(item.id)}>Mark as read</button>}
        </article>)}
      </div> : <Empty>No notifications yet.</Empty>}
    </section>
  </>;
}
