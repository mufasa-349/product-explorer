# Product Explorer

Bir ürünün 13 ülkedeki 22 mağazada kaça satıldığını tek aramada karşılaştırır.

- Sonuçlar geldikçe ülkeler ucuzdan pahalıya sıralanır, her biri Türkiye fiyatıyla kıyaslanır.
- Yalnızca birebir aynı ürün karşılaştırılır: farklı kapasite/model, aksesuar, yenilenmiş ve paket ürünler ayrı listelenir.
- Fiyatlar günlük kurla TL, USD veya EUR gösterilir. Kargo, gümrük ve vergi dahil değildir.

## Kurulum

```bash
npm run install-all
npm run dev
```

Arayüz http://localhost:3000, API http://localhost:5001 adresinde açılır.

## Yapı

| Yol | Görev |
|---|---|
| `server/sites.js` | Mağaza ve ülke listesi. Yeni mağaza buraya eklenir. |
| `server/scrapers/` | Mağaza başına bir scraper (Puppeteer) |
| `server/browser.js` | Tarayıcı açma; arama bitince, zaman aşımında veya iptalde kapatma; engel tespiti |
| `server/match.js` | Başlığın aranan ürünle birebir eşleşip eşleşmediği (`npm test`) |
| `client/src/compare.js` | Eşleşen teklifleri ülkelere göre sıralar, fiyatı tutarsız ürün gruplarını eler |
| `server/rates.js` | Canlı kur, alınamazsa yedek değerler |
| `client/src/` | React arayüzü (Vite) |

## Ayarlar (ortam değişkenleri)

| Değişken | Varsayılan | Açıklama |
|---|---|---|
| `PORT` | 5001 | API portu |
| `SEARCH_CONCURRENCY` | 4 | Aynı anda aranan mağaza sayısı |
| `HOST` | 127.0.0.1 | API'nin dinlediği adres |
| `WORKER_URL` | – | Verilirse aramalar önce bu adresteki ikinci sunucuya devredilir |
| `SITE_TIMEOUT_MS` | 45000 | Mağaza başına süre sınırı |
| `USD_TO_TRY_RATE`, `EUR_TO_TRY_RATE`, … | – | Canlı kurun yerine geçer |
| `EBAY_CLIENT_ID`, `EBAY_CLIENT_SECRET`, `EBAY_ENV` | – | eBay Browse API anahtarı; verilmezse `~/.product-explorer-ebay` dosyasından okunur |

eBay anahtarı varsa eBay.com ve eBay.de tarayıcı yerine API ile aranır; satıcının ülkesi, kargo ücreti ve
tahmini teslimat (eBay.com 90075, eBay.de 12043 posta koduna) da gelir. Anahtar repoya konmaz.
Sandbox anahtarındaki ilanlar sahtedir; yalnızca `EBAY_ALLOW_SANDBOX=1` ile aramaya katılır.

## Yayın

Site VPS'te `/product-explorer/` altında, giriş korumasıyla yayınlanır. Mağazaların çoğu veri merkezi IP'lerini
engellediği için aramaları, açıksa ev bilgisayarı yapar; kapalıysa VPS kendisi arar.
`server/sites.js` içinde `runOn: 'server'` yazan mağazayı (Technopolis) her zaman VPS arar.

| Nerede | Ne | Yönetim |
|---|---|---|
| VPS | `product-explorer.service` (port 5001) | `systemctl restart product-explorer` |
| VPS | nginx: `/etc/nginx/snippets/product-explorer.conf` | `nginx -t && systemctl reload nginx` |
| Mac | `com.product-explorer.worker` (port 5101) | `launchctl kickstart -k gui/$(id -u)/com.product-explorer.worker` |
| Mac | `com.product-explorer.tunnel` (VPS'te port 5102) | `launchctl kickstart -k gui/$(id -u)/com.product-explorer.tunnel` |

Mac'teki servis bu klasörden çalışır; `server/` değişince yeniden başlatılmalıdır. Loglar `~/Library/Logs/product-explorer/`
altındadır. VPS için arayüz `npx vite build --base=/product-explorer/` ile derlenir.

## Notlar

Amazon.com, ABD teslimat adresi ayarlandıktan sonra bazen insan doğrulaması ister. Uygulama bunu aşmaya
çalışmaz; Türkiye'ye gönderilen ürünlerin TL fiyatlarıyla yetinir ve sonucun eksik olduğunu belirtir.

eMAG.bg, Pricena, Toppreise ve Pazaruvaj otomatik aramayı engelleyebiliyor; eBay de anahtar yokken.

Teslimat tarihi, kartında yazan mağazalarda gösterilir (Amazon, Noon, Skroutz; Akakçe'de yalnızca ücretsiz kargo).
Tarihler o ülkenin içindeki teslimattır, Türkiye'ye değil.
Bu mağazalar arayüzde nedeni ve doğrudan arama bağlantısıyla gösterilir.
