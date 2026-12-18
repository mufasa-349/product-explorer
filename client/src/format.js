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
