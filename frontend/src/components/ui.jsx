// Small building blocks used on many pages
import { Link } from 'react-router';

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5 font-display text-[1.7rem] font-bold text-ink no-underline">
      <svg viewBox="0 0 40 40" aria-hidden="true" className="h-[34px] w-[34px] shrink-0">
        <rect width="40" height="40" rx="12" fill="#2fd8c8" />
        <path d="M7 15c3 0 3-2.5 6.5-2.5S16.5 15 20 15s3-2.5 6.5-2.5S30 15 33 15" stroke="#061229" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M7 22c3 0 3-2.5 6.5-2.5S16.5 22 20 22s3-2.5 6.5-2.5S30 22 33 22" stroke="#061229" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".55" />
        <path d="M7 29c3 0 3-2.5 6.5-2.5S16.5 29 20 29s3-2.5 6.5-2.5S30 29 33 29" stroke="#061229" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".3" />
      </svg>
      <span>Sport<span className="text-teal">Space</span></span>
    </Link>
  );
}

// Spinner + text while data is loading
export function Loading({ text = 'Loading...' }) {
  return (
    <div className="flex items-center gap-3 py-7 text-muted" role="status">
      <span className="h-[22px] w-[22px] animate-spin rounded-full border-[3px] border-line border-t-teal" />
      {text}
    </div>
  );
}

// Coloured message box. type: "error" | "success" | "info"
export function Alert({ type = 'error', children }) {
  if (!children) return null;
  const styles = {
    error: 'border-danger/40 bg-danger/10 text-[#ffb3b3]',
    success: 'border-success/40 bg-success/10 text-[#a6f3d0]',
    info: 'border-blue/40 bg-blue/10 text-[#b9d4ff]'
  };
  return (
    <div role="alert" className={'mb-4 rounded-[10px] border px-4 py-3.5 font-medium ' + styles[type]}>
      {children}
    </div>
  );
}

// Shown when a list is empty: explains what to do next
export function EmptyState({ title, text, children }) {
  return (
    <div className="rounded-2xl border-[1.5px] border-dashed border-line px-6 py-12 text-center text-muted">
      <h3 className="mb-2 text-2xl text-ink">{title}</h3>
      <p className="mb-4">{text}</p>
      {children}
    </div>
  );
}

// Photo with a coloured fallback when it can't load
export function ItemImage({ src, alt = '', className = '' }) {
  return (
    <div className={'overflow-hidden bg-gradient-to-br from-navy-700 to-navy-800 ' + className}>
      {src && (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          className="h-full w-full object-cover"
          onError={(event) => { event.currentTarget.style.visibility = 'hidden'; }}
        />
      )}
    </div>
  );
}

export function PageHeader({ title, children }) {
  return (
    <div className="pb-7 pt-14">
      <h1 className="mb-3 text-[clamp(2.6rem,6vw,4rem)]">{title}</h1>
      {children && <p className="max-w-[620px] text-lg text-muted">{children}</p>}
    </div>
  );
}
