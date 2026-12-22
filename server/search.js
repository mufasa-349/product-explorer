const { withBrowserScope } = require('./browser');
const { classify } = require('./match');
const { parseDelivery } = require('./delivery');
const { computeImageHash, addImageSimilarity } = require('./imageSimilarity');

const SITE_TIMEOUT_MS = parseInt(process.env.SITE_TIMEOUT_MS, 10) || 45000;
const CONCURRENCY = parseInt(process.env.SEARCH_CONCURRENCY, 10) || 4;

// Sınır tüm aramalar için ortaktır: iki kişi aynı anda arasa da CONCURRENCY aşılmaz.
let freeSlots = CONCURRENCY;
const waiting = [];

function acquireSlot() {
  if (freeSlots > 0) {
    freeSlots -= 1;
    return Promise.resolve();
  }
  return new Promise(resolve => waiting.push(resolve));
}

function releaseSlot() {
  const next = waiting.shift();
  if (next) next();
  else freeSlots += 1;
}

function toOffer(product, site, query, rates) {
  const amount = parseFloat(product.price);
  const currency = (product.currency || '').toUpperCase();
  const hasPrice = amount > 0;
  const { exact, reason, variant, note, head, matchPercent } = classify(query, product.title);
  return {
    title: product.title,
    link: product.link,
    // Tembel yüklenen görsellerde sayfada yalnızca yer tutucu bulunur
    image: product.image && !/placeholder/i.test(product.image) ? product.image : null,
    price: hasPrice ? amount : null,
    currency,
    priceTry: hasPrice && rates[currency] ? amount * rates[currency] : null,
    exact,
    reason,
    variant,
    note,
    head,
    matchPercent,
    delivery: product.delivery || parseDelivery(site.id, product.cardText),
    // Satıcının bulunduğu ülke (eBay); mağazanın ülkesinden farklı olabilir
    origin: product.origin || null,
    // Mağazanın kendi bilgisinden gelen güvensizlik nedeni; karşılaştırmaya alınmaz
    warning: product.warning || null
  };
}

async function searchSite(site, query, { rates, referenceHash, signal }) {
  const startedAt = Date.now();
  const outcome = { site: site.id, status: 'ok', offers: [] };
  try {
    const { value: products, blocked } = await withBrowserScope(() => site.search(query), { timeoutMs: SITE_TIMEOUT_MS, signal });
    const seen = new Set();
    outcome.offers = products
      .map(product => toOffer(product, site, query, rates))
      .filter((offer) => {
        const key = `${offer.title}|${offer.price}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    if (referenceHash) await addImageSimilarity(outcome.offers, referenceHash);
    if (!outcome.offers.length) outcome.status = 'empty';
    outcome.limited = blocked;
  } catch (error) {
    if (['blocked', 'timeout', 'cancelled', 'launch'].includes(error.code)) outcome.status = error.code;
    else if (error.message === 'Ürün bulunamadı') outcome.status = 'empty';
    else if (error.message === 'Siteye erişilemedi') outcome.status = 'timeout';
    else {
      outcome.status = 'error';
      console.error(`[${site.id}] ${error.stack}`);
    }
  }
  outcome.ms = Date.now() - startedAt;
  return outcome;
}

async function runSearch({ query, sites, rates, imageBuffer, signal, onStart = () => {}, onResult = () => {} }) {
  let referenceHash = null;
  let imageWarning = null;
  if (imageBuffer) {
    try {
      referenceHash = await computeImageHash(imageBuffer);
    } catch (e) {
      imageWarning = 'Bu görsel okunamadı, arama görselsiz yapıldı.';
    }
  }

  await Promise.all(sites.map(async (site) => {
    await acquireSlot();
    try {
      if (signal?.aborted) return;
      onStart(site);
      const options = { rates, referenceHash, signal };
      let outcome = await searchSite(site, query, options);
      // Bilgisayar yoğunken Chrome açılamayabiliyor; mağazanın suçu değil, bir kez daha dene
      if (outcome.status === 'launch') outcome = await searchSite(site, query, options);
      if (outcome.status === 'launch') outcome.status = 'error';
      if (!signal?.aborted) onResult(outcome);
    } finally {
      releaseSlot();
    }
  }));
  return { imageWarning };
}

module.exports = { runSearch };
