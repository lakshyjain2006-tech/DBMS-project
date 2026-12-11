import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { Badge, Button, Confirm, Empty, ErrorState, Field, Modal, PageHeading, Skeleton, Spinner } from '../components/common.jsx';
import { useApp } from '../context/Providers.jsx';
import { api, messageFor } from '../services/api.js';
import { useResource } from '../utils/hooks.js';
import { number } from '../utils/format.js';

function CategoryDialog({ category, onClose }) {
  const { refresh, toast } = useApp();
  const [name, setName] = useState(category?.category_name || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async event => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const values = { category_name: name };
      if (category) await api.put('/categories/' + category.category_id, values);
      else await api.post('/categories', values);
      refresh(); toast(category ? 'Category renamed.' : 'Category created.'); onClose();
    } catch (failure) {
      setError(messageFor(failure));
    } finally { setBusy(false); }
  };
  return <Modal compact title={category ? 'Rename category' : 'Add category'} busy={busy} onClose={onClose}>
    <form onSubmit={submit}>
      {error && <ErrorState error={error} />}
      <Field label="Category name"><input autoFocus required maxLength={80} value={name} onChange={event => setName(event.target.value)} placeholder="e.g. Neighbours" /></Field>
      <div className="dialog-actions"><Button disabled={busy} onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={busy || !name.trim()}>{busy && <Spinner />}{category ? 'Save changes' : 'Create category'}</Button></div>
    </form>
  </Modal>;
}

export default function Categories() {
  const categories = useResource('/categories');
  const { toast, refresh } = useApp();
  const [editor, setEditor] = useState(null);
  const [target, setTarget] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    setBusy(true); setError('');
    try {
      await api.delete('/categories/' + target.category_id);
      refresh(); toast('Category deleted.'); setTarget(null);
    } catch (failure) { setError(messageFor(failure)); }
    finally { setBusy(false); }
  };
  return <>
    <PageHeading title="Categories"><Button variant="primary" onClick={() => setEditor({ category: null })}><Plus size={16} /> Add category</Button></PageHeading>
    {categories.loading ? <div className="panel"><Skeleton lines={6} /></div> : categories.error ? <ErrorState error={categories.error} retry={categories.retry} /> :
      categories.data?.length ? <section className="panel category-panel">
        <table className="category-table">
          <caption className="sr-only">Contact categories</caption>
          <thead><tr><th scope="col">Category</th><th scope="col">Contacts</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{categories.data.map(category => <tr key={category.category_id}>
            <td><Link className="category-link" title={'View contacts in ' + category.category_name} to={'/contacts?category=' + category.category_id}>
              <Badge>{category.category_name}</Badge>
            </Link></td>
            <td>{number(category.contact_count)}</td>
            <td><div className="row-actions">
              <button className="icon-button" aria-label={'Rename ' + category.category_name} onClick={() => setEditor({ category })}><Pencil size={15} /></button>
              <button className="icon-button danger-hover" aria-label={'Delete ' + category.category_name} onClick={() => { setError(''); setTarget(category); }}><Trash2 size={15} /></button>
            </div></td>
          </tr>)}</tbody>
        </table>
      </section> : <div className="panel"><Empty icon={Tags} title="No categories yet"><Button variant="primary" onClick={() => setEditor({ category: null })}>Add category</Button></Empty></div>}
    {editor && <CategoryDialog category={editor.category} onClose={() => setEditor(null)} />}
    {target && <Confirm title="Delete category?" description={'Delete the category “' + target.category_name + '”?'} error={error} busy={busy} onConfirm={remove} onClose={() => setTarget(null)} />}
  </>;
}
