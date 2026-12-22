import { Fragment } from 'react';
import Flag from './Flag.jsx';

// Fiyatı henüz gelmemiş ülkeler; hangi mağazanın arandığını satırda gösterir.
// Seçili ülke, fiyatı bulunamasa da listede kalır; yoksa seçim sessizce başka ülkeye geçerdi.
export function pendingCountries(catalog, states, rows, picked) {
  const priced = new Set(rows.map(row => row.country.code));
  return catalog.countries
    .filter(country => !priced.has(country.code))
    .map((country) => {
      const sites = catalog.sites.filter(site => site.country === country.code);
      const active = sites.filter(site => states[site.id]?.status === 'searching');
      const queued = sites.some(site => states[site.id]?.status === 'queued');
      return { country, active, queued };
    })
    .filter(({ country, active, queued }) => active.length || queued || country.code === picked)
    .sort((a, b) => Boolean(b.active.length) - Boolean(a.active.length) || b.queued - a.queued);
}

export function PendingDetail({ country, active, queued }) {
  const waiting = active.length > 0 || queued;
  return (
    <div className="detail">
      <p className="detail-place"><Flag code={country.code} /> {country.name}</p>
      <h2 className="detail-title">
        {waiting ? 'Fiyat bekleniyor, gelince burada açılacak.' : 'Bu ülkede birebir eşleşen fiyat bulunamadı. Nedeni aşağıdaki mağaza durumunda yazıyor.'}
      </h2>
    </div>
  );
}

function statusText({ active, queued }) {
  if (active.length) return `${active.map(site => site.label).join(', ')} aranıyor`;
  return queued ? 'Sırada' : 'Fiyat bulunamadı';
}

export default function PendingRows({ pending, selected, inline, visibleColumns }) {
  return pending.map((item) => {
    const { country, active, queued } = item;
    const isSelected = selected === country.code;
    const waiting = active.length > 0 || queued;
    const bone = width => waiting && <span className="bone" style={{ width }} />;
    return (
      <Fragment key={country.code}>
        <tr data-code={country.code} className={`pending-row ${active.length ? 'is-active' : ''} ${isSelected ? 'is-selected' : ''}`}>
          <th scope="row">
            <button type="button" className="row-button" aria-pressed={inline ? undefined : isSelected} aria-expanded={inline ? isSelected : undefined}>
              <Flag code={country.code} />
              <span>
                <span className="row-country">{country.name}</span>
                <span className="row-store">{statusText(item)}</span>
              </span>
            </button>
          </th>
          <td className="col-product">{bone('78%')}</td>
          <td className="col-delta">{bone('60%')}</td>
          <td className="col-local is-number">{bone('70%')}</td>
          <td className="is-number">{waiting && <span className="bone is-price" />}</td>
        </tr>
        {inline && isSelected && (
          <tr className="detail-row"><td colSpan={visibleColumns}><PendingDetail {...item} /></td></tr>
        )}
      </Fragment>
    );
  });
}
