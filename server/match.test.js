const test = require('node:test');
const assert = require('node:assert');
const { classify } = require('./match');

const cases = [
  ['samsung 990 pro 2tb', 'Samsung 990 PRO NVMe M.2 SSD, 2 TB, PCIe 4.0, 7450 MB/s', true],
  ['samsung 990 pro 2tb', 'Samsung 990 PRO M.2 2000GB PCI Express 4.0 V-NAND MLC', true],
  ['samsung 990 pro 2tb', 'Samsung Disque SSD Interne 990 Pro, 2 To', true],
  ['samsung 990 pro 2tb', 'Samsung 990PRO 2TB', true],
  ['samsung 990 pro 2tb', 'Samsung 990 PRO NVMe M.2 SSD, 1TB, PCIe 4.0', false],
  ['samsung 990 pro 2tb', 'Samsung 9100 PRO 2TB NVMe M.2 SSD', false],
  ['samsung 990 pro 2tb', 'Samsung 990 EVO Plus 2TB', false],
  ['samsung 990 pro 2tb', 'Samsung 990 PRO Series', false],
  ['samsung 990 pro 2tb', 'Amazon Renewed Samsung 990 PRO 2TB', false],
  ['samsung 990 pro 2tb', 'Samsung SSD 990 PRO 2TB & T7 Portable SSD 2TB Storage Bundle', false],
  ['iphone 17 pro 256gb', 'Apple iPhone 17 Pro 256GB: 6.3-inch display', true],
  ['iphone 17 pro 256gb', 'Apple iPhone 17 Pro, 256 Go', true],
  ['iphone 17 pro 256gb', 'Apple iPhone 17 Pro Max 256GB', false],
  ['iphone 17 pro', 'elago Magnetic Silicone Case Compatible with iPhone 17 Pro', false],
  ['iphone 17 pro', 'iPhone 17 Pro Hülle', false],
  ['iphone 17 pro', 'Tempered glass for iPhone 17 Pro', false],
  ['iphone 17', 'Apple iPhone 17 Pro 256GB', false],
  ['sony wh-1000xm5', 'Sony WH1000XM5 Kablosuz Kulaklık', true],
  ['sony wh-1000xm5', 'Sony WH-1000XM4', false],
  ['manscaped lawn mower 5.0 ultra white', 'MANSCAPED® The Lawn Mower® 5.0 Ultra Groin & Body Hair Trimmer', true],
  ['manscaped lawn mower 5.0 ultra white', 'MANSCAPED® The Lawn Mower® 5.0 Ultra Groin & Body Hair Trimmer, White Hot', true],
  ['manscaped lawn mower 5.0 ultra white', 'MANSCAPED The Lawn Mower 5.0 Ultra Trimmer, Waterproof Groomer with Travel Case, Forged Gold', false],
  ['manscaped lawn mower 5.0 ultra', 'MANSCAPED® The Lawn Mower® 5.0 Ultra Groin & Body Hair Trimmer – Dual-Head Trimmer & Foil Blades, Wet/Dry Groomer with Travel Case, White', true],
  ['manscaped lawn mower 5.0 ultra', 'Manscaped Lawn Mower® 5.0 Ultra SkinSafe™ Replacement Trimmer Blade', false],
  ['manscaped lawn mower 5.0 ultra', 'MANSCAPED® The Lawn Mower® 3.0 Plus Groin & Body Hair Trimmer', false],
  ['iphone 17 256gb siyah', 'Apple iPhone 17 256GB Black', true],
  ['iphone 17 256gb siyah', 'Apple iPhone 17 256GB Lavendel Weiß', false],
  ['Ledger Nano X', 'Ledger Nano X Pod - On-The-go Protection', false],
  ['Ledger Nano X', 'Ledger Nano X Pod', false],
  ['Ledger Nano X', 'Ledger Nano X Family Pack', false],
  ['Ledger Nano X', 'Ledger Nano X (3 Pack) - Original Crypto Hardware Wallet', false],
  ['Ledger Nano X', 'Ledger Nano X and Ledger Nano S Plus', false],
  ['Ledger Nano X', 'Husa protectie portofel electronic Ledger Nano X, tip Pod', false],
  ['Ledger Nano X', 'Pod Case - On-The-go Protection for Your Ledger Nano X', false],
  ['Ledger Nano X', 'Ledger Nano X', true],
  ['Ledger Nano X', 'Ledger Original Ledger Nano X Hardware Wallet Bluetooth Cold Wallet', true],
  ['Ledger Nano X', 'Ledger Nano X Green - Secure Crypto Wallet Signers with Bluetooth or Cable Connectivity', true],
  ['Ledger Nano X', 'Portofel electronic Ledger Nano X, pentru criptomonede, Onyx Black', true],
  ['Ledger Nano X pod', 'Ledger Nano X Pod', true],
  ['airpods pro 3', 'Apple AirPods Pro 3 with MagSafe Charging Case', true],
  ['airpods pro 3', 'Apple AirPods Pro 3 Silicone Case', false],
  ['dyson v15', 'Dyson V15 Detect Kablosuz Süpürge', true]
];

for (const [query, title, expected] of cases) {
  test(`"${query}" / "${title}" -> ${expected ? 'birebir' : 'farklı'}`, () => {
    const result = classify(query, title);
    assert.strictEqual(result.exact, expected, JSON.stringify(result));
  });
}

test('ana model bulunup ek ad taşıyan ilanlar varyant olarak işaretlenir', () => {
  const result = classify('manscaped lawn mower 5.0 white', 'MANSCAPED The Lawn Mower 5.0 Ultra Trimmer');
  assert.strictEqual(result.exact, false);
  assert.strictEqual(result.variant, 'ultra');
});
