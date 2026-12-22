const test = require('node:test');
const assert = require('node:assert');
const { parseDelivery } = require('./delivery');

// Kart metinleri gerçek aramalardan (22 Aralık 2026) alındı
const today = new Date(2026, 11, 22);
const card = (...rows) => rows.join('\n');

test('Amazon: ücretsiz teslimat tarihi; "en hızlı" satırı alınmaz', () => {
  assert.deepStrictEqual(
    parseDelivery('amazon_de', card('€440.17', 'Instalments available', 'FREE delivery Tue 29 Dec', 'Or fastest delivery Thu 24 Dec', 'Arrives before Christmas'), today),
    { from: '2026-12-29', to: '2026-12-29', free: true }
  );
});

test('Amazon.com: Prime tarihi değil, üye olmayanların tarihi', () => {
  assert.deepStrictEqual(
    parseDelivery('amazon', card('$379.74', 'Join Prime to get FREE delivery Wed, Dec 23', 'Or Non-members get FREE delivery Sat, Dec 26'), today),
    { from: '2026-12-26', to: '2026-12-26', free: true }
  );
});

test('Amazon: ücretli kargo ve yıl dönen aralık', () => {
  assert.deepStrictEqual(
    parseDelivery('amazon_es', card('€20.20 delivery 21 - 25 Jan', 'Delivery Rates & Policies'), today),
    { from: '2027-01-21', to: '2027-01-25', cost: '€20.20' }
  );
  assert.deepStrictEqual(
    parseDelivery('amazon_it', card('FREE delivery Mon 4 Jan'), today),
    { from: '2027-01-04', to: '2027-01-04', free: true }
  );
  assert.deepStrictEqual(
    parseDelivery('amazon_ae', card('AED 68.96 delivery 28 Dec - 2 Jan'), today),
    { from: '2026-12-28', to: '2027-01-02', cost: 'AED 68.96' }
  );
});

test('Amazon: teslimat satırı yoksa tahmin edilmez', () => {
  assert.strictEqual(parseDelivery('amazon_uk', card('£385.00', 'Delivery Rates & Policies', 'Add to basket'), today), null);
});

test('Noon: saat içinde, belirli gün ve yarın', () => {
  assert.deepStrictEqual(parseDelivery('noon', card('1,527', 'GET IN 1 HR 33 MINS'), today), { from: '2026-12-22', to: '2026-12-22' });
  assert.deepStrictEqual(parseDelivery('noon', card('Get it by 24 Dec'), today), { from: '2026-12-24', to: '2026-12-24' });
  assert.deepStrictEqual(parseDelivery('noon', card('Arrives by', 'Tomorrow'), today), { from: '2026-12-23', to: '2026-12-23' });
});

test('Skroutz: ücretsiz ve yarın; yorum içindeki sözcük sayılmaz', () => {
  assert.deepStrictEqual(parseDelivery('skroutz', card('420,79 €', 'Δωρεάν παράδοση', 'Αύριο'), today), { from: '2026-12-23', to: '2026-12-23', free: true });
  assert.deepStrictEqual(parseDelivery('skroutz', card('518,00 €', 'Δωρεάν παράδοση', 'Θα έρθει αύριο λέει'), today), { free: true });
});

test('Akakçe: yalnızca ücretsiz kargo bilinir', () => {
  assert.deepStrictEqual(parseDelivery('akakce', card('Kargo dahil en ucuz', '23.999,00 TL', 'Ücretsiz kargo')), { free: true });
  assert.strictEqual(parseDelivery('akakce', card('Kargo dahil en ucuz', '23.999,00 TL')), null);
});

test('Teslimat okumayan mağaza', () => {
  assert.strictEqual(parseDelivery('idealo', card('ab', '419,00 €'), today), null);
});
