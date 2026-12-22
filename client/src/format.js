const SYMBOL_CURRENCIES = new Set(['TRY', 'USD', 'EUR', 'GBP']);

export function money(amount, currency, { exact = false } = {}) {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency,
    currencyDisplay: SYMBOL_CURRENCIES.has(currency) ? 'narrowSymbol' : 'code',
    minimumFractionDigits: exact ? 2 : 0,
    maximumFractionDigits: exact ? 2 : 0
  }).format(amount);
}

export function fromTry(amountTry, currency, rates) {
  return amountTry / (rates?.rates?.[currency] || 1);
}

export function percent(ratio) {
  return new Intl.NumberFormat('tr-TR', { style: 'percent', maximumFractionDigits: 0 }).format(ratio);
}

// "−%17", "+%3"
export function signedPercent(ratio) {
  const rounded = Math.round(ratio * 100);
  if (rounded === 0) return '%0';
  return `${rounded < 0 ? '−' : '+'}${percent(Math.abs(ratio))}`;
}

const dayFormat = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const regionNames = new Intl.DisplayNames(['tr'], { type: 'region' });

function localDay(offset) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function dayName(iso) {
  if (iso === localDay(0)) return 'Bugün';
  if (iso === localDay(1)) return 'Yarın';
  return dayFormat.format(new Date(`${iso}T00:00:00Z`));
}

// "24 Ara", "21–25 Oca", "Yarın"; mağaza tarih yazmadıysa null
export function deliveryDate(delivery) {
  if (!delivery?.from) return null;
  if (delivery.to === delivery.from) return dayName(delivery.from);
  const [from, to] = [delivery.from, delivery.to].map(day => new Date(`${day}T00:00:00Z`));
  if (from.getUTCMonth() === to.getUTCMonth()) return `${from.getUTCDate()}–${dayFormat.format(to)}`;
  return `${dayName(delivery.from)} – ${dayName(delivery.to)}`;
}

// "Teslimat 24 Ara, ücretsiz", "Teslimat 21–25 Oca, kargo €20.20", "Ücretsiz kargo"
export function deliveryText(delivery) {
  if (!delivery) return null;
  const date = deliveryDate(delivery);
  const cost = delivery.free ? 'ücretsiz' : delivery.cost ? `kargo ${delivery.cost}` : null;
  if (date) return [`Teslimat ${date}`, cost].filter(Boolean).join(', ');
  return delivery.free ? 'Ücretsiz kargo' : cost && `Kargo ${delivery.cost}`;
}

export function originText(origin, storeCountry) {
  if (!origin || origin === storeCountry) return null;
  return `${regionNames.of(origin)} çıkışlı`;
}
