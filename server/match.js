// Bir ilan başlığının aranan ürünle birebir aynı ürün olup olmadığına karar verir.
// Ülkeler arası fiyat karşılaştırması yalnızca birebir eşleşmelerle anlamlıdır.

const UNIT_ALIASES = {
  to: 'tb', go: 'gb', inches: 'inch', inc: 'inch', zoll: 'inch', pouces: 'inch', pollici: 'inch', '"': 'inch', '″': 'inch'
};
const UNIT_PATTERN = /(\d+(?:[.,]\d+)?)[\s-]*(tb|gb|mb|to|go|mah|hz|inches|inch|inc|zoll|pouces|pollici|mm|cm|ml|kg|w|"|″)(?![\p{L}\p{N}])/gu;

const ACCESSORY_WORDS = new Set([
  'kilif', 'kilifi', 'kapak', 'koruyucu', 'case', 'cases', 'cover', 'hulle', 'schutzhulle', 'handyhulle', 'coque',
  'etui', 'custodia', 'funda', 'hoesje', 'hoes', 'husa', 'калъф', 'кеис', 'θηκη', 'protector', 'schutzfolie',
  'panzerglas', 'enclosure', 'gehause', 'strap'
]);
const RENEWED_WORDS = new Set([
  'renewed', 'refurbished', 'refurb', 'yenilenmis', 'generaluberholt', 'wiederaufbereitet', 'reconditionne',
  'ricondizionato', 'reacondicionado', 'gereviseerd', 'refurbisht', 'reconditionat', 'used', 'gebraucht'
]);
const BUNDLE_WORDS = new Set(['bundle', 'paket', 'paketi', 'seti']);
const VARIANT_WORDS = new Set(['pro', 'max', 'plus', 'ultra', 'mini', 'lite', 'fe', 'se', 'air', 'evo']);

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/ı/g, 'i')
    .replace(/[™®©]/g, ' ');
}

function canonicalUnit(number, rawUnit) {
  const unit = UNIT_ALIASES[rawUnit] || rawUnit;
  const value = parseFloat(number.replace(',', '.'));
  if (unit === 'gb' && value >= 1000) {
    const terabytes = value % 1024 === 0 ? value / 1024 : value / 1000;
    return `${terabytes}tb`;
  }
  return `${value}${unit}`;
}

function tokenize(text) {
  const units = new Set();
  const rest = normalize(text).replace(UNIT_PATTERN, (_, number, unit) => {
    const token = canonicalUnit(number, unit);
    units.add(token);
    return ` ${token} `;
  });
  const words = rest.split(/[^\p{L}\p{N}.]+/u).map(w => w.replace(/^\.+|\.+$/g, '')).filter(Boolean);
  return { words, units };
}

function hasWord(word, title) {
  if (title.set.has(word)) return true;
  // "wh-1000xm5" ile "WH1000XM5" gibi bitişik/ayrık yazılan model kodları
  const isModelCode = word.length >= 4 && /\d/.test(word) && /\p{L}/u.test(word);
  return isModelCode && title.squashed.includes(word);
}

function classify(query, rawTitle) {
  const q = tokenize(query);
  const t = tokenize(rawTitle);
  // "990PRO" -> "990" + "pro", "WH1000XM5" -> "wh" + ...
  const pieces = t.words
    .filter(w => !t.units.has(w))
    .flatMap(w => w.match(/\d{3,}|\p{L}{2,}/gu) || []);
  const title = { set: new Set([...t.words, ...pieces]), squashed: t.words.join('') };
  const querySet = new Set(q.words);

  const missing = q.words.filter(w => (q.units.has(w) ? !t.units.has(w) : !hasWord(w, title)));
  const matchPercent = q.words.length ? Math.round((1 - missing.length / q.words.length) * 100) : 0;
  const result = (exact, reason) => ({ exact, reason, matchPercent });
  const extraWord = words => t.words.find(w => words.has(w) && !querySet.has(w));

  const isFor = new RegExp(`(?:compatible with|for|fur|pour|per|para|voor|pentru|за|για)\\s+(?:the\\s+|apple\\s+)?${escapeRegExp(q.words[0] || '')}(?![\\p{L}\\p{N}])`, 'u');
  if (extraWord(ACCESSORY_WORDS) || (q.words[0] && isFor.test(normalize(rawTitle)))) return result(false, 'Aksesuar');
  if (extraWord(RENEWED_WORDS)) return result(false, 'Yenilenmiş');
  if (extraWord(BUNDLE_WORDS)) return result(false, 'Paket satış');
  if (missing.length) return result(false, `Başlıkta yok: ${missing.join(', ')}`);

  // "iphone 17 pro" ararken "iPhone 17 Pro Max" farklı bir üründür
  for (let i = 1; i < t.words.length; i++) {
    const word = t.words[i];
    if (VARIANT_WORDS.has(word) && !querySet.has(word) && querySet.has(t.words[i - 1]) && !q.units.has(t.words[i - 1])) {
      return result(false, `Farklı model: ${word}`);
    }
  }
  return result(true, null);
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = { classify };
