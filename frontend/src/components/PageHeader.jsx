export default function PageHeader({ eyebrow, title, children }) {
  return <div className="page-header"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1></div>{children && <div className="header-actions">{children}</div>}</div>;
}
