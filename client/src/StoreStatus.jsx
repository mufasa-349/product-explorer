import Flag from './Flag.jsx';

const LABELS = {
  queued: 'Sırada',
  searching: 'Aranıyor',
  empty: 'Ürün bulunamadı',
  blocked: 'Otomatik erişimi engelliyor',
  timeout: 'Zamanında yanıt vermedi',
  error: 'Sayfa okunamadı',
  cancelled: 'Arama durduruldu'
};

function describe(site, state, result) {
  if (state.status !== 'ok') return { tone: state.status === 'searching' ? 'busy' : state.status === 'queued' ? 'idle' : 'off', text: LABELS[state.status] };
  if (state.limited) return { tone: 'partial', text: 'Doğrulama istedi, eksik' };
  if (result.comparedStores.has(site.id)) return { tone: 'ok', text: 'Fiyat alındı' };
  if (result.similar.some(offer => offer.site.id === site.id)) return { tone: 'partial', text: 'Yalnızca benzer ürünler' };
  return { tone: 'off', text: 'Aranan ürün yok' };
}

export default function StoreStatus({ catalog, states, result }) {
  return (
    <section className="panel sources">
      <h2>Mağaza durumu</h2>
      <ul>
        {catalog.sites.filter(site => states[site.id]).map((site) => {
          const state = states[site.id];
          const { tone, text } = describe(site, state, result);
          const needsLink = (tone === 'off' || tone === 'partial') && state.searchUrl;
          return (
            <li key={site.id} className={`source is-${tone}`}>
              <Flag code={site.country} />
              <span className="source-text">
                <span className="source-name">{site.label}</span>
                <span className="source-state">{tone === 'busy' && <span className="spinner" aria-hidden="true" />}{text}</span>
              </span>
              {needsLink && <a href={state.searchUrl} target="_blank" rel="noreferrer" aria-label={`${site.label} sitesinde ara`}>Sitede ara</a>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
