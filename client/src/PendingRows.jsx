import Flag from './Flag.jsx';

// Fiyatı henüz gelmemiş ülkeler; hangi mağazanın arandığını satırda gösterir.
export function pendingCountries(catalog, states, rows) {
  const priced = new Set(rows.map(row => row.country.code));
  return catalog.countries
    .filter(country => !priced.has(country.code))
    .map((country) => {
      const sites = catalog.sites.filter(site => site.country === country.code);
      const active = sites.filter(site => states[site.id]?.status === 'searching');
      const queued = sites.some(site => states[site.id]?.status === 'queued');
      return { country, active, queued };
    })
    .filter(({ active, queued }) => active.length || queued)
    .sort((a, b) => Boolean(b.active.length) - Boolean(a.active.length));
}

export default function PendingRows({ pending }) {
  return pending.map(({ country, active }) => (
    <tr key={country.code} className={active.length ? 'pending-row is-active' : 'pending-row'}>
      <th scope="row">
        <span className="row-button">
          <Flag code={country.code} />
          <span>
            <span className="row-country">{country.name}</span>
            <span className="row-store">{active.length ? `${active.map(site => site.label).join(', ')} aranıyor` : 'Sırada'}</span>
          </span>
        </span>
      </th>
      <td className="col-product"><span className="bone" style={{ width: '78%' }} /></td>
      <td className="col-delta"><span className="bone" style={{ width: '60%' }} /></td>
      <td className="col-local is-number"><span className="bone" style={{ width: '70%' }} /></td>
      <td className="is-number"><span className="bone is-price" /></td>
    </tr>
  ));
}
