// Scraper'ların puppeteer yerine kullandığı ince katman.
// Bir arama kapsamında açılan her tarayıcı, arama nasıl biterse bitsin
// (başarı, hata, zaman aşımı, iptal) kapatılır.
const { AsyncLocalStorage } = require('async_hooks');
const puppeteer = require('puppeteer');

const scopes = new AsyncLocalStorage();

const BLOCKED_STATUSES = new Set([401, 403, 429, 503]);
const BLOCKED_URL = /\/checkpoint\/|\/validateCaptcha/i;
// Doğrulama sayfaları bazen kendiliğinden geçer; bu süre içinde açılmayan mağaza beklenmez.
const BLOCK_GRACE_MS = 8000;
const BLOCKED_TITLE = /just a moment|attention required|quick check|robot check|access denied|captcha|are you a human/i;

class SearchError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

async function closeBrowser(browser) {
  let timer;
  const timeout = new Promise(resolve => { timer = setTimeout(resolve, 5000, 'timeout'); });
  const outcome = await Promise.race([browser.close().catch(() => 'timeout'), timeout]);
  clearTimeout(timer);
  if (outcome === 'timeout') browser.process()?.kill('SIGKILL');
}

// Daha önce düzgün bir sayfa açıldıysa elde sonuç olabilir; o zaman scraper'ın bitmesi beklenir.
function setBlocked(scope, blocked) {
  scope.blocked = blocked;
  if (!blocked) {
    clearTimeout(scope.blockTimer);
    scope.blockTimer = null;
  } else if (!scope.opened && !scope.blockTimer && !scope.closed) {
    scope.blockTimer = setTimeout(scope.giveUp, BLOCK_GRACE_MS);
  }
}

function watchForBlocks(page, scope) {
  page.on('response', (response) => {
    try {
      if (response.request().isNavigationRequest() && response.frame() === page.mainFrame()) {
        const status = response.status();
        if (status < 300 || status >= 400) {
          setBlocked(scope, BLOCKED_STATUSES.has(status) || BLOCKED_URL.test(response.url()));
        }
      }
    } catch (e) {
      // Sayfa kapanırken gelen yanıtlar önemsiz
    }
  });
  page.on('domcontentloaded', async () => {
    const title = await page.title().catch(() => '');
    if (BLOCKED_TITLE.test(title)) setBlocked(scope, true);
    else if (title && !scope.blocked) scope.opened = true;
  });
}

async function launch(options) {
  const scope = scopes.getStore();
  const browser = await puppeteer.launch(options).catch((error) => {
    throw new SearchError('launch', `Tarayıcı açılamadı: ${error.message}`);
  });
  if (!scope) return browser;

  if (scope.closed) {
    await closeBrowser(browser);
    throw new SearchError('cancelled', 'Arama durduruldu');
  }
  scope.browsers.add(browser);
  const newPage = browser.newPage.bind(browser);
  browser.newPage = async () => {
    const page = await newPage();
    watchForBlocks(page, scope);
    return page;
  };
  return browser;
}

// { value, blocked } döner; blocked, sonuç gelse bile sitenin son sayfada engel çıkardığını belirtir.
async function withBrowserScope(fn, { timeoutMs, signal } = {}) {
  if (signal?.aborted) throw new SearchError('cancelled', 'Arama durduruldu');

  const scope = { browsers: new Set(), closed: false, blocked: false, opened: false, blockTimer: null, giveUp: null };
  let timer;
  let onAbort;
  const stopped = new Promise((_, reject) => {
    if (timeoutMs) timer = setTimeout(() => reject(new SearchError('timeout', 'Site zamanında yanıt vermedi')), timeoutMs);
    scope.giveUp = () => reject(new SearchError('blocked', 'Site otomatik aramayı engelliyor'));
    onAbort = () => reject(new SearchError('cancelled', 'Arama durduruldu'));
    signal?.addEventListener('abort', onAbort, { once: true });
  });

  try {
    const value = await Promise.race([scopes.run(scope, fn), stopped]);
    return { value, blocked: scope.blocked };
  } catch (error) {
    if (scope.blocked && error.code !== 'cancelled') {
      throw new SearchError('blocked', 'Site otomatik aramayı engelliyor');
    }
    throw error;
  } finally {
    clearTimeout(timer);
    clearTimeout(scope.blockTimer);
    signal?.removeEventListener('abort', onAbort);
    scope.closed = true;
    await Promise.all([...scope.browsers].map(closeBrowser));
  }
}

module.exports = { launch, withBrowserScope, SearchError };
