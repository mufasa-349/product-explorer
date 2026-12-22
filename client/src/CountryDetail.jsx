import Flag from './Flag.jsx';
import { OfferList } from './Offers.jsx';
import { deliveryText, money, originText, percent } from './format.js';

export function CountryDetailSkeleton() {
  return (
    <div className="detail" aria-hidden="true">
      <div className="detail-image is-loading"><span className="bone" /></div>
      <span className="bone" style={{ width: '45%' }} />
      <span className="bone" style={{ width: '92%' }} />
      <span className="bone is-figure" />
      <p className="detail-place">İlk fiyat geldiğinde ürün burada görünecek.</p>
    </div>
  );
}

export default function CountryDetail({ row, show, currency, onReject }) {
  const { country, best, offers } = row;
  const image = best.image || offers.find(offer => offer.image)?.image;
  return (
    <div className="detail">
      {image && (
        <div className="detail-image" key={image}>
          <img src={image} alt="" onError={(event) => { event.target.parentElement.hidden = true; }} />
        </div>
      )}
      <p className="detail-place"><Flag code={country.code} /> {country.name}, {best.site.label}{best.note && ` (${best.note.toLocaleLowerCase('tr')})`}</p>
      <h2 className="detail-title">{best.title}</h2>
      <p className="detail-price">
        {show(best.priceTry)}
        {best.currency !== currency && <small>{money(best.price, best.currency, { exact: true })}</small>}
      </p>
      {(best.delivery || originText(best.origin, best.site.country)) && (
        <p className="detail-delivery">{[originText(best.origin, best.site.country), deliveryText(best.delivery)].filter(Boolean).join(' · ')}</p>
      )}
      {best.imageSimilarity != null && <p className="detail-place">Referans görsele benzerlik: {percent(best.imageSimilarity / 100)}</p>}
      <a className="button" href={best.link} target="_blank" rel="noreferrer">{best.site.label} sayfasını aç</a>
      <button type="button" className="link detail-reject" onClick={() => onReject(best)}>Aradığım ürün bu değil, çıkar</button>
      {offers.length > 1 && (
        <>
          <h3>{country.name} içindeki diğer teklifler</h3>
          <OfferList offers={offers.slice(1)} show={show} currency={currency} />
        </>
      )}
    </div>
  );
}
