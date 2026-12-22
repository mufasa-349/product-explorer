const { searchAmazon } = require('./scrapers/amazon');
const { searchAmazonAE } = require('./scrapers/amazon-ae');
const { searchAmazonDE } = require('./scrapers/amazon-de');
const { searchAmazonUK } = require('./scrapers/amazon-uk');
const { searchAmazonFR } = require('./scrapers/amazon-fr');
const { searchAmazonIT } = require('./scrapers/amazon-it');
const { searchAmazonNL } = require('./scrapers/amazon-nl');
const { searchAmazonES } = require('./scrapers/amazon-es');
const { searchEbay } = require('./scrapers/ebay');
const ebayApi = require('./ebayApi');
const { searchIdealo } = require('./scrapers/idealo');
const { searchIdealoFR } = require('./scrapers/idealo-fr');
const { searchNoon } = require('./scrapers/noon');
const { searchPricena } = require('./scrapers/pricena');
const { searchEmag } = require('./scrapers/emag');
const { searchEmagRO } = require('./scrapers/emag-ro');
const { searchToppreise } = require('./scrapers/toppreise');
const { searchDigitec } = require('./scrapers/digitec');
const { searchPazaruvaj } = require('./scrapers/pazaruvaj');
const { searchTechnomarket } = require('./scrapers/technomarket');
const { searchTechnopolis } = require('./scrapers/technopolis');
const { searchSkroutz } = require('./scrapers/skroutz');
const { searchAkakce } = require('./scrapers/akakce');

const COUNTRIES = {
  TR: 'Türkiye',
  US: 'Amerika',
  DE: 'Almanya',
  GB: 'İngiltere',
  FR: 'Fransa',
  IT: 'İtalya',
  ES: 'İspanya',
  NL: 'Hollanda',
  CH: 'İsviçre',
  AE: 'Dubai',
  BG: 'Bulgaristan',
  RO: 'Romanya',
  GR: 'Yunanistan'
};

// Sıra önemli: aramalar bu sırayla başlar. Türkiye karşılaştırmanın referansı
// olduğu için ilk sırada.
// runOn: 'server' olan mağazaya ev bağlantısından erişilemiyor, VPS'ten erişiliyor;
// ev bilgisayarı bağlıyken de onu VPS arar.
const SITES = [
  { id: 'akakce', label: 'Akakçe', country: 'TR', search: searchAkakce, url: q => `https://www.akakce.com/arama/?q=${q}` },
  { id: 'amazon', label: 'Amazon.com', country: 'US', search: searchAmazon, url: q => `https://www.amazon.com/s?k=${q}` },
  { id: 'amazon_de', label: 'Amazon.de', country: 'DE', search: searchAmazonDE, url: q => `https://www.amazon.de/s?k=${q}` },
  { id: 'idealo', label: 'Idealo.de', country: 'DE', search: searchIdealo, url: q => `https://www.idealo.de/preisvergleich/MainSearchProductCategory.html?q=${q}` },
  { id: 'amazon_uk', label: 'Amazon.co.uk', country: 'GB', search: searchAmazonUK, url: q => `https://www.amazon.co.uk/s?k=${q}` },
  { id: 'amazon_fr', label: 'Amazon.fr', country: 'FR', search: searchAmazonFR, url: q => `https://www.amazon.fr/s?k=${q}` },
  { id: 'amazon_ae', label: 'Amazon.ae', country: 'AE', search: searchAmazonAE, url: q => `https://www.amazon.ae/s?k=${q}` },
  { id: 'amazon_it', label: 'Amazon.it', country: 'IT', search: searchAmazonIT, url: q => `https://www.amazon.it/s?k=${q}` },
  { id: 'amazon_nl', label: 'Amazon.nl', country: 'NL', search: searchAmazonNL, url: q => `https://www.amazon.nl/s?k=${q}` },
  { id: 'amazon_es', label: 'Amazon.es', country: 'ES', search: searchAmazonES, url: q => `https://www.amazon.es/s?k=${q}` },
  { id: 'digitec', label: 'Digitec', country: 'CH', search: searchDigitec, url: q => `https://www.digitec.ch/en/search?q=${q}` },
  { id: 'emag_ro', label: 'eMAG.ro', country: 'RO', search: searchEmagRO, url: q => `https://www.emag.ro/search/${q}` },
  { id: 'emag', label: 'eMAG.bg', country: 'BG', search: searchEmag, url: q => `https://www.emag.bg/search/${q}` },
  { id: 'skroutz', label: 'Skroutz', country: 'GR', search: searchSkroutz, url: q => `https://www.skroutz.gr/search?keyphrase=${q}` },
  { id: 'noon', label: 'Noon', country: 'AE', search: searchNoon, url: q => `https://www.noon.com/uae-en/search/?q=${q}` },
  { id: 'idealo_fr', label: 'Idealo.fr', country: 'FR', search: searchIdealoFR, url: q => `https://www.idealo.fr/prechcat.html?q=${q}` },
  { id: 'technomarket', label: 'Technomarket', country: 'BG', search: searchTechnomarket, url: q => `https://www.technomarket.bg/search?query=${q}` },
  // eBay anahtarı varsa API kullanılır: engellenmez, IP'ye bağlı olmadığı için sunucuda çalışır
  ebayApi.enabled
    ? { id: 'ebay', runOn: 'server', label: 'eBay.com', country: 'US', search: ebayApi.searchEbayUS, url: q => `https://www.ebay.com/sch/i.html?_nkw=${q}` }
    : { id: 'ebay', label: 'eBay', country: 'US', search: searchEbay, url: q => `https://www.ebay.com/sch/i.html?_nkw=${q}` },
  ...(ebayApi.enabled ? [{ id: 'ebay_de', runOn: 'server', label: 'eBay.de', country: 'DE', search: ebayApi.searchEbayDE, url: q => `https://www.ebay.de/sch/i.html?_nkw=${q}` }] : []),
  { id: 'toppreise', label: 'Toppreise', country: 'CH', search: searchToppreise, url: q => `https://www.toppreise.ch/browse?q=${q}` },
  { id: 'pricena', label: 'Pricena', country: 'AE', search: searchPricena, url: q => `https://ae.pricena.com/en/search/?s=${q}` },
  { id: 'pazaruvaj', label: 'Pazaruvaj', country: 'BG', search: searchPazaruvaj, url: q => `https://www.pazaruvaj.com/s/?q=${q}` },
  { id: 'technopolis', runOn: 'server', label: 'Technopolis', country: 'BG', search: searchTechnopolis, url: q => `https://www.technopolis.bg/bg/search/${q}` }
];

module.exports = { COUNTRIES, SITES };
