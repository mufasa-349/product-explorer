// eBay Browse API: tarayıcı açmadan arar, satıcının ülkesini ve verilen posta
// koduna göre kargo ücreti ile tahmini teslimat tarihini döndürür.
// Anahtarlar ortam değişkenlerinden ya da ~/.product-explorer-ebay dosyasından okunur
// (EBAY_ENV, EBAY_CLIENT_ID, EBAY_CLIENT_SECRET); repoya konmaz.
const fs = require('fs');
const os = require('os');
const path = require('path');

const FILE = process.env.EBAY_CREDENTIALS_FILE || path.join(os.homedir(), '.product-explorer-ebay');
const SEARCH_LIMIT = 30;
// Teslimat tarihi yalnızca ürün ayrıntısında var; her aramada bu kadar ilan için sorulur.
const DETAIL_LIMIT = 10;
const TIMEOUT_MS = 15000;
// Bu kadar az değerlendirmesi ya da düşük olumlu oranı olan satıcı, en ucuz diye öne çıkarılmaz;
// sahte veya kurcalanmış ürün en çok bu hesaplardan satılıyor.
const MIN_SELLER_SCORE = 20;
const MIN_SELLER_PERCENT = 97;

function readCredentials() {
  const values = { ...process.env };
  try {
    fs.readFileSync(FILE, 'utf8').split('\n').forEach((line) => {
      const [, key, value] = line.match(/^\s*(EBAY_\w+)\s*=\s*(.*?)\s*$/) || [];
      if (key && !process.env[key]) values[key] = value;
    });
  } catch (e) {
    // Dosya yoksa ortam değişkenleri kullanılır
  }
  const { EBAY_CLIENT_ID: id, EBAY_CLIENT_SECRET: secret } = values;
  if (!id || !secret) return null;
  const sandbox = (values.EBAY_ENV || 'production') === 'sandbox';
  return { id, secret, sandbox, base: sandbox ? 'https://api.sandbox.ebay.com' : 'https://api.ebay.com' };
}

const credentials = readCredentials();
// Sandbox'taki ilanlar sahtedir; yalnızca açıkça istenirse aramaya katılır.
const enabled = Boolean(credentials && (!credentials.sandbox || process.env.EBAY_ALLOW_SANDBOX === '1'));

let token = null;

async function getToken() {
  if (token && token.expiresAt > Date.now() + 60000) return token.value;
  const response = await fetch(`${credentials.base}/identity/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${credentials.id}:${credentials.secret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: `grant_type=client_credentials&scope=${encodeURIComponent('https://api.ebay.com/oauth/api_scope')}`,
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) throw new Error(`eBay oturumu açılamadı (${response.status})`);
  token = { value: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  return token.value;
}

async function call(pathname, { marketplace, country, zip }) {
  const response = await fetch(`${credentials.base}${pathname}`, {
    headers: {
      Authorization: `Bearer ${await getToken()}`,
      'X-EBAY-C-MARKETPLACE-ID': marketplace,
      'X-EBAY-C-ENDUSERCTX': `contextualLocation=${encodeURIComponent(`country=${country},zip=${zip}`)}`
    },
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (response.status === 401) token = null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`eBay ${response.status}: ${data.errors?.[0]?.message || 'yanıt alınamadı'}`);
  return data;
}

const day = value => value && value.slice(0, 10);

// En ucuz kargo seçeneğinin tarihleri; ücret sıfırsa ücretsiz sayılır.
function toDelivery(options = []) {
  const priced = options.filter(option => option.shippingCost);
  const [cheapest] = priced.sort((a, b) => Number(a.shippingCost.value) - Number(b.shippingCost.value));
  if (!cheapest) return null;
  const delivery = {};
  if (cheapest.minEstimatedDeliveryDate) {
    delivery.from = day(cheapest.minEstimatedDeliveryDate);
    delivery.to = day(cheapest.maxEstimatedDeliveryDate) || delivery.from;
  }
  const cost = Number(cheapest.shippingCost.value);
  if (cost === 0) delivery.free = true;
  else delivery.cost = `${cheapest.shippingCost.currency} ${cost.toFixed(2)}`;
  return delivery;
}

async function searchEbayApi(query, place) {
  // 1000: açılmamış yeni ürün. "conditions:{NEW}" kutusu açılmış ürünleri de getiriyor.
  const filter = 'buyingOptions:{FIXED_PRICE},conditionIds:{1000}';
  const params = new URLSearchParams({ q: query, limit: String(SEARCH_LIMIT), filter });
  const { itemSummaries = [] } = await call(`/buy/browse/v1/item_summary/search?${params}`, place);

  const details = await Promise.all(itemSummaries.slice(0, DETAIL_LIMIT).map(item => (
    call(`/buy/browse/v1/item/${encodeURIComponent(item.itemId)}`, place).catch(() => null)
  )));

  return itemSummaries.map((item, index) => {
    const detail = details[index];
    const score = Number(item.seller?.feedbackScore);
    const percent = Number(item.seller?.feedbackPercentage);
    const weakSeller = item.seller && (!(score >= MIN_SELLER_SCORE) || !(percent >= MIN_SELLER_PERCENT));
    return {
      title: item.title,
      price: item.price?.value,
      currency: item.price?.currency,
      link: item.itemWebUrl,
      image: item.image?.imageUrl || item.thumbnailImages?.[0]?.imageUrl || null,
      delivery: toDelivery(detail?.shippingOptions || item.shippingOptions),
      origin: (detail || item).itemLocation?.country || null,
      ...(weakSeller && { warning: 'Az puanlı satıcı' })
    };
  });
}

// Her pazar yeri kendi ülkesindeki bir posta koduna teslimatla sorulur.
const searchEbayUS = query => searchEbayApi(query, { marketplace: 'EBAY_US', country: 'US', zip: '90075' });
const searchEbayDE = query => searchEbayApi(query, { marketplace: 'EBAY_DE', country: 'DE', zip: '12043' });

module.exports = { enabled, sandbox: Boolean(credentials?.sandbox), searchEbayUS, searchEbayDE, toDelivery };
