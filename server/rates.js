// 1 birim yabancı para kaç TL. Canlı kur alınamazsa yedek değerler kullanılır.
// .env / ortam değişkeni ile verilen kur (örn. USD_TO_TRY_RATE) her zaman önceliklidir.
const FALLBACK = { USD: 51.4, EUR: 55.1, GBP: 65.7, CHF: 59.2, AED: 14.0, RON: 10.3 };
const SOURCE_URL = 'https://open.er-api.com/v6/latest/TRY';
const TTL_MS = 6 * 60 * 60 * 1000;
const RETRY_MS = 5 * 60 * 1000;

let cached = null;

function withOverrides(rates) {
  const result = { TRY: 1, ...rates };
  for (const code of Object.keys(FALLBACK)) {
    const override = parseFloat(process.env[`${code}_TO_TRY_RATE`]);
    if (override > 0) result[code] = override;
  }
  return result;
}

async function getRates() {
  if (cached && Date.now() < cached.expiresAt) return cached.value;
  try {
    const response = await fetch(SOURCE_URL, { signal: AbortSignal.timeout(5000) });
    const data = await response.json();
    if (data.result !== 'success') throw new Error('Kur servisi hata döndürdü');
    const rates = {};
    for (const code of Object.keys(FALLBACK)) {
      if (!(data.rates[code] > 0)) throw new Error(`${code} kuru yok`);
      rates[code] = 1 / data.rates[code];
    }
    cached = {
      value: { live: true, updatedAt: new Date(data.time_last_update_unix * 1000).toISOString(), rates: withOverrides(rates) },
      expiresAt: Date.now() + TTL_MS
    };
  } catch (error) {
    console.error(`[KUR] Canlı kur alınamadı: ${error.message}`);
    cached = {
      value: cached?.value || { live: false, updatedAt: null, rates: withOverrides(FALLBACK) },
      expiresAt: Date.now() + RETRY_MS
    };
  }
  return cached.value;
}

module.exports = { getRates };
