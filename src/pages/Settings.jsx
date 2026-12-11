import { useState } from 'react';
import { Eye, EyeOff, Grid2X2, List, LogOut, Monitor, Moon, Sun } from 'lucide-react';
import { Avatar, Button, ErrorState, Field, PageHeading, Spinner } from '../components/common.jsx';
import { useApp } from '../context/Providers.jsx';
import { api, messageFor } from '../services/api.js';
import { dateLabel } from '../utils/format.js';

function PasswordInput({ value, onChange, label, current }) {
  const [visible, setVisible] = useState(false);
  return <Field label={label}><span className="password-field">
    <input required maxLength={72} minLength={current ? 1 : 8} type={visible ? 'text' : 'password'} value={value} onChange={onChange} autoComplete={current ? 'current-password' : 'new-password'} />
    <button type="button" className="icon-button" aria-label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()} onClick={() => setVisible(state => !state)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button>
  </span></Field>;
}

export default function Settings() {
  const { user, setUser, theme, setTheme, toast, signOut, contactView, setContactView } = useApp();
  const [name, setName] = useState(user.name);
  const [password, setPassword] = useState('');
  const [current, setCurrent] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState(null);
  const perform = async (event, key, callback) => {
    event.preventDefault(); setBusy(key); setError(null);
    try { await callback(); }
    catch (failure) { setError({ key, message: messageFor(failure) }); }
    finally { setBusy(''); }
  };
  const status = key => error?.key === key && <ErrorState error={error.message} />;
  return <>
    <PageHeading title="Settings" />
    <div className="settings-grid">
      <section className="panel"><div className="panel-head"><h2>Profile</h2></div>
        <div className="settings-body">
          <div className="settings-profile"><Avatar name={user.name} size="medium" /><div><strong>{user.name}</strong><small>Joined {dateLabel(user.created_at)}</small></div></div>
          {status('profile')}
          <form onSubmit={event => perform(event, 'profile', async () => {
            const { data } = await api.patch('/auth/me', { name });
            setUser(data.data); setName(data.data.name); toast('Profile updated.');
          })}>
            <Field label="Full name"><input value={name} required minLength={2} maxLength={100} onChange={event => setName(event.target.value)} /></Field>
            <Field label="Email address"><input value={user.email} readOnly type="email" /></Field>
            <Button variant="primary" type="submit" disabled={!!busy || name.trim() === user.name}>{busy === 'profile' && <Spinner />}Save profile</Button>
          </form>
        </div>
      </section>
      <section className="panel"><div className="panel-head"><h2>Password</h2><p>Use at least eight characters with a letter and a number.</p></div>
        <div className="settings-body">{status('password')}
          <form onSubmit={event => perform(event, 'password', async () => {
            await api.patch('/auth/password', { current_password: current, password });
            setPassword(''); setCurrent(''); toast('Password changed.');
          })}>
            <PasswordInput label="Current password" current value={current} onChange={event => setCurrent(event.target.value)} />
            <PasswordInput label="New password" value={password} onChange={event => setPassword(event.target.value)} />
            <Button type="submit" variant="primary" disabled={!!busy}>{busy === 'password' && <Spinner />}Change password</Button>
          </form>
        </div>
      </section>
      <section className="panel"><div className="panel-head"><div><h2>Appearance</h2><p>Choose a theme for this browser.</p></div></div>
        <div className="settings-body theme-options">{[['light', 'Light', Sun], ['dark', 'Dark', Moon], ['system', 'System', Monitor]].map(([id, label, Icon]) =>
          <button key={id} className={'theme-option ' + (theme === id ? 'chosen' : '')} aria-pressed={theme === id} onClick={() => { setTheme(id); toast('Theme updated.'); }}><Icon size={22} />{label}</button>)}</div>
      </section>
      <section className="panel"><div className="panel-head"><div><h2>Contact preferences</h2><p>Choose how your contacts open in this browser.</p></div></div>
        <div className="settings-body theme-options">{[['table', 'Table', List], ['grid', 'Grid', Grid2X2]].map(([id, label, Icon]) =>
          <button key={id} className={'theme-option ' + (contactView === id ? 'chosen' : '')} aria-pressed={contactView === id} onClick={() => { setContactView(id); toast('Contact view updated.'); }}><Icon size={22} />{label}</button>)}</div>
      </section>
      <section className="panel"><div className="panel-head"><div><h2>Session</h2><p>Sign out of Connectly on this browser.</p></div></div><div className="settings-body">
        <Button className="danger-text" disabled={!!busy} onClick={event => perform(event, 'logout', signOut)}>{busy === 'logout' ? <Spinner /> : <LogOut size={17} />}Sign out</Button>{status('logout')}</div></section>
    </div>
  </>;
}
