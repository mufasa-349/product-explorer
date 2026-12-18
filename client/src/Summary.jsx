import Flag from './Flag.jsx';
import { signedPercent } from './format.js';

function SummarySkeleton({ finished, total }) {
  return (
    <dl className="summary">
      {['En düşük fiyat', 'Türkiye fiyatı', "Türkiye'ye göre fark"].map((label, index) => (
        <div key={label} className={index === 0 ? 'summary-main' : ''}>
          <dt>{label}</dt>
          <dd><span className="bone is-figure" /></dd>
          <dd className="summary-note"><span className="bone" style={{ width: '55%' }} /></dd>
        </div>
      ))}
      <div>
        <dt>Kapsam</dt>
        <dd>{finished}/{total}</dd>
        <dd className="summary-note">mağaza tarandı</dd>
      </div>
    </dl>
  );
}

export default function Summary({ result, show, searching, finished, total }) {
  const { rows, home, comparedStores } = result;
  const best = rows[0];
  if (!best) return <SummarySkeleton finished={finished} total={total} />;
  const gap = home && best && best !== home ? best.best.priceTry - home.best.priceTry : null;

  return (
    <dl className="summary">
      <div className="summary-main">
        <dt>{searching ? 'Şu ana kadarki en düşük fiyat' : 'En düşük fiyat'}</dt>
        <dd>{show(best.best.priceTry)}</dd>
        <dd className="summary-note"><Flag code={best.country.code} /> {best.country.name}, {best.best.site.label}</dd>
      </div>
      <div>
        <dt>Türkiye fiyatı</dt>
        <dd>{home ? show(home.best.priceTry) : 'Yok'}</dd>
        <dd className="summary-note">{home ? home.best.site.label : 'Birebir eşleşme bulunamadı'}</dd>
      </div>
      <div>
        <dt>Türkiye'ye göre fark</dt>
        <dd className={gap ? 'is-cheaper' : ''}>{gap ? `−${show(-gap)}` : home ? 'Yok' : '–'}</dd>
        <dd className="summary-note">
          {gap ? `${signedPercent(gap / home.best.priceTry)}, kargo ve gümrük hariç` : home ? (rows.length > 1 ? 'En ucuzu Türkiye' : 'Karşılaştırılacak ülke yok') : 'Türkiye fiyatı gerekli'}
        </dd>
      </div>
      <div>
        <dt>Kapsam</dt>
        <dd>{rows.length} ülke</dd>
        <dd className="summary-note">{searching ? `${finished}/${total} mağaza tarandı` : `${total} mağazanın ${comparedStores.size} tanesinde bulundu`}</dd>
      </div>
    </dl>
  );
}
