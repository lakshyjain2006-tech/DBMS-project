import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { Brand, Button, ErrorState, Field, Spinner } from '../components/common.jsx';
import { useApp } from '../context/Providers.jsx';
import { api, messageFor } from '../services/api.js';

export default function Auth({ register = false }) {
  const { setUser, toast } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});
  const strength = [values.password.length >= 8, /[a-z]/i.test(values.password), /\d/.test(values.password), /[^a-z\d]/i.test(values.password) && values.password.length >= 12].filter(Boolean).length;
  const props = name => ({ value: values[name], onChange: event => setValues(previous => ({ ...previous, [name]: event.target.value })) });
  const signIn = async (action, body) => {
    setError('');
    setFields({});
    setBusy(action);
    try {
      const { data } = await api.post('/auth/' + action, body);
      setUser(data.data);
      if (action === 'demo') {
        toast('Your demo workspace is ready.');
        navigate('/', { replace: true });
      } else {
        toast(register ? 'Your account is ready.' : 'Welcome back, ' + data.data.name.split(' ')[0] + '.');
        navigate(location.state?.from || '/', { replace: true });
      }
    } catch (failure) {
      setError(messageFor(failure));
      setFields(failure.response?.data?.error?.fields || {});
    } finally {
      setBusy('');
    }
  };
  const submit = event => {
    event.preventDefault();
    return signIn(register ? 'register' : 'login', values);
  };

  return <main className="auth-shell">
    <div className="auth-main">
      <div className="auth-intro">
        <Brand />
        <div>
          <h1>{register ? 'Create your account' : 'Welcome back'}</h1>
          <p>{register ? 'Start your contact directory.' : 'Sign in to your contact directory.'}</p>
        </div>
      </div>
      <div className="auth-form">
        <form onSubmit={submit}>
          {error && <ErrorState error={error} />}
          {register && <Field label="Full name" error={fields.name}><input {...props('name')} required minLength={2} maxLength={100} autoComplete="name" placeholder="Your name" /></Field>}
          <Field label="Email address" error={fields.email}><input {...props('email')} required type="email" maxLength={254} autoComplete="email" placeholder="you@example.com" /></Field>
          <Field label="Password" error={fields.password}><span className="password-field"><input {...props('password')} placeholder={register ? 'At least 8 characters' : 'Enter your password'} required minLength={register ? 8 : 1} maxLength={72} type={visible ? 'text' : 'password'} autoComplete={register ? 'new-password' : 'current-password'} />
            <button type="button" className="icon-button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(value => !value)}>{visible ? <EyeOff size={19} /> : <Eye size={19} />}</button></span></Field>
          {register && <div className="strength"><div>{[1, 2, 3, 4].map(level => <span key={level} className={level <= strength ? 'filled level-' + strength : ''} />)}</div><small>{['Include a letter and a number.', 'Weak password', 'Fair password', 'Good password', 'Strong password'][strength]}</small></div>}
          <Button variant="primary" type="submit" disabled={!!busy}>{busy && busy !== 'demo' ? <Spinner /> : null}{register ? 'Create account' : 'Sign in'}</Button>
        </form>
        {!register && <div className="auth-demo">
          <Button className="demo-button" disabled={!!busy} aria-describedby="demo-description" onClick={() => signIn('demo')}>
            {busy === 'demo' && <Spinner />} Try demo account
          </Button>
          <p id="demo-description">Explore with 100 sample contacts.</p>
        </div>}
        <p className="auth-switch">{register ? 'Already have an account?' : 'New to Connectly?'} <Link state={location.state} to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create an account'}</Link></p>
      </div>
    </div>
  </main>;
}
