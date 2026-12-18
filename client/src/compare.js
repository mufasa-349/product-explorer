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

// Aranan adla hiç ilan yoksa ve mağazalar ürünü ek bir adla satıyorsa ("5.0" yerine
// "5.0 Ultra") o adı bul. Arama sürerken erken karar vermemek için iki mağaza bekle.
function findSoldAs(offers, finished) {
  if (offers.some(offer => offer.exact && offer.priceTry)) return null;
  const stores = new Map();
  offers.filter(offer => offer.variant && offer.priceTry).forEach((offer) => {
    stores.set(offer.variant, (stores.get(offer.variant) || new Set()).add(offer.site.id));
  });
  const [top] = [...stores].sort((a, b) => b[1].size - a[1].size);
  return top && (finished || top[1].size >= 2) ? top[0] : null;
}

export function compare(siteStates, catalog, finished) {
  const all = catalog.sites.flatMap(site => (siteStates[site.id]?.offers || []).map(offer => ({ ...offer, site })));
  const soldAs = findSoldAs(all, finished);
  const isMatch = offer => offer.exact || (soldAs && offer.variant === soldAs);
  const prices = all.filter(o => isMatch(o) && o.priceTry).map(o => o.priceTry);
  const floor = prices.length >= MIN_PRICES_FOR_CHECK ? median(prices) * SUSPICIOUS_RATIO : 0;

  const exact = [];
  const similar = [];
  all.forEach((offer) => {
    if (!isMatch(offer)) {
      if (offer.matchPercent >= MIN_SIMILAR_MATCH) similar.push(offer);
    }
    else if (!offer.priceTry) similar.push({ ...offer, reason: 'Fiyat yok' });
    else if (offer.priceTry < floor) similar.push({ ...offer, reason: 'Şüpheli düşük fiyat' });
    else exact.push({ ...offer, reason: null });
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
  return { rows, home, similar, comparedStores, soldAs };
}
