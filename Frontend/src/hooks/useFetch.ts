import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage, isCanceled } from '@/helpers/errors';

interface State<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
}

/**
 * Small data hook: loading / error / data + reload(). Stale responses are ignored,
 * and `silent` reloads keep the current data on screen (no skeleton flash).
 */
export function useFetch<T>(fetcher: (signal: AbortSignal) => Promise<T>, deps: readonly unknown[]) {
  const [state, setState] = useState<State<T>>({ data: null, error: null, loading: true });
  const run = useRef(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const load = useCallback((silent = false) => {
    const id = ++run.current;
    const controller = new AbortController();
    if (!silent) setState((s) => ({ ...s, loading: true, error: null }));

    fetcherRef
      .current(controller.signal)
      .then((data) => {
        if (id === run.current) setState({ data, error: null, loading: false });
      })
      .catch((err: unknown) => {
        if (id !== run.current || isCanceled(err)) return;
        setState((s) => ({ data: silent ? s.data : null, error: getErrorMessage(err, 'Could not load data.'), loading: false }));
      });
    return () => {
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    const cancel = load();
    return () => {
      run.current++;
      cancel();
    };
  }, [load]);

  return { ...state, reload: useCallback((silent = false) => void load(silent), [load]) };
}
