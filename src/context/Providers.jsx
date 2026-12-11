import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, CircleAlert, X } from 'lucide-react';
import { api, dataFor } from '../services/api.js';

const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

export function Providers({ children }) {
  const [user, setUser] = useState(undefined);
  const [sessionError, setSessionError] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [revision, setRevision] = useState(0);
  const [theme, setTheme] = useState(() => localStorage.getItem('connectly-theme') || 'system');
  const [viewPreference, setViewPreference] = useState(null);
  const preferenceKey = user ? 'connectly-view-' + user.user_id : null;
  const storedView = preferenceKey && localStorage.getItem(preferenceKey) === 'grid' ? 'grid' : 'table';
  const contactView = viewPreference?.key === preferenceKey ? viewPreference.view : storedView;
  const setContactView = view => {
    if (!preferenceKey) return;
    localStorage.setItem(preferenceKey, view);
    setViewPreference({ key: preferenceKey, view });
  };

  const refreshSession = useCallback(async signal => {
    setSessionError(null);
    try {
      const profile = await dataFor('/auth/me', { signal });
      setUser(profile);
    } catch (error) {
      if (signal?.aborted) return;
      if (error.response?.status === 401) setUser(null);
      else setSessionError('Connectly could not check your session. Try again.');
    }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const interceptor = api.interceptors.response.use(response => response, error => {
      if (error.response?.status === 401 && !['/auth/login', '/auth/register'].includes(error.config.url)) setUser(null);
      return Promise.reject(error);
    });
    refreshSession(controller.signal);
    return () => { controller.abort(); api.interceptors.response.eject(interceptor); };
  }, [refreshSession]);

  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => { document.documentElement.dataset.theme = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme; };
    apply();
    media.addEventListener('change', apply);
    localStorage.setItem('connectly-theme', theme);
    return () => media.removeEventListener('change', apply);
  }, [theme]);

  const dismiss = useCallback(id => setToasts(previous => previous.filter(item => item.id !== id)), []);
  const toast = useCallback((message, error = false) => {
    const id = globalThis.crypto?.randomUUID?.() || Math.random().toString(36);
    setToasts(previous => [...previous, { id, message, error }]);
    setTimeout(() => dismiss(id), 4200);
  }, [dismiss]);
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  const signOut = async () => {
    await api.post('/auth/logout');
    setUser(null);
    toast('Signed out.');
  };
  return <AppContext.Provider value={{ user, setUser, sessionError, refreshSession, revision, refresh, toast, theme, setTheme, signOut, contactView, setContactView }}>
    {children}
    <div className="toast-stack" aria-live="polite"><AnimatePresence>
      {toasts.map(item => <motion.div className="toast" key={item.id} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
        {item.error ? <CircleAlert className="danger-text" /> : <CheckCircle2 className="success-text" />}<span>{item.message}</span>
        <button className="icon-button" aria-label="Dismiss notification" onClick={() => dismiss(item.id)}><X size={16} /></button>
      </motion.div>)}
    </AnimatePresence></div>
  </AppContext.Provider>;
}
