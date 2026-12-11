import { useEffect, useId, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, CircleAlert, ContactRound, LoaderCircle, X } from 'lucide-react';
import { colorIndex, initials } from '../utils/format.js';

export function Brand() {
  return <div className="brand"><span className="brand-mark"><ContactRound size={16} strokeWidth={1.8} /></span><span className="brand-wordmark">Connectly</span></div>;
}

export function DistributionList({ items, scale }) {
  return <ul className="distribution-list">
    {items.map(({ label, value, detail }) => <li key={label}>
      <div className="distribution-label"><strong>{label}</strong><span>{detail}</span></div>
      <div className="distribution-track" aria-hidden="true"><span style={{ width: (scale ? value / scale * 100 : 0) + '%' }} /></div>
    </li>)}
  </ul>;
}

export function Button({ variant = 'secondary', className = '', children, ...props }) {
  return <button className={'button ' + variant + ' ' + className} type="button" {...props}>{children}</button>;
}

export function Avatar({ name, photo, size = '', className = '' }) {
  const [failed, setFailed] = useState(null);
  return <span className={'avatar tone-' + colorIndex(name) + ' ' + size + ' ' + className} aria-hidden="true">
    {photo && photo !== failed ? <img src={photo} alt="" onError={() => setFailed(photo)} /> : initials(name)}
  </span>;
}

export function Badge({ children }) {
  return <span className={'badge tone-' + colorIndex(String(children))}>{children}</span>;
}

export function PageHeading({ title, children, description }) {
  return <header className="page-heading"><div><h1>{title}</h1>{description && <p>{description}</p>}</div>{children}</header>;
}

export function Empty({ title = 'Nothing here yet', description, icon: Icon = ContactRound, children }) {
  return <div className="empty"><span className="empty-icon"><Icon size={23} /></span><strong>{title}</strong>{description && <p>{description}</p>}{children}</div>;
}

export function ErrorState({ error, retry }) {
  return <div className="inline-error" role="alert"><CircleAlert size={18} /><span>{error}</span>{retry && <Button onClick={retry}>Try again</Button>}</div>;
}

export function Skeleton({ lines = 4, className = '' }) {
  return <div className={'skeleton-box ' + className} role="status" aria-label="Loading">
    {Array.from({ length: lines }, (_, n) => <span key={n} style={{ width: (n % 3 === 0 ? '72%' : n % 3 === 1 ? '94%' : '85%') }} />)}
  </div>;
}

export function Spinner() {
  return <LoaderCircle className="spinner" aria-hidden="true" size={16} />;
}

export function Modal({ title, description, children, onClose, busy = false, compact = false }) {
  const heading = useId();
  const dialog = useRef(null);
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    const node = dialog.current;
    if (!node.open) node.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { node.close(); document.body.style.overflow = previous; };
  }, []);
  return <dialog ref={dialog} className={'dialog ' + (compact ? 'compact' : '')} aria-labelledby={heading}
    onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
    onClick={event => { if (!busy && event.target === dialog.current) onClose(); }}>
    <motion.div className="dialog-inner" initial={reducedMotion ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.16, ease: 'easeOut' }}>
      <div className="dialog-head"><div><h2 id={heading}>{title}</h2>{description && <p>{description}</p>}</div>
        <button className="icon-button" onClick={onClose} disabled={busy} aria-label="Close dialog"><X size={21} /></button></div>
      {children}
    </motion.div>
  </dialog>;
}

export function Confirm({ title, description, action = 'Delete', onConfirm, onClose, busy, error }) {
  return <Modal compact title={title} description={description} busy={busy} onClose={onClose}>
    {error && <ErrorState error={error} />}
    <div className="dialog-actions"><Button disabled={busy} onClick={onClose}>Cancel</Button>
      <Button variant="danger" disabled={busy} onClick={onConfirm}>{busy && <Spinner />}{action}</Button></div>
  </Modal>;
}

export function Pager({ page, previous, next, summary }) {
  return <div className="pager"><span>{summary || 'Page ' + page}</span><div>
    <Button disabled={!previous} aria-label="Previous page" onClick={previous}><ArrowLeft size={16} /><span>Previous</span></Button>
    <Button disabled={!next} aria-label="Next page" onClick={next}><span>Next</span><ArrowRight size={16} /></Button>
  </div></div>;
}

export function Field({ label, error, children, wide }) {
  return <label className={'field ' + (wide ? 'wide' : '')}><span>{label}</span>{children}{error && <small className="field-error">{error}</small>}</label>;
}
