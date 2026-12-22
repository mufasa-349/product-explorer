import { useEffect, useMemo, useState } from 'react';
import { useSearch } from './useSearch.js';
import { useMediaQuery } from './useMediaQuery.js';
import { compare, offerKey } from './compare.js';
import { toJpeg } from './image.js';
import { fromTry, money } from './format.js';
import { load, save } from './storage.js';
import SearchBar from './SearchBar.jsx';
import StorePicker from './StorePicker.jsx';
import Summary from './Summary.jsx';
import PriceTable from './PriceTable.jsx';
import CountryDetail, { CountryDetailSkeleton } from './CountryDetail.jsx';
import { PendingDetail, pendingCountries } from './PendingRows.jsx';
import Elapsed from './Elapsed.jsx';
import StoreStatus from './StoreStatus.jsx';
import { SimilarOffers } from './Offers.jsx';
import Flag from './Flag.jsx';

const CURRENCIES = ['TRY', 'USD', 'EUR'];
const MAX_RECENT = 6;
const MAX_REMEMBERED_QUERIES = 50;
const NONE = [];

export default function App() {
  const [catalog, setCatalog] = useState(null);
  const [catalogError, setCatalogError] = useState(false);
  const [excluded, setExcluded] = useState(() => new Set(load('excludedStores', [])));
  const [currency, setCurrency] = useState(() => load('currency', 'TRY'));
  const [recent, setRecent] = useState(() => load('recentSearches', []));
  const [query, setQuery] = useState('');
  const [image, setImage] = useState(null);
  const [picked, setPicked] = useState(null);
  // Aramaya göre kullanıcının "bu değil" dediği ilanlar; aynı arama tekrarlanınca hatırlanır.
  const [rejections, setRejections] = useState(() => load('rejectedOffers', {}));
  const wide = useMediaQuery('(min-width: 1100px)');
  const { search, stop, ...state } = useSearch();

  const loadCatalog = () => {
    setCatalogError(false);
    fetch(`${import.meta.env.BASE_URL}api/sites`)
      .then(response => (response.ok ? response.json() : Promise.reject(new Error(response.status))))
      .then(setCatalog)
      .catch(() => setCatalogError(true));
  };
  useEffect(loadCatalog, []);
  useEffect(() => save('excludedStores', [...excluded]), [excluded]);
  useEffect(() => save('currency', currency), [currency]);
  useEffect(() => save('recentSearches', recent), [recent]);
  useEffect(() => save('rejectedOffers', rejections), [rejections]);

  const rejectionKey = state.query.toLocaleLowerCase('tr');
  const rejected = rejections[rejectionKey] || NONE;
  const setRejected = keys => setRejections(all => (
    Object.fromEntries([[rejectionKey, keys], ...Object.entries(all).filter(([key]) => key !== rejectionKey)]
      .filter(([, list]) => list.length).slice(0, MAX_REMEMBERED_QUERIES))
  ));
  const reject = offer => setRejected([...rejected, offerKey(offer)]);

  const result = useMemo(() => (catalog ? compare(state.sites, catalog, state.phase === 'done', new Set(rejected)) : null), [state.sites, catalog, state.phase, rejected]);

  const idle = state.phase === 'idle';
  const searching = state.phase === 'searching';
  const states = Object.values(state.sites);
  const finished = states.filter(site => site.status !== 'queued' && site.status !== 'searching').length;

  useEffect(() => {
    document.title = searching
      ? `(${finished}/${states.length}) ${state.query}`
      : state.query ? `${state.query} – Product Explorer` : 'Product Explorer';
  }, [searching, finished, states.length, state.query]);

  if (!catalog) {
    return (
      <div className="boot">
        {catalogError ? (
          <>
            <p>Sunucuya ulaşılamıyor.</p>
            <button type="button" className="button" onClick={loadCatalog}>Tekrar dene</button>
          </>
        ) : <p>Yükleniyor…</p>}
      </div>
    );
  }

  const activeIds = catalog.sites.filter(site => !excluded.has(site.id)).map(site => site.id);
  const show = amount => money(fromTry(amount, currency, state.rates), currency);

  const runSearch = (text) => {
    const trimmed = text.trim();
    if (!trimmed || !activeIds.length) return;
    setQuery(trimmed);
    setPicked(null);
    setRecent(items => [trimmed, ...items.filter(item => item !== trimmed)].slice(0, MAX_RECENT));
    search(trimmed, activeIds, image);
  };

  // Geniş ekranda seçim yapılana kadar panel hep en ucuz ülkeyi izler.
  const selected = picked || (wide && result.rows[0]?.country.code) || null;
  const selectedRow = result.rows.find(row => row.country.code === selected);
  const select = code => setPicked(!wide && picked === code ? null : code);

  const pending = pendingCountries(catalog, state.sites, result.rows, picked);
  const selectedPending = pending.find(item => item.country.code === selected);

  const searchBar = (
    <SearchBar
      large={idle}
      query={query}
      onQuery={setQuery}
      image={image}
      onImage={file => (file ? toJpeg(file).then(setImage) : setImage(null))}
      searching={searching}
      canSearch={Boolean(query.trim()) && activeIds.length > 0}
      onSubmit={() => runSearch(query)}
      onStop={stop}
    />
  );

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <span className="brand">Product Explorer</span>
          {!idle && searchBar}
          <div className="topbar-tools">
            <div className="segmented" role="group" aria-label="Para birimi">
              {CURRENCIES.map(code => (
                <button key={code} type="button" aria-pressed={currency === code} onClick={() => setCurrency(code)}>
                  {code === 'TRY' ? 'TL' : code}
                </button>
              ))}
            </div>
            <StorePicker catalog={catalog} excluded={excluded} onChange={setExcluded} disabled={searching} />
          </div>
        </div>
        {searching && (
          <div className="loadbar" role="progressbar" aria-label="Arama ilerlemesi" aria-valuenow={finished} aria-valuemin={0} aria-valuemax={states.length}>
            <span style={{ width: `${(finished / states.length) * 100}%` }} />
          </div>
        )}
      </header>

      {idle ? (
        <main className="start">
          <h1>Uluslararası fiyat karşılaştırma</h1>
          <p>Bir ürünün {catalog.countries.length} ülkedeki güncel mağaza fiyatlarını tek aramada görün. Model ve kapasite yazarsanız yalnızca aynı ürün karşılaştırılır.</p>
          {searchBar}
          {!activeIds.length && <p className="start-warning">Arama yapmak için en az bir mağaza seçin.</p>}
          {recent.length > 0 && (
            <section className="recent">
              <h2>Son aramalar</h2>
              <ul>
                {recent.map(item => (
                  <li key={item}><button type="button" onClick={() => runSearch(item)}>{item}</button></li>
                ))}
              </ul>
            </section>
          )}
          <ul className="coverage" aria-label="Kapsanan ülkeler">
            {catalog.countries.map(country => <li key={country.code}><Flag code={country.code} /> {country.name}</li>)}
          </ul>
        </main>
      ) : (
        <main className="results">
          <div className="results-head">
            <h1>{state.query}</h1>
            <p className="results-state">
              {searching && <span className="spinner" aria-hidden="true" />}
              <span aria-live="polite">{searching ? `${finished}/${states.length} mağaza tarandı` : state.stopped ? 'Arama durduruldu' : 'Arama tamamlandı'}</span>
              {searching && <Elapsed key={state.query} />}
            </p>
          </div>

          {state.error && <p className="notice is-error" role="alert">{state.error}</p>}
          {state.fallback && <p className="notice">Ev bilgisayarı kapalı olduğu için aramayı sunucu yapıyor. Daha yavaş sürer ve bazı ülkeler eksik kalabilir.</p>}
          {state.warning && <p className="notice">{state.warning}</p>}

          {rejected.length > 0 && (
            <p className="notice">
              Bu aramada {rejected.length} teklifi çıkardınız.
              <button type="button" className="link" onClick={() => setRejected([])}>Geri al</button>
            </p>
          )}
          {result.soldAs && <p className="notice">Bu ürün mağazalarda “{result.soldAs}” ekiyle satılıyor; o modelin fiyatları karşılaştırılıyor.</p>}

          {result.rows.length > 0 || pending.length > 0 || searching ? (
            <>
              <Summary result={result} show={show} searching={searching} finished={finished} total={states.length} />
              <div className="workspace">
                <PriceTable result={result} pending={pending} currency={currency} show={show} selected={selected} onSelect={select} onReject={reject} inline={!wide} />
                {wide && (
                  // Panele gelince ülke sabitlenir; yeni sonuç, tıklanacak bağlantıyı değiştirmesin
                  <aside className="panel" aria-label="Seçili ülke" onPointerEnter={() => selectedRow && setPicked(selected)}>
                    {selectedRow && <CountryDetail key={selected} row={selectedRow} show={show} currency={currency} onReject={reject} />}
                    {!selectedRow && (selectedPending ? <PendingDetail {...selectedPending} /> : <CountryDetailSkeleton />)}
                  </aside>
                )}
              </div>
            </>
          ) : (
            <div className="panel empty">
              <p>Birebir eşleşen fiyat bulunamadı. Ürün adını kısaltmayı veya model kodunu yazmayı deneyin.</p>
            </div>
          )}

          <StoreStatus catalog={catalog} states={state.sites} result={result} />
          <SimilarOffers offers={result.similar} show={show} currency={currency} />

          {state.rates && (
            <p className="footnote">
              Fiyatlar mağazadaki etiket fiyatıdır; uluslararası kargo, gümrük ve vergi iadesi dahil değildir.{' '}
              {state.rates.live
                ? <>Kurlar {new Date(state.rates.updatedAt).toLocaleDateString('tr-TR')} tarihlidir, kaynak: <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">Exchange Rate API</a>.</>
                : 'Canlı kur alınamadı, yaklaşık sabit kurlar kullanıldı.'}
            </p>
          )}
        </main>
      )}
    </>
  );
}
