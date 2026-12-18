// Amazon, teslimat adresi ülke içinde değilse ziyaretçinin ülkesine gönderilen
// ürünleri listeler. Posta kodu oturuma kaydedilir; çağıran taraf arama sayfasını
// yeniden açmalıdır.
async function setDeliveryZip(page, zip, tag) {
  const openButton = '#nav-global-location-popover-link';
  const zipInput = '#GLUXZipUpdateInput';
  try {
    await page.waitForSelector(openButton, { visible: true, timeout: 8000 });
    // Düğmeler göründükten kısa süre sonra tıklamayı dinlemeye başlıyor; sonuç görülene kadar yinele.
    let opened = null;
    for (let attempt = 0; attempt < 4 && !opened; attempt++) {
      await page.click(openButton);
      opened = await page.waitForSelector(zipInput, { visible: true, timeout: 3000 }).catch(() => null);
    }
    if (!opened) throw new Error('adres penceresi açılmadı');

    await page.type(zipInput, zip);
    for (let attempt = 0; attempt < 5; attempt++) {
      const [response] = await Promise.all([
        page.waitForResponse(r => r.url().includes('address-change'), { timeout: 1500 }).catch(() => null),
        page.click('#GLUXZipUpdate')
      ]);
      if (response) return response.ok();
    }
    throw new Error('adres değişikliğine yanıt gelmedi');
  } catch (e) {
    console.log(`[${tag}] Teslimat adresi ayarlanamadı: ${e.message}`);
    return false;
  }
}

// Fiyatlar Amazon'un kendi kuruyla TL'ye çevrilmeden, mağazanın para biriminde gelsin.
async function preferCurrency(page, domain, currency) {
  await page.setCookie({ name: 'i18n-prefs', value: currency, domain: `.${domain}`, path: '/' });
}

module.exports = { setDeliveryZip, preferCurrency };
