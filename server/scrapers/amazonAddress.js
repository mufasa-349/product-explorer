// Amazon, teslimat adresi ülke içinde değilse ziyaretçinin ülkesine gönderilen
// ürünleri listeler. Posta kodu oturuma kaydedilir; çağıran taraf arama sayfasını
// yeniden açmalıdır.
const isAddressChange = message => message.url().includes('address-change');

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

    // Kutu hazır olmadan yazılan ilk karakterler kaybolabiliyor; değer tam oturana kadar yaz.
    for (let attempt = 0; attempt < 4; attempt++) {
      await page.$eval(zipInput, (input) => { input.value = ''; });
      await page.type(zipInput, zip);
      if (await page.$eval(zipInput, input => input.value) === zip) break;
    }
    for (let attempt = 0; attempt < 5; attempt++) {
      // İstek bir kez gittiyse yanıtı bekle; yeniden tıklamak onu yarıda keser.
      const response = page.waitForResponse(isAddressChange, { timeout: 12000 }).catch(() => null);
      const [sent] = await Promise.all([
        page.waitForRequest(isAddressChange, { timeout: 1500 }).catch(() => null),
        page.click('#GLUXZipUpdate')
      ]);
      if (!sent) continue;
      // Gövde bitmeden sayfadan ayrılmak değişikliği yarıda bırakabiliyor.
      const result = await (await response)?.json().catch(() => null);
      if (result?.isAddressUpdated) return true;
      throw new Error(`Amazon adresi kabul etmedi, gönderilen: ${sent.postData()?.slice(0, 80)}, yanıt: ${JSON.stringify(result)?.slice(0, 60)}`);
    }
    throw new Error('adres değişikliğine yanıt gelmedi');
  } catch (e) {
    console.log(`[${tag}] Teslimat adresi ayarlanamadı: ${e.message}`);
    return false;
  }
}

// Adresi ayarlar, arama sayfasını yeniden açar ve adresin gerçekten değiştiğini doğrular.
async function openWithAddress(page, searchUrl, zip, tag) {
  const expected = zip.replace(/\s/g, '');
  for (let attempt = 0; attempt < 2; attempt++) {
    if (!await setDeliveryZip(page, zip, tag)) {
      // Adres düğmesi yoksa açılan sayfa arama sayfası değil (engel ya da hata); yeniden denemek beklemeyi uzatır
      const isNormalPage = await page.$('#nav-global-location-popover-link');
      if (!isNormalPage || attempt > 0) return false;
    }
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    const confirmed = await page.waitForFunction(
      text => document.querySelector('#glow-ingress-line2')?.textContent.replace(/\s/g, '').includes(text),
      { timeout: 4000 },
      expected
    ).catch(() => null);
    if (confirmed) return true;
    const shown = await page.$eval('#glow-ingress-line2', el => el.textContent.trim()).catch(() => 'adres satırı yok');
    console.log(`[${tag}] Adres ${zip} yerine "${shown}" görünüyor (deneme ${attempt + 1}, ${page.url().slice(0, 80)})`);
  }
  return false;
}

// Fiyatlar Amazon'un kendi kuruyla TL'ye çevrilmeden, mağazanın para biriminde gelsin.
async function preferCurrency(page, domain, currency) {
  await page.setCookie({ name: 'i18n-prefs', value: currency, domain: `.${domain}`, path: '/' });
}

module.exports = { setDeliveryZip, openWithAddress, preferCurrency };
