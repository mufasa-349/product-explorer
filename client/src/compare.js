const HOME = 'TR';
// Birebir eşleşen fiyatların ortancasının bu oranından ucuz olanlar çoğunlukla
// aksesuar, taksit tutarı ya da sahte ilandır; "en ucuz" seçilmezler.
const SUSPICIOUS_RATIO = 0.4;
const MIN_PRICES_FOR_CHECK = 4;
// Ortanca mağaza başına alınır; tek mağazanın onlarca ilanı onu kendi seviyesine çekmesin.
const MIN_STORES_FOR_CHECK = 3;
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

// Sözcük listelerinin bilmediği yan ürünleri yakalar: modelden sonra aynı sözcüğü
// taşıyan ilanlar ("... Pod") topluca diğerlerinden çok ucuzsa başka bir üründür.
const ODD_GROUP_RATIO = 0.6;

function findOddHeads(offers) {
  const groups = new Map();
  offers.filter(offer => offer.head).forEach((offer) => {
    groups.set(offer.head, [...(groups.get(offer.head) || []), offer.priceTry]);
  });
  const odd = new Set();
  groups.forEach((prices, head) => {
    const others = offers.filter(offer => offer.head !== head).map(offer => offer.priceTry);
    const isMinority = prices.length < others.length;
    if (isMinority && others.length >= MIN_PRICES_FOR_CHECK && median(prices) < median(others) * ODD_GROUP_RATIO) odd.add(head);
  });
  return odd;
}

export function offerKey(offer) {
  return `${offer.site.id}|${offer.title}`;
}

export function compare(siteStates, catalog, finished, rejected = new Set()) {
  const all = catalog.sites.flatMap(site => (siteStates[site.id]?.offers || []).map(offer => ({ ...offer, site })));
  const soldAs = findSoldAs(all, finished);
  const isMatch = offer => offer.exact || (soldAs && offer.variant === soldAs);
  const matches = all.filter(o => isMatch(o) && o.priceTry && !o.warning && !rejected.has(offerKey(o)));
  const oddHeads = findOddHeads(matches);
  const byStore = new Map();
  matches.forEach(o => byStore.set(o.site.id, [...(byStore.get(o.site.id) || []), o.priceTry]));
  const storeMedians = [...byStore.values()].map(median);
  const enough = storeMedians.length >= MIN_STORES_FOR_CHECK && matches.length >= MIN_PRICES_FOR_CHECK;
  const floor = enough ? median(storeMedians) * SUSPICIOUS_RATIO : 0;

  const exact = [];
  const similar = [];
  all.forEach((offer) => {
    if (!isMatch(offer)) {
      if (offer.matchPercent >= MIN_SIMILAR_MATCH) similar.push(offer);
    }
    else if (!offer.priceTry) similar.push({ ...offer, reason: 'Fiyat yok' });
    else if (rejected.has(offerKey(offer))) similar.push({ ...offer, reason: 'Siz çıkardınız' });
    else if (offer.warning) similar.push({ ...offer, reason: offer.warning });
    else if (oddHeads.has(offer.head)) similar.push({ ...offer, reason: 'Farklı ürün olabilir' });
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
