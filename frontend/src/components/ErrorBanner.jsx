import { useEffect, useRef } from 'react';
import { errorText } from '../lib/format';

/** Shows an API error and scrolls it into view (on a phone the banner may be off screen). */
export default function ErrorBanner({ error, children }) {
  const ref = useRef(null);
  useEffect(() => { if (error && ref.current) ref.current.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, [error]);
  if (!error) return null;
  return <div className="error-banner" role="alert" ref={ref}><strong>{errorText(error)}</strong>{children}</div>;
}
