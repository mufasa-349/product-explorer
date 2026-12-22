import Flag from './Flag.jsx';

export default function StorePicker({ catalog, excluded, onChange, disabled }) {
  const active = catalog.sites.length - catalog.sites.filter(site => excluded.has(site.id)).length;

  const toggle = (ids, include) => {
    const next = new Set(excluded);
    ids.forEach(id => (include ? next.delete(id) : next.add(id)));
    onChange(next);
  };

  return (
    <>
      <button type="button" className="button is-quiet stores-button" popoverTarget="stores">
        Mağazalar <span className="count">{active}/{catalog.sites.length}</span>
      </button>
      <div id="stores" popover="auto" className="stores">
        <fieldset disabled={disabled}>
          <div className="stores-head">
            <legend>Aranacak mağazalar</legend>
            <button type="button" className="link" onClick={() => onChange(new Set())}>Tümünü seç</button>
            <button type="button" className="link" onClick={() => onChange(new Set(catalog.sites.map(site => site.id)))}>Temizle</button>
          </div>
          <div className="stores-grid">
            {catalog.countries.map((country) => {
              const sites = catalog.sites.filter(site => site.country === country.code);
              const selected = sites.filter(site => !excluded.has(site.id)).length;
              return (
                <div key={country.code} className="stores-group">
                  <label className="stores-country">
                    <input
                      type="checkbox"
                      checked={selected === sites.length}
                      ref={(node) => { if (node) node.indeterminate = selected > 0 && selected < sites.length; }}
                      onChange={event => toggle(sites.map(site => site.id), event.target.checked)}
                    />
                    <Flag code={country.code} /> {country.name}
                  </label>
                  {sites.map(site => (
                    <label key={site.id}>
                      <input type="checkbox" checked={!excluded.has(site.id)} onChange={event => toggle([site.id], event.target.checked)} />
                      {site.label}
                    </label>
                  ))}
                </div>
              );
            })}
          </div>
        </fieldset>
      </div>
    </>
  );
}
