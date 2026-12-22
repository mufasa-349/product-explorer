import { Fragment } from 'react';
import Flag from './Flag.jsx';
import CountryDetail from './CountryDetail.jsx';
import PendingRows from './PendingRows.jsx';
import { deliveryDate, money, signedPercent } from './format.js';
import { useMediaQuery } from './useMediaQuery.js';
import { useRowPointer } from './useRowPointer.js';

// Çubukların tam genişliğe ulaştığı en küçük fark; %1'lik farklar büyük görünmesin.
const MIN_SCALE = 0.1;
// Tek bir aşırı fiyat diğer çubukları görünmez yapmasın; yüzde yine gerçek değeri gösterir.
const MAX_SCALE = 1;

export default function PriceTable({ result, pending, currency, show, selected, onSelect, onReject, inline }) {
  const { rows, home } = result;
  // Dar ekranda CSS ile gizlenen sütunlar sayılmaz, yoksa tablo boş sütun açar.
  const phone = useMediaQuery('(max-width: 600px)');
  const tablet = useMediaQuery('(max-width: 860px)');
  const pointer = useRowPointer({ anchor: inline ? selected : null, onSelect });
  const visibleColumns = phone ? 2 : tablet ? 3 : 4;
  const reference = home || rows[0];
  const ratioOf = row => row.best.priceTry / reference.best.priceTry - 1;
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, ...rows.map(row => Math.abs(ratioOf(row)))));

  return (
    <div className="panel">
      <table className="prices">
        <thead>
          <tr>
            <th scope="col">Ülke</th>
            <th scope="col" className="col-product">Ürün</th>
            <th scope="col" className="col-delta">{home || !rows.length ? 'Türkiye fiyatına göre' : 'En ucuza göre'}</th>
            <th scope="col" className="col-local is-number">Yerel fiyat</th>
            <th scope="col" className="is-number">Fiyat</th>
          </tr>
        </thead>
        <tbody {...pointer}>
          {rows.map((row) => {
            const { country, best, offers } = row;
            const ratio = ratioOf(row);
            const isReference = row === reference;
            const isSelected = selected === country.code;
            const tone = isReference || Math.round(ratio * 100) === 0 ? '' : ratio < 0 ? 'is-cheaper' : 'is-dearer';
            const deltaText = isReference ? 'Referans' : signedPercent(ratio);
            return (
              <Fragment key={country.code}>
                <tr data-code={country.code} className={`${isSelected ? 'is-selected' : ''} ${isReference ? 'is-reference' : ''}`}>
                  <th scope="row">
                    <button
                      type="button"
                      className="row-button"
                      aria-pressed={inline ? undefined : isSelected}
                      aria-expanded={inline ? isSelected : undefined}
                    >
                      <Flag code={country.code} />
                      <span>
                        <span className="row-country">{country.name}</span>
                        <span className="row-store">{best.site.label}{offers.length > 1 && `, ${offers.length} teklif`}{deliveryDate(best.delivery) && ` · ${deliveryDate(best.delivery)}`}</span>
                      </span>
                    </button>
                  </th>
                  <td className="col-product"><span className="row-title">{best.title}</span></td>
                  <td className="col-delta">
                    <div className={`delta ${tone}`}>
                      <span className="delta-track" aria-hidden="true">
                        <span className="delta-bar" style={{ width: `${Math.min(1, Math.abs(ratio) / scale) * 50}%`, [ratio < 0 ? 'right' : 'left']: '50%' }} />
                      </span>
                      <span className="delta-text">{deltaText}</span>
                    </div>
                  </td>
                  <td className="col-local is-number">{best.currency === currency ? '' : money(best.price, best.currency, { exact: true })}</td>
                  <td className="is-number row-price">
                    {show(best.priceTry)}
                    <span className={`row-delta ${tone}`}>{deltaText}</span>
                  </td>
                </tr>
                {inline && isSelected && (
                  <tr className="detail-row"><td colSpan={visibleColumns}><CountryDetail row={row} show={show} currency={currency} onReject={onReject} /></td></tr>
                )}
              </Fragment>
            );
          })}
          <PendingRows pending={pending} selected={selected} inline={inline} visibleColumns={visibleColumns} />
        </tbody>
      </table>
    </div>
  );
}
