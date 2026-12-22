import { useCallback, useEffect, useReducer, useRef } from 'react';

const API = `${import.meta.env.BASE_URL}api`;

const IDLE = { phase: 'idle', query: '', rates: null, sites: {}, error: null, warning: null, fallback: false, stopped: false };

function reducer(state, action) {
  switch (action.type) {
    case 'begin':
      return {
        ...IDLE,
        phase: 'searching',
        query: action.query,
        sites: Object.fromEntries(action.siteIds.map(id => [id, { status: 'queued', offers: [] }]))
      };
    case 'start': {
      const sites = { ...state.sites };
      action.sites.forEach(({ id, searchUrl }) => { sites[id] = { ...sites[id], searchUrl }; });
      return { ...state, rates: action.rates, fallback: action.fallback, sites };
    }
    case 'site':
      return { ...state, sites: { ...state.sites, [action.id]: { ...state.sites[action.id], ...action.patch } } };
    case 'fallback':
      return { ...state, fallback: true };
    case 'done':
      return { ...state, phase: 'done', warning: action.warning };
    case 'stopped': {
      const sites = Object.fromEntries(Object.entries(state.sites).map(([id, site]) => (
        [id, site.status === 'queued' || site.status === 'searching' ? { ...site, status: 'cancelled' } : site]
      )));
      return { ...state, phase: 'done', sites, error: action.error || null, stopped: true };
    }
    default:
      return state;
  }
}

async function uploadImage(file) {
  const body = new FormData();
  body.append('image', file);
  const response = await fetch(`${API}/image`, { method: 'POST', body });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Görsel yüklenemedi');
  return data.token;
}

export function useSearch() {
  const [state, dispatch] = useReducer(reducer, IDLE);
  const source = useRef(null);
  const run = useRef(0);

  const close = useCallback(() => {
    run.current += 1;
    source.current?.close();
    source.current = null;
  }, []);

  useEffect(() => close, [close]);

  const search = useCallback(async (query, siteIds, image) => {
    close();
    const current = run.current;
    dispatch({ type: 'begin', query, siteIds });

    const params = new URLSearchParams({ q: query, sites: siteIds.join(',') });
    if (image) {
      try {
        params.set('image', await uploadImage(image));
      } catch (error) {
        if (run.current === current) dispatch({ type: 'stopped', error: error.message });
        return;
      }
      if (run.current !== current) return;
    }

    const events = new EventSource(`${API}/search?${params}`);
    source.current = events;
    const on = (name, handler) => events.addEventListener(name, event => handler(JSON.parse(event.data)));

    on('start', data => dispatch({ type: 'start', rates: data.rates, fallback: Boolean(data.fallback), sites: data.sites }));
    on('site-start', data => dispatch({ type: 'site', id: data.site, patch: { status: 'searching' } }));
    on('site-result', data => dispatch({ type: 'site', id: data.site, patch: { status: data.status, offers: data.offers, limited: data.limited } }));
    on('fallback', () => dispatch({ type: 'fallback' }));
    on('done', (data) => {
      close();
      dispatch({ type: 'done', warning: data.imageWarning });
    });
    on('failed', (data) => {
      close();
      dispatch({ type: 'stopped', error: data.error });
    });
    // EventSource kopunca kendiliğinden yeniden bağlanır; bu, aramayı baştan başlatırdı.
    events.onerror = () => {
      close();
      dispatch({ type: 'stopped', error: 'Sunucuyla bağlantı koptu. Tekrar deneyin.' });
    };
  }, [close]);

  const stop = useCallback(() => {
    close();
    dispatch({ type: 'stopped' });
  }, [close]);

  return { ...state, search, stop };
}
