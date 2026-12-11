import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, Download, Ellipsis, Grid2X2, List, Mail, Pencil, Phone, Plus, Search, Star, Trash2, Upload } from 'lucide-react';
import { Avatar, Badge, Button, Confirm, Empty, ErrorState, Field, Modal, PageHeading, Pager, Skeleton, Spinner } from '../components/common.jsx';
import { useApp } from '../context/Providers.jsx';
import { useDebounced, useResource } from '../utils/hooks.js';
import { api, downloadContacts, messageFor } from '../services/api.js';
import { birthdayLabel, dateLabel, number, phoneLabel, timeLabel } from '../utils/format.js';

const initials = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

function StarButton({ contact, toggle, busy }) {
  const label = contact.is_favourite ? 'Remove favourite' : 'Mark as favourite';
  return <button className={'icon-button star-button ' + (contact.is_favourite ? 'starred' : '')} title={label} aria-label={label + ': ' + contact.name} aria-pressed={Boolean(contact.is_favourite)} disabled={busy} onClick={() => toggle(contact)}><Star size={19} fill={contact.is_favourite ? 'currentColor' : 'none'} /></button>;
}

function ActionMenu({ contact, edit, remove }) {
  const details = useRef(null);
  const [position, setPosition] = useState(null);

  useEffect(() => {
    if (!position) return;
    const close = () => { if (details.current) details.current.open = false; };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [position]);

  const placeMenu = event => {
    const node = event.currentTarget;
    if (!node.open) { setPosition(null); return; }
    const anchor = node.querySelector('summary').getBoundingClientRect();
    const menu = node.querySelector('.popover');
    const gutter = 8;
    const left = Math.max(gutter, Math.min(anchor.right - menu.offsetWidth, window.innerWidth - menu.offsetWidth - gutter));
    const below = anchor.bottom + 5;
    const top = below + menu.offsetHeight + gutter <= window.innerHeight ? below : Math.max(gutter, anchor.top - menu.offsetHeight - 5);
    setPosition({ left, top });
  };

  return <details className="row-menu" ref={details} onToggle={placeMenu}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false; }}
    onKeyDown={event => { if (event.key === 'Escape') { event.currentTarget.open = false; event.currentTarget.querySelector('summary').focus(); } }}>
    <summary className="icon-button" aria-label={'Actions for ' + contact.name}><Ellipsis size={20} /></summary>
    <div className="popover" style={position || undefined}><Link className="popover-row" to={'/contacts/' + contact.contact_id}><List size={16} /> View details</Link>
      <button className="popover-row" onClick={event => { event.currentTarget.closest('details').open = false; edit(contact); }}><Pencil size={16} /> Edit contact</button>
      <button className="popover-row danger-text" onClick={event => { event.currentTarget.closest('details').open = false; remove(contact); }}><Trash2 size={16} /> Delete contact</button></div>
  </details>;
}

function ImportDialog({ onClose }) {
  const { refresh, toast } = useApp();
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async event => {
    event.preventDefault();
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { setError('Choose a CSV file up to 2 MB.'); return; }
    setBusy(true);
    setError('');
    const body = new FormData();
    body.append('file', file);
    try {
      const { data } = await api.post('/contacts/import', body);
      refresh(); toast(number(data.data.imported) + ' contacts imported.'); onClose();
    } catch (failure) {
      setError(messageFor(failure));
    } finally {
      setBusy(false);
    }
  };
  return <Modal compact title="Import contacts" description="Use a UTF-8 CSV file with up to 1,000 contacts and existing category names." onClose={onClose} busy={busy}>
    <form onSubmit={submit}>
      {error && <ErrorState error={error} />}
      <Field label="CSV file"><input type="file" accept=".csv,text/csv" onChange={event => setFile(event.target.files[0])} required /></Field>
      <p className="csv-help">Required headers</p><code className="csv-example">name,phone,email,address,category,birthday,is_favourite</code>
      <div className="dialog-actions"><Button onClick={onClose} disabled={busy}>Cancel</Button><Button type="submit" variant="primary" disabled={!file || busy}>{busy ? <Spinner /> : <Upload size={16} />} Import contacts</Button></div>
    </form>
  </Modal>;
}

function useContactActions() {
  const { toast, refresh } = useApp();
  const [busyId, setBusyId] = useState(null);
  const toggle = async contact => {
    setBusyId(contact.contact_id);
    try {
      const { data } = await api.patch('/contacts/' + contact.contact_id + '/favorite');
      toast(data.data.is_favourite ? 'Added to favourites.' : 'Removed from favourites.');
      refresh();
    } catch (failure) {
      toast(messageFor(failure), true);
    } finally {
      setBusyId(null);
    }
  };
  return { toggle, busyId };
}

function DeleteDialog({ target, onClose, onDeleted }) {
  const { toast, refresh } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const count = Array.isArray(target) ? target.length : 1;
  const run = async () => {
    setBusy(true); setError('');
    try {
      if (Array.isArray(target)) await api.post('/contacts/bulk-delete', { ids: target });
      else await api.delete('/contacts/' + target.contact_id);
      refresh();
      toast(count === 1 ? 'Contact deleted.' : count + ' contacts deleted.');
      onDeleted();
    } catch (failure) {
      setError(messageFor(failure));
    } finally {
      setBusy(false);
    }
  };
  return <Confirm title={count === 1 ? 'Delete contact?' : 'Delete ' + count + ' contacts?'}
    description={Array.isArray(target) ? 'The selected contacts will be removed from your address book.' : target.name + ' will be removed from your address book.'}
    onConfirm={run} error={error} busy={busy} onClose={onClose} />;
}

export function Contacts({ favorites = false }) {
  const { editContact } = useOutletContext();
  const { toast, contactView: view, setContactView: setView } = useApp();
  const [url, setUrl] = useSearchParams();
  const search = url.get('q') || '';
  const debounced = useDebounced(search);
  const category = url.get('category') || '';
  const initialParam = url.get('initial')?.toUpperCase();
  const initial = initials.includes(initialParam) ? initialParam : '';
  const sort = url.get('sort') || 'name';
  const filter = favorites ? 'true' : url.get('favourite') || '';
  const hasFilters = Boolean(search || category || initial || (filter && !favorites));
  const page = Number(url.get('page')) || 1;
  const [selected, setSelected] = useState([]);
  const [target, setTarget] = useState(null);
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const { toggle, busyId } = useContactActions();
  const categories = useResource('/categories');
  const params = new URLSearchParams({ search: debounced, sort, page: String(page), limit: '12' });
  if (category) params.set('category', category);
  if (initial) params.set('initial', initial);
  if (filter) params.set('favourite', filter);
  const contacts = useResource('/contacts?' + params);
  const rows = contacts.data || [];
  const total = contacts.meta?.total || 0;
  const maxPage = Math.max(1, Math.ceil(total / 12));
  const change = (key, value, replace = false) => {
    const next = new URLSearchParams(url);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.delete('page');
    setSelected([]);
    setUrl(next, { replace });
  };
  useEffect(() => {
    if (contacts.meta && page > maxPage) {
      const next = new URLSearchParams(url);
      next.set('page', String(maxPage));
      setUrl(next, { replace: true });
    }
  }, [contacts.meta, maxPage, page, setUrl, url]);

  const selection = selected.filter(id => rows.some(contact => contact.contact_id === id));
  const select = id => setSelected(previous => previous.includes(id) ? previous.filter(value => value !== id) : [...previous, id]);
  const chooseAll = () => setSelected(selection.length === rows.length ? [] : rows.map(row => row.contact_id));
  const exportCsv = async () => {
    setExporting(true);
    try { await downloadContacts(); toast('Contacts exported.'); }
    catch (error) { toast(messageFor(error), true); }
    finally { setExporting(false); }
  };
  const controls = contact => <><StarButton contact={contact} toggle={toggle} busy={busyId !== null} /><ActionMenu contact={contact} edit={editContact} remove={setTarget} /></>;

  return <>
    <PageHeading title={favorites ? 'Favourites' : 'Contact directory'}
      description={favorites ? 'Your starred contacts, ready to reach.' : 'Find and manage your contacts. Favourites are pinned at the top.'}>
      {!favorites && <div className="page-actions"><Button onClick={() => setImporting(true)}><Upload size={16} /> Import CSV</Button><Button onClick={exportCsv} disabled={exporting}>{exporting ? <Spinner /> : <Download size={16} />} Export CSV</Button></div>}
    </PageHeading>
    <section className={'collection' + (favorites ? ' favourites-collection' : '')}>
      <div className="collection-tools">
        <div className="local-search"><Search size={18} /><input aria-label="Search contacts" maxLength={100} value={search} onChange={event => change('q', event.target.value, true)} placeholder={favorites ? 'Search favourites...' : 'Search name, phone or email...'} /></div>
        <select aria-label="Filter by category" value={category} onChange={event => change('category', event.target.value)}><option value="">All categories</option>{categories.data?.map(item => <option value={item.category_id} key={item.category_id}>{item.category_name}</option>)}</select>
        {!favorites && <select aria-label="Filter by favourite status" value={filter} onChange={event => change('favourite', event.target.value)}><option value="">All statuses</option><option value="true">Favourites</option><option value="false">Other contacts</option></select>}
        <select aria-label="Filter by first letter" value={initial} onChange={event => change('initial', event.target.value)}>
          <option value="">All letters</option>
          {initials.map(letter => <option key={letter} value={letter}>{letter}</option>)}
        </select>
        <select aria-label="Sort contacts" value={sort} onChange={event => change('sort', event.target.value)}><option value="name">Name A–Z</option><option value="name-desc">Name Z–A</option><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select>
        <div className="view-toggle"><button aria-label="Table view" aria-pressed={view === 'table'} onClick={() => setView('table')}><List size={18} /></button><button aria-label="Grid view" aria-pressed={view === 'grid'} onClick={() => setView('grid')}><Grid2X2 size={17} /></button></div>
      </div>
      {categories.error && <ErrorState error={categories.error} retry={categories.retry} />}
      {selection.length > 0 && <div className="selection-bar"><span>{selection.length} selected</span><Button onClick={() => setTarget(selection)}><Trash2 size={15} /> Delete selected</Button></div>}
      {contacts.loading || debounced !== search ? <Skeleton lines={7} /> : contacts.error ? <ErrorState error={contacts.error} retry={contacts.retry} /> :
        !rows.length ? <Empty icon={favorites ? Star : Search} title={hasFilters ? 'No matching contacts' : favorites ? 'No favourites yet' : 'No contacts yet'}
          description={hasFilters ? 'Try a different search or filter.' : favorites ? 'Star a contact to find it here.' : 'Add your first contact to get started.'}>
          {!favorites && !hasFilters && <Button variant="primary" onClick={() => editContact(null)}><Plus size={17} /> Add contact</Button>}
        </Empty> :
        <div key={view}>
          {view === 'grid' ? <div className="contact-grid">{rows.map(contact => <article className="contact-card" key={contact.contact_id}>
            <div className="card-top"><Avatar name={contact.name} photo={contact.photo_url} size="medium" /><div>{controls(contact)}</div></div>
            <Link className="contact-title" to={'/contacts/' + contact.contact_id}>{contact.name}</Link><p>{contact.email || contact.phone}</p><Badge>{contact.category_name}</Badge>
          </article>)}</div> : favorites ? <div className="panel favourite-list">
            <label className="favourite-selection"><input type="checkbox" aria-label="Select all contacts on this page" checked={selection.length === rows.length} onChange={chooseAll} /> Select page</label>
            {rows.map(contact => <article key={contact.contact_id} className={'favourite-row' + (selection.includes(contact.contact_id) ? ' selected' : '')}>
              <input type="checkbox" aria-label={'Select ' + contact.name} checked={selection.includes(contact.contact_id)} onChange={() => select(contact.contact_id)} />
              <Avatar name={contact.name} photo={contact.photo_url} size="medium" />
              <div className="favourite-identity">
                <div><Link className="contact-title" to={'/contacts/' + contact.contact_id}>{contact.name}</Link><Badge>{contact.category_name}</Badge></div>
                <div className="favourite-meta"><span>{phoneLabel(contact.phone)}</span>{contact.email && <span>{contact.email}</span>}</div>
              </div>
              <div className="favourite-actions">
                <a className="button secondary" href={'tel:+91' + contact.phone} aria-label={'Call ' + contact.name}><Phone size={14} /><span>Call</span></a>
                {contact.email && <a className="button secondary" href={'mailto:' + contact.email} aria-label={'Email ' + contact.name}><Mail size={14} /><span>Email</span></a>}
                <Link className="button secondary details-action" aria-label={'Open ' + contact.name} to={'/contacts/' + contact.contact_id}><ArrowUpRight size={15} /></Link>
                {controls(contact)}
              </div>
            </article>)}
          </div> : <div className="panel table-scroll directory-table"><table className="contacts-table">
            <caption className="sr-only">{favorites ? 'Favourite contacts' : 'Contacts'}</caption>
            <thead><tr>
            <th scope="col" className="check-cell"><input aria-label="Select all contacts on this page" type="checkbox" checked={selection.length === rows.length} onChange={chooseAll} /></th>
            <th scope="col" className="favourite-cell"><span>Favourite</span></th>
            <th scope="col">Name</th>
            <th scope="col" className="phone-cell">Phone</th>
            <th scope="col" className="email-cell">Email</th>
            <th scope="col" className="category-cell">Category</th>
            <th scope="col" className="updated-cell">Last updated</th>
            <th scope="col" className="contact-actions-cell"><span className="sr-only">Actions</span></th>
          </tr></thead><tbody>{rows.map(contact => <tr key={contact.contact_id} className={selection.includes(contact.contact_id) ? 'selected' : undefined}>
            <td className="check-cell"><input aria-label={'Select ' + contact.name} type="checkbox" checked={selection.includes(contact.contact_id)} onChange={() => select(contact.contact_id)} /></td>
            <td className="favourite-cell"><StarButton contact={contact} toggle={toggle} busy={busyId !== null} /></td>
            <td className="person-cell">
              <Link className="contact-person" to={'/contacts/' + contact.contact_id}>
                <Avatar name={contact.name} photo={contact.photo_url} />
                <span><strong title={contact.name}>{contact.name}</strong>
                  {contact.email && <small className="contact-email-inline" title={contact.email}>{contact.email}</small>}
                  <small className="contact-phone">{phoneLabel(contact.phone)}</small></span>
              </Link>
              <div className="contact-mobile-category"><Badge>{contact.category_name}</Badge></div>
            </td>
            <td className="phone-cell">{phoneLabel(contact.phone)}</td>
            <td className="email-cell" title={contact.email || undefined}>{contact.email || <span className="missing-email">Missing email</span>}</td>
            <td className="category-cell"><Badge>{contact.category_name}</Badge></td>
            <td className="updated-cell">{dateLabel(contact.updated_at)}</td>
            <td className="contact-actions-cell"><ActionMenu contact={contact} edit={editContact} remove={setTarget} /></td>
          </tr>)}</tbody></table></div>}
        </div>}
      {!!total && <Pager page={page} summary={'Showing ' + number((page - 1) * 12 + 1) + '–' + number(Math.min(page * 12, total)) + ' of ' + number(total)}
        previous={page > 1 ? () => change('page', page - 1) : null} next={page < maxPage ? () => change('page', page + 1) : null} />}
    </section>
    {target && <DeleteDialog target={target} onClose={() => setTarget(null)} onDeleted={() => { setTarget(null); setSelected([]); }} />}
    {importing && <ImportDialog onClose={() => setImporting(false)} />}
  </>;
}

export function ContactDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { editContact } = useOutletContext();
  const contact = useResource('/contacts/' + encodeURIComponent(id));
  const [target, setTarget] = useState(null);
  const { toggle, busyId } = useContactActions();
  const person = contact.data;
  return <>
    {!person ? contact.loading ? <section className="panel"><Skeleton lines={7} /></section> : <ErrorState error={contact.error} retry={contact.retry} /> :
      <>
        <header className="panel detail-header">
          <Avatar name={person.name} photo={person.photo_url} size="large" />
          <div className="detail-name"><h1>{person.name}</h1><Badge>{person.category_name}</Badge></div>
          <div className="page-actions"><StarButton contact={person} toggle={toggle} busy={busyId !== null} />
            <Button onClick={() => editContact(person)}><Pencil size={16} /> Edit</Button><Button onClick={() => setTarget(person)} className="danger-text"><Trash2 size={16} /> Delete</Button></div>
        </header>
        <div className="detail-grid">
          <section className="panel"><div className="panel-head"><h2>Contact information</h2></div>
            <dl className="detail-list">
              <div><dt>Phone</dt><dd><a href={'tel:+91' + person.phone}>{person.phone}</a></dd></div>
              <div><dt>Email</dt><dd>{person.email ? <a href={'mailto:' + person.email}>{person.email}</a> : '—'}</dd></div>
              <div><dt>Address</dt><dd>{person.address || '—'}</dd></div>
              <div><dt>Birthday</dt><dd>{person.birthday ? birthdayLabel(person.birthday) + ' ' + person.birthday.slice(0, 4) : '—'}</dd></div>
              <div><dt>Favourite status</dt><dd>{person.is_favourite ? 'Favourite' : 'Regular contact'}</dd></div>
            </dl>
          </section>
          <section className="panel"><div className="panel-head"><h2>Notes and history</h2></div>
            <dl className="detail-list">
              <div><dt>Notes</dt><dd className="notes-text">{person.notes || 'No notes saved.'}</dd></div>
              <div><dt>Created</dt><dd>{timeLabel(person.created_at)}</dd></div>
              <div><dt>Last updated</dt><dd>{timeLabel(person.updated_at)}</dd></div>
            </dl>
          </section>
        </div>
      </>}
    {target && <DeleteDialog target={target} onClose={() => setTarget(null)} onDeleted={() => navigate('/contacts')} />}
  </>;
}
