// Bir ilan başlığının aranan ürünle birebir aynı ürün olup olmadığına karar verir.
// Ülkeler arası fiyat karşılaştırması yalnızca birebir eşleşmelerle anlamlıdır.

const UNIT_ALIASES = {
  to: 'tb', go: 'gb', inches: 'inch', inc: 'inch', zoll: 'inch', pouces: 'inch', pollici: 'inch', '"': 'inch', '″': 'inch'
};
const UNIT_PATTERN = /(\d+(?:[.,]\d+)?)[\s-]*(tb|gb|mb|to|go|mah|hz|inches|inch|inc|zoll|pouces|pollici|mm|cm|ml|kg|w|"|″)(?![\p{L}\p{N}])/gu;

const ACCESSORY_WORDS = new Set([
  'kilif', 'kilifi', 'kapak', 'koruyucu', 'case', 'cases', 'cover', 'hulle', 'schutzhulle', 'handyhulle', 'coque',
  'etui', 'custodia', 'funda', 'hoesje', 'hoes', 'husa', 'калъф', 'кеис', 'θηκη', 'protector', 'schutzfolie',
  'panzerglas', 'enclosure', 'gehause', 'strap', 'replacement', 'refill', 'yedek', 'ersatzklinge', 'ersatzteil',
  'ricambio', 'recambio', 'rechange'
]);
// Tek başına aksesuar anlamına gelmeyen sözcükler; yalnızca modelin hemen ardından
// geliyorsa ("Nano X Pod") ilanın konusu odur.
const ACCESSORY_HEADS = new Set([
  'pod', 'pouch', 'sleeve', 'holster', 'skin', 'sticker', 'film', 'folie', 'stand', 'mount', 'holder', 'dock',
  'cable', 'kabel', 'kablo', 'charger', 'adapter', 'sarj', 'ladegerat', 'chargeur', 'caricatore', 'cargador',
  'lanyard', 'keychain', 'bag', 'tasche', 'canta', 'bumper', 'grip', 'battery', 'akku', 'batarya',
  'protection', 'protectie', 'schutz', 'koruma', 'remote', 'kumanda', 'earpads', 'cushions', 'tips', 'filter'
]);
// Modelden bu kadar kelime sonra geçen "case" gibi sözcükler kutu içeriğini anlatır.
const ACCESSORY_MAX_DISTANCE = 8;
const HEAD_MAX_DISTANCE = 2;
// "... with Charging Case": bundan sonrası ürünün yanında gelenlerdir.
const CONTENTS_WORDS = new Set(['with', 'mit', 'avec', 'con', 'com', 'cu', 'met', 'ile', 'incl', 'including', 'inkl', 'includes', 'plus', 'с', 'με']);
const FILLER_WORDS = new Set(['the', 'original', 'orijinal', 'new', 'neu', 'yeni', 'nou', 'for', 'and', 'in', 'by', 'a', 'de', 'di', 'der', 'die', 'das']);
const PACK_PATTERN = /(?:^|[^\p{L}\p{N}])(?:(?:[2-9]|\d{2,})\s*-?\s*(?:er\s*-?\s*)?(?:pack|pcs|adet|li\s+paket|stuck)|pack\s+of\s+(?:[2-9]|\d{2,})|(?:family|twin|double|multi)\s*-?\s*pack|multipack)(?![\p{L}\p{N}])/u;
const COLORS = [
  ['white', 'beyaz', 'weiss', 'blanc', 'blanche', 'bianco', 'blanco', 'wit', 'alb', 'бял'],
  ['black', 'siyah', 'schwarz', 'noir', 'nero', 'negro', 'zwart', 'negru', 'черен'],
  ['blue', 'mavi', 'blau', 'bleu', 'blu', 'azul', 'blauw', 'albastru', 'син'],
  ['red', 'kirmizi', 'rot', 'rouge', 'rosso', 'rojo', 'rood', 'rosu', 'червен'],
  ['green', 'yesil', 'grun', 'vert', 'verde', 'groen', 'зелен'],
  ['pink', 'pembe', 'rosa', 'roze', 'розов'],
  ['gray', 'grey', 'gri', 'grau', 'gris', 'grigio', 'grijs', 'сив'],
  ['silver', 'gumus', 'silber', 'argent', 'argento', 'plata', 'zilver', 'argintiu', 'сребрист'],
  ['gold', 'altin', 'oro', 'goud', 'auriu', 'златист']
];
const colorOf = word => COLORS.findIndex(names => names.includes(word));
const RENEWED_WORDS = new Set([
  'renewed', 'refurbished', 'refurb', 'yenilenmis', 'generaluberholt', 'wiederaufbereitet', 'reconditionne',
  'ricondizionato', 'reacondicionado', 'gereviseerd', 'refurbisht', 'reconditionat', 'used', 'gebraucht'
]);
const BUNDLE_WORDS = new Set(['bundle', 'paket', 'paketi', 'seti', 'package']);
const VARIANT_WORDS = new Set(['pro', 'max', 'plus', 'ultra', 'mini', 'lite', 'fe', 'se', 'air', 'evo']);

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/ı/g, 'i')
    .replace(/ß/g, 'ss')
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

  // Satıcıların çoğu rengi başlığa yazmaz: yazılmamış renk eksik sayılmaz, farklı renk elenir.
  const wantedColors = q.words.map(colorOf).filter(color => color >= 0);
  const titleColors = t.words.map(colorOf).filter(color => color >= 0);
  const colorMissing = wantedColors.some(color => !titleColors.includes(color));

  const missing = q.words.filter((w) => {
    if (q.units.has(w)) return !t.units.has(w);
    return colorOf(w) < 0 && !hasWord(w, title);
  });
  const matchPercent = q.words.length ? Math.round((1 - missing.length / q.words.length) * 100) : 0;
  const normalizedTitle = normalize(rawTitle);
  const note = colorMissing ? 'Renk belirtilmemiş' : null;
  const result = (exact, reason, variant = null) => ({ exact, reason, variant, note, head, matchPercent });
  const extraWord = words => t.words.find(w => words.has(w) && !querySet.has(w));
  const modelWords = q.words.filter(w => colorOf(w) < 0);
  const modelEnd = Math.max(...modelWords.map(w => t.words.indexOf(w)));
  const contentsStart = t.words.findIndex((w, i) => i > modelEnd && CONTENTS_WORDS.has(w));
  const isContents = i => contentsStart >= 0 && i > contentsStart;
  const isAccessory = t.words.some((w, i) => {
    if (querySet.has(w) || isContents(i)) return false;
    const distance = i - modelEnd;
    if (ACCESSORY_WORDS.has(w)) return modelEnd < 0 || distance <= ACCESSORY_MAX_DISTANCE;
    return ACCESSORY_HEADS.has(w) && modelEnd >= 0 && distance > 0 && distance <= HEAD_MAX_DISTANCE;
  });
  // Modelden sonraki ilk anlamlı sözcük: "Nano X Pod" -> pod, "Nano X Hardware Wallet" -> hardware
  const head = t.words.slice(modelEnd + 1).find(w => (
    /^\p{L}{3,}$/u.test(w) && !FILLER_WORDS.has(w) && !querySet.has(w) && colorOf(w) < 0
  )) || null;
  const isFor = new RegExp(`(?:compatible with|for|fur|pour|per|para|voor|pentru|за|για)\\s+(?:(?:the|your|apple|deine?|votre|tuo|su)\\s+)*${escapeRegExp(q.words[0] || '')}(?![\\p{L}\\p{N}])`, 'u');
  if (isAccessory || (q.words[0] && isFor.test(normalizedTitle))) return result(false, 'Aksesuar');
  if (extraWord(RENEWED_WORDS)) return result(false, 'Yenilenmiş');
  if (extraWord(BUNDLE_WORDS) || (PACK_PATTERN.test(normalizedTitle) && !PACK_PATTERN.test(normalize(query)))) {
    return result(false, 'Paket satış');
  }
  if (missing.length) return result(false, `Başlıkta yok: ${missing.join(', ')}`);

  // "Nano X and Ledger Nano S Plus": fiyatın hangi modele ait olduğu belli değil
  const names = modelWords.slice(0, 2).filter(w => /^\p{L}{3,}$/u.test(w)).map(escapeRegExp).join('|');
  if (names && new RegExp(`(?:[^\\p{L}\\p{N}](?:and|und|et|e|y|o|or|oder|ou|en|of|si|ve|veya)\\s+|[&/]\\s*)(?:the\\s+)?(?:${names})(?![\\p{L}\\p{N}])`, 'u').test(normalizedTitle)) {
    return result(false, 'Birden fazla model');
  }
  if (colorMissing && titleColors.length) return result(false, 'Farklı renk');

  // "iphone 17 pro" ararken "iPhone 17 Pro Max" farklı bir üründür
  for (let i = 1; i < t.words.length; i++) {
    const word = t.words[i];
    if (VARIANT_WORDS.has(word) && !querySet.has(word) && querySet.has(t.words[i - 1]) && !q.units.has(t.words[i - 1])) {
      return result(false, `Farklı model: ${word}`, word);
    }
  }
  return result(true, null);
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = { classify };
