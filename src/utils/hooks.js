import { useEffect, useState } from 'react';
import { get, messageFor } from '../services/api.js';
import { useApp } from '../context/Providers.jsx';

export function useResource(path) {
  const { revision } = useApp();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ request: null, result: null, error: '' });
  const request = path + '|' + revision + '|' + attempt;
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    get(path, { signal: controller.signal }).then(
      result => { if (!controller.signal.aborted) setState({ request, result, error: '' }); },
      error => { if (!controller.signal.aborted) setState({ request, result: null, error: messageFor(error) }); },
    );
    return () => controller.abort();
  }, [path, request]);
  const current = state.request === request;
  return {
    data: current ? state.result?.data : undefined,
    meta: current ? state.result?.meta : undefined,
    loading: Boolean(path && !current),
    error: current ? state.error : '',
    retry: () => setAttempt(value => value + 1),
  };
}

export function useDebounced(value, duration = 250) {
  const [ready, setReady] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setReady(value), duration);
    return () => clearTimeout(timer);
  }, [value, duration]);
  return ready;
}
