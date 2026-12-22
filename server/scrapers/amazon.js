const puppeteer = require('../browser');
const { setDeliveryZip, preferCurrency } = require('./amazonAddress');

function extractProducts(page, query) {
  return page.evaluate((searchQuery) => {
    const items = [];
    const nonSponsoredItems = [];
    const sponsoredItems = [];
    // Önce ana selector'ı dene
    let productElements = document.querySelectorAll('[data-component-type="s-search-result"]');
    
    // Eğer bulunamazsa alternatif selector'ları dene
    if (productElements.length === 0) {
      productElements = document.querySelectorAll('.s-result-item[data-asin]');
    }
    if (productElements.length === 0) {
      productElements = document.querySelectorAll('[data-asin]:not([data-asin=""])');
    }
    if (productElements.length === 0) {
      productElements = document.querySelectorAll('.s-result-item');
    }

    console.log(`[AMAZON] Bulunan element sayısı: ${productElements.length}`);

    // Arama sorgusunu normalize et (küçük harfe çevir, boşlukları temizle)
    const normalizedQuery = searchQuery.toLowerCase().trim().replace(/\s+/g, ' ');
    const queryWords = normalizedQuery.split(' ').filter(w => w.length > 0);
    console.log(`[AMAZON] Arama sorgusu kelimeleri: ${queryWords.join(', ')}`);

    productElements.forEach((element, index) => {
      if (nonSponsoredItems.length >= 12 && sponsoredItems.length >= 1) return;

      try {
        // Ürün adı - farklı selector'ları dene
        const brandElement = element.querySelector('[data-cy="title-recipe"] .a-row.a-color-secondary h2 span, h2.a-size-mini span');
        const rawBrand = brandElement ? brandElement.textContent.trim() : '';
        const cleanedBrand = rawBrand.replace(/sponsored/gi, '').trim();

        const productTitleElement = element.querySelector('[data-cy="title-recipe"] a.a-link-normal.s-link-style.a-text-normal h2 span, a.a-link-normal.s-link-style.a-text-normal h2 span');
        let rawTitle = productTitleElement ? productTitleElement.textContent.trim() : '';
        rawTitle = rawTitle.replace(/sponsored/gi, '').trim();

        const shortTitle = rawTitle.split(' - ')[0].split(' – ')[0].split(' | ')[0].trim();
        let title = shortTitle || rawTitle;
        if (cleanedBrand && title && !title.toLowerCase().startsWith(cleanedBrand.toLowerCase())) {
          title = `${cleanedBrand} ${title}`;
        }
        
        if (index < 5) {
          console.log(`[AMAZON] Ürün ${index + 1} - Title: "${title.substring(0, 50)}..."`);
        }

        // Sponsored kontrolü
        const sponsoredElement = element.querySelector(
          '.s-sponsored-label-text, [data-component-type="sp-sponsored-result"], [data-csa-c-content-id*="sponsored"], [aria-label*="Sponsored"], [aria-label*="Gesponsert"]'
        );
        const isSponsored = Boolean(sponsoredElement) || (element.textContent || '').toLowerCase().includes('sponsored');

        // Ürün adının arama sorgusu ile eşleşme skorunu hesapla
        let matchScore = 0;
        let matchPercent = 0;
        if (title) {
          const normalizedTitle = title.toLowerCase();
          const normalizedTitleForMatch = normalizedTitle
            .replace(/(\d+)([a-z]+)/gi, '$1 $2')
            .replace(/([a-z]+)(\d+)/gi, '$1 $2');

          const matchedWords = queryWords.filter(word => {
            const wordLower = word.toLowerCase();
            if (normalizedTitle.includes(wordLower)) return true;
            if (normalizedTitleForMatch.includes(wordLower)) return true;
            if (wordLower.match(/^\d+[a-z]+$/)) {
              const numMatch = wordLower.match(/^(\d+)([a-z]+)$/);
              if (numMatch) {
                const num = numMatch[1];
                const unit = numMatch[2];
                return normalizedTitle.includes(num) && normalizedTitle.includes(unit);
              }
            }
            return false;
          });

          matchScore = matchedWords.length;
          matchPercent = queryWords.length > 0
            ? Math.round((matchedWords.length / queryWords.length) * 100)
            : 0;
        } else {
          if (index < 5) {
            console.log(`[AMAZON] Ürün ${index + 1} - Title bulunamadı`);
          }
          return;
        }

        // Fiyat - daha fazla selector dene
        let price = '';
        let currency = '';
        const priceContainer = element.querySelector('[data-cy="price-recipe"]') || element;
        const primaryPriceSelectors = [
          '.a-price .a-offscreen',
          '.a-price-whole',
          '.a-price .a-price-symbol + span'
        ];

        for (const selector of primaryPriceSelectors) {
          const priceElement = priceContainer.querySelector(selector);
          if (priceElement) {
            const priceText = priceElement.textContent || priceElement.getAttribute('aria-label') || priceElement.innerText || '';
            const extractedPrice = priceText.trim().replace(/[^0-9.]/g, '');
            if (extractedPrice && !isNaN(parseFloat(extractedPrice))) {
              price = extractedPrice;
              currency = priceText.includes('$') ? 'USD' : priceText.replace(/[0-9.,\s]/g, '').toUpperCase();
              break;
            }
          }
        }

        // Eğer hala fiyat bulunamadıysa, ikincil teklif bloklarını hariç tutarak ara
        if (!price) {
          const allPriceElements = element.querySelectorAll('[class*="price"], [data-a-color="price"]');
          for (const priceEl of allPriceElements) {
            if (priceEl.closest('[data-cy="secondary-offer-recipe"]')) continue;
            const priceText = priceEl.textContent || priceEl.getAttribute('aria-label') || '';
            const extractedPrice = priceText.trim().replace(/[^0-9.]/g, '');
            if (extractedPrice && !isNaN(parseFloat(extractedPrice)) && parseFloat(extractedPrice) > 0) {
              price = extractedPrice;
              currency = priceText.includes('$') ? 'USD' : priceText.replace(/[0-9.,\s]/g, '').toUpperCase();
              break;
            }
          }
        }

        // Link
        const linkElement = element.querySelector('h2 a, a.a-link-normal');
        let link = '';
        if (linkElement) {
          const href = linkElement.getAttribute('href') || '';
          link = href.startsWith('http') ? href : 'https://www.amazon.com' + href;
        } else {
          if (index < 5) {
            console.log(`[AMAZON] Ürün ${index + 1} - Link bulunamadı`);
          }
        }

        // Resim
        const imageElement = element.querySelector('.s-image, img');
        const image = imageElement ? (imageElement.getAttribute('src') || imageElement.getAttribute('data-src')) : '';

        if (title && link) {
          if (nonSponsoredItems.length < 12) {
            console.log(`[AMAZON] Ürün eklendi: "${title.substring(0, 40)}..." - Fiyat: ${price || 'Bulunamadı'} - Eşleşme: ${matchScore}/${queryWords.length} (${matchPercent}%)`);
          }
          const product = {
            title,
            price: price || 'Fiyat bulunamadı',
            currency: currency || 'USD',
            link,
            cardText: (element.innerText || "").slice(0, 1500),
            image,
            matchScore,
            matchPercent,
            isSponsored
          };
          if (isSponsored) {
            if (sponsoredItems.length < 1) sponsoredItems.push(product);
          } else {
            if (nonSponsoredItems.length < 12) nonSponsoredItems.push(product);
          }
        } else {
          if (index < 5) {
            if (!title) console.log(`[AMAZON] Ürün ${index + 1} atlandı - Title yok`);
            if (!link) console.log(`[AMAZON] Ürün ${index + 1} atlandı - Link yok`);
          }
        }
      } catch (error) {
        console.error('Ürün parse hatası:', error);
      }
    });

    items.push(...nonSponsoredItems, ...sponsoredItems);
    return items;
  }, query);
}

async function searchAmazon(query) {
  let browser;
  try {
    console.log(`[AMAZON] Arama başlatılıyor: "${query}"`);
    
    browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const page = await browser.newPage();
    
    // User-Agent ayarla (bot olarak algılanmamak için)
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
    await preferCurrency(page, 'amazon.com', 'USD');
    
    // Arama sayfasına git (ana sayfaya gitme)
    const searchUrl = `https://www.amazon.com/s?k=${encodeURIComponent(query)}`;
    console.log(`[AMAZON] Arama sayfasına gidiliyor: ${searchUrl}`);
    
    await page.goto(searchUrl, { 
      waitUntil: 'networkidle2',
      timeout: 30000 
    });

    // Doğrulama çıkarsa elde kalsın diye önce bu sayfanın sonuçlarını al:
    // Türkiye'ye gönderilen ürünler, TL fiyatıyla.
    let products = await extractProducts(page, query);

    if (await setDeliveryZip(page, '90075', 'AMAZON')) {
      await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
      // Amazon bazen burada "I am human" doğrulaması ister; o durumda ilk sonuçlarla yetin.
      if (!page.url().includes('/checkpoint/')) {
        await page.waitForSelector('[data-component-type="s-search-result"]', { timeout: 10000 }).catch(() => {});
        await new Promise(resolve => setTimeout(resolve, 1000));
        const usProducts = await extractProducts(page, query);
        if (usProducts.length) products = usProducts;
      } else {
        console.log('[AMAZON] İnsan doğrulaması istendi, ABD adresli fiyatlar alınamadı');
      }
    }
    
    console.log(`[AMAZON] ${products.length} eşleşen ürün bulundu`);

    if (products.length === 0) {
      console.log(`[AMAZON] Ürün bulunamadı`);
      throw new Error('Ürün bulunamadı');
    }

    console.log(`[AMAZON] Arama tamamlandı, ${products.length} ürün döndürülüyor`);
    return products;
  } catch (error) {
    // Erişim engeli kontrolü
    if (error.message.includes('timeout') || error.message.includes('Navigation')) {
      throw new Error('Siteye erişilemedi');
    }
    
    throw error;
  } finally {
    if (browser) await browser.close();
  }
}

module.exports = { searchAmazon };
