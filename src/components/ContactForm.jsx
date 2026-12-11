import { useEffect, useState } from 'react';
import { Camera, Plus, Save, X } from 'lucide-react';
import { Avatar, Button, ErrorState, Field, Modal, Spinner } from './common.jsx';
import { useResource } from '../utils/hooks.js';
import { useApp } from '../context/Providers.jsx';
import { api, messageFor } from '../services/api.js';
import { today } from '../utils/format.js';

const empty = { name: '', phone: '', email: '', address: '', notes: '', birthday: '', category_id: '', is_favourite: false };

export default function ContactForm({ contact, onClose }) {
  const categories = useResource('/categories');
  const [form, setForm] = useState(() => Object.fromEntries(Object.entries(empty).map(([key, value]) => [key, contact?.[key] ?? value])));
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState('');
  const [removePhoto, setRemovePhoto] = useState(false);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { toast, refresh } = useApp();
  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const setters = key => ({
    value: form[key],
    onChange: event => setForm(previous => ({ ...previous, [key]: event.target.value })),
  });
  const choosePhoto = event => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErrors(previous => ({ ...previous, photo: 'Choose a JPEG, PNG or WebP file up to 5 MB.' }));
      return;
    }
    setErrors(previous => ({ ...previous, photo: '' }));
    setPhoto(file);
    setRemovePhoto(false);
  };
  const submit = async event => {
    event.preventDefault();
    const issues = {};
    if (!form.name.trim()) issues.name = 'Enter a full name.';
    if (!/^[6-9][0-9]{9}$/.test(form.phone.trim())) issues.phone = 'Enter a valid 10-digit Indian mobile number.';
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) issues.email = 'Enter a valid email address.';
    if (!form.category_id) issues.category_id = 'Choose a category.';
    if (form.birthday && form.birthday > today()) issues.birthday = 'Birthday cannot be in the future.';
    if (Object.keys(issues).length) { setErrors(issues); return; }
    const body = new FormData();
    Object.entries(form).forEach(([key, value]) => body.append(key, String(value)));
    if (photo) body.append('photo', photo);
    if (removePhoto) body.append('remove_photo', 'true');
    setBusy(true);
    setError('');
    setErrors({});
    try {
      if (contact) await api.put('/contacts/' + contact.contact_id, body);
      else await api.post('/contacts', body);
      refresh();
      toast(contact ? 'Contact updated.' : 'Contact added.');
      onClose();
    } catch (failure) {
      setError(messageFor(failure));
      setErrors(failure.response?.data?.error?.fields || {});
    } finally {
      setBusy(false);
    }
  };

  const visiblePhoto = photo ? preview : removePhoto ? '' : contact?.photo_url;
  return <Modal title={contact ? 'Edit contact' : 'Add contact'} onClose={onClose} busy={busy}>
    <form onSubmit={submit} noValidate>
      <div className="photo-field"><Avatar name={form.name || 'New Contact'} photo={visiblePhoto} size="large" />
        <div><label className="button secondary file-button"><Camera size={16} /> {visiblePhoto ? 'Change photo' : 'Upload photo'}
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={choosePhoto} disabled={busy} aria-label="Contact photo" />
        </label><small className={errors.photo ? 'field-error' : ''}>{errors.photo || 'JPEG, PNG or WebP · up to 5 MB'}</small></div>
        {visiblePhoto && <button type="button" className="icon-button" aria-label="Remove photo" disabled={busy} onClick={() => { setPhoto(null); setPreview(''); setRemovePhoto(true); }}><X size={17} /></button>}
      </div>
      {(error || categories.error) && <ErrorState error={error || categories.error} retry={categories.error ? categories.retry : undefined} />}
      <div className="form-grid">
        <Field label="Full name" error={errors.name}><input autoFocus required maxLength={100} placeholder="e.g. Ananya Shah" {...setters('name')} /></Field>
        <Field label="Phone number" error={errors.phone}><input type="tel" required maxLength={10} placeholder="10-digit mobile number" {...setters('phone')} /></Field>
        <Field label="Email" error={errors.email}><input type="email" maxLength={254} placeholder="name@example.com" {...setters('email')} /></Field>
        <Field label="Category" error={errors.category_id}><select required disabled={categories.loading} {...setters('category_id')}><option value="">{categories.loading ? 'Loading categories...' : 'Choose a category'}</option>
          {categories.data?.map(category => <option key={category.category_id} value={category.category_id}>{category.category_name}</option>)}</select></Field>
        <Field label="Birthday" error={errors.birthday}><input type="date" min="1000-01-01" max={today()} {...setters('birthday')} /></Field>
        <Field label="Address" error={errors.address}><input maxLength={255} placeholder="City or street address" {...setters('address')} /></Field>
        <Field label="Notes" error={errors.notes} wide><textarea rows={3} maxLength={5000} placeholder="Anything you'd like to remember..." {...setters('notes')} /></Field>
      </div>
      <label className="checkbox-line"><input type="checkbox" checked={Boolean(form.is_favourite)} onChange={event => setForm(previous => ({ ...previous, is_favourite: event.target.checked }))} /> Add to favourites</label>
      <div className="dialog-actions"><Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={busy || categories.loading}>{busy ? <Spinner /> : contact ? <Save size={16} /> : <Plus size={17} />}{contact ? 'Save changes' : 'Add contact'}</Button></div>
    </form>
  </Modal>;
}
