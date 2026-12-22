// Mağazanın arama sonucu kartındaki teslimat yazısını tarihe çevirir.
// Sonuç: { from, to } (YYYY-AA-GG), ücretsizse free: true, ücretliyse cost: "€20.20".
// Kart teslimat yazmıyorsa null döner; tahmin edilmez.

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
const MONTH = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?';

function iso(date) {
  return date.toISOString().slice(0, 10);
}

function addDays(today, days) {
  const date = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
  date.setUTCDate(date.getUTCDate() + days);
  return iso(date);
}

// Yıl yazılmaz; aralık ayındaki "4 Jan" gelecek yılın ocak ayıdır.
function dayOf(today, day, monthName) {
  const month = MONTHS[monthName.slice(0, 3).toLowerCase()];
  let year = today.getFullYear();
  if (month < today.getMonth() - 1) year += 1;
  return iso(new Date(Date.UTC(year, month, Number(day))));
}

// İngilizce tarih ifadesi: "Today", "Tomorrow, 23 Dec", "Tue 29 Dec", "Wed, Dec 23", "7 - 23 Jan", "28 Dec - 2 Jan"
function englishDates(text, today) {
  if (/\btoday\b/i.test(text)) return { from: addDays(today, 0), to: addDays(today, 0) };
  if (/\btomorrow\b/i.test(text)) return { from: addDays(today, 1), to: addDays(today, 1) };
  let m = text.match(new RegExp(`(\\d{1,2})\\s+${MONTH}\\s*[-–]\\s*(\\d{1,2})\\s+${MONTH}`, 'i'));
  if (m) return { from: dayOf(today, m[1], m[2]), to: dayOf(today, m[3], m[4]) };
  m = text.match(new RegExp(`(\\d{1,2})\\s*[-–]\\s*(\\d{1,2})\\s+${MONTH}`, 'i'));
  if (m) return { from: dayOf(today, m[1], m[3]), to: dayOf(today, m[2], m[3]) };
  m = text.match(new RegExp(`\\b${MONTH}\\s+(\\d{1,2})\\b`, 'i'));
  if (m) return { from: dayOf(today, m[2], m[1]), to: dayOf(today, m[2], m[1]) };
  m = text.match(new RegExp(`\\b(\\d{1,2})\\s+${MONTH}`, 'i'));
  if (m) return { from: dayOf(today, m[1], m[2]), to: dayOf(today, m[1], m[2]) };
  return null;
}

const lines = text => String(text || '').split('\n').map(line => line.trim()).filter(Boolean);

function amazon(text, today) {
  const candidates = lines(text).filter(line => /delivery/i.test(line) && !/rates|policies|join prime|deliver(ing)? to\b|fastest/i.test(line));
  // Amazon.com önce Prime tarihini yazar; üye olmayanlarınki gerçek tarihtir.
  const line = candidates.find(entry => /non-members/i.test(entry)) || candidates[0];
  if (!line) return null;
  const dates = englishDates(line.replace(/^.*?delivery/i, ''), today);
  if (!dates) return null;
  const result = { ...dates };
  if (/free delivery/i.test(line)) result.free = true;
  else {
    const cost = line.match(/^(.*?)\s*delivery/i)?.[1].replace(/^or\s+/i, '').trim();
    if (cost && /\d/.test(cost)) result.cost = cost;
  }
  return result;
}

function noon(text, today) {
  const flat = lines(text).join(' ');
  if (/get in \d+\s*(hr|min)/i.test(flat)) return { from: addDays(today, 0), to: addDays(today, 0) };
  const m = flat.match(/(?:get it by|arrives by)\s+(today|tomorrow|[a-z]{3},?\s*\d{1,2}\s+[a-z]{3}|\d{1,2}\s+[a-z]{3})/i);
  return m ? englishDates(m[1], today) : null;
}

function skroutz(text, today) {
  const all = lines(text);
  const result = {};
  if (all.includes('Σήμερα')) Object.assign(result, { from: addDays(today, 0), to: addDays(today, 0) });
  else if (all.includes('Αύριο')) Object.assign(result, { from: addDays(today, 1), to: addDays(today, 1) });
  if (all.some(line => /^Δωρεάν (παράδοση|αποστολή)$/i.test(line))) result.free = true;
  return Object.keys(result).length ? result : null;
}

function akakce(text) {
  return lines(text).some(line => /^Ücretsiz kargo$/i.test(line)) ? { free: true } : null;
}

function parseDelivery(siteId, text, today = new Date()) {
  if (!text) return null;
  if (siteId.startsWith('amazon')) return amazon(text, today);
  if (siteId === 'noon') return noon(text, today);
  if (siteId === 'skroutz') return skroutz(text, today);
  if (siteId === 'akakce') return akakce(text);
  return null;
}

module.exports = { parseDelivery };
