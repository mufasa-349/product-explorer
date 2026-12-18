const HOME = 'TR';
// Birebir eşleşen fiyatların ortancasının bu oranından ucuz olanlar çoğunlukla
// aksesuar, taksit tutarı ya da sahte ilandır; "en ucuz" seçilmezler.
const SUSPICIOUS_RATIO = 0.4;
const MIN_PRICES_FOR_CHECK = 4;
const MIN_SIMILAR_MATCH = 50;

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function compare(siteStates, catalog) {
  const all = catalog.sites.flatMap(site => (siteStates[site.id]?.offers || []).map(offer => ({ ...offer, site })));
  const prices = all.filter(o => o.exact && o.priceTry).map(o => o.priceTry);
  const floor = prices.length >= MIN_PRICES_FOR_CHECK ? median(prices) * SUSPICIOUS_RATIO : 0;

  const exact = [];
  const similar = [];
  all.forEach((offer) => {
    if (!offer.exact) {
      if (offer.matchPercent >= MIN_SIMILAR_MATCH) similar.push(offer);
    }
    else if (!offer.priceTry) similar.push({ ...offer, reason: 'Fiyat yok' });
    else if (offer.priceTry < floor) similar.push({ ...offer, reason: 'Şüpheli düşük fiyat' });
    else exact.push(offer);
  });

  const rows = catalog.countries
    .map((country) => {
      const offers = exact.filter(o => o.site.country === country.code).sort((a, b) => a.priceTry - b.priceTry);
      return { country, offers, best: offers[0] };
    })
    .filter(row => row.best)
    .sort((a, b) => a.best.priceTry - b.best.priceTry);

  const home = rows.find(row => row.country.code === HOME) || null;
  similar.sort((a, b) => b.matchPercent - a.matchPercent || (a.priceTry ?? Infinity) - (b.priceTry ?? Infinity));
  const comparedStores = new Set(exact.map(o => o.site.id));
  return { rows, home, similar, comparedStores };
}
