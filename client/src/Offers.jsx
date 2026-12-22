import Flag from './Flag.jsx';
import { deliveryText, money, originText } from './format.js';

export function OfferList({ offers, show, currency, withCountry = false }) {
  return (
    <ul className="offers">
      {offers.map((offer, index) => (
        <li key={`${offer.link}-${index}`}>
          <a href={offer.link} target="_blank" rel="noreferrer">
            {withCountry && <Flag code={offer.site.country} />}
            <span className="offer-text">
              <span className="offer-title">{offer.title}</span>
              <span className="offer-meta">{[offer.site.label, offer.reason || offer.note, originText(offer.origin, offer.site.country), deliveryText(offer.delivery)].filter(Boolean).join(' · ')}</span>
            </span>
            <span className="offer-price">
              {offer.priceTry ? show(offer.priceTry) : 'Fiyat yok'}
              {offer.priceTry && offer.currency !== currency && <small>{money(offer.price, offer.currency, { exact: true })}</small>}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export function SimilarOffers({ offers, show, currency }) {
  if (!offers.length) return null;
  return (
    <details className="panel similar">
      <summary>Karşılaştırmaya alınmayan benzer ürünler <span className="count">{offers.length}</span></summary>
      <OfferList offers={offers} show={show} currency={currency} withCountry />
    </details>
  );
}
