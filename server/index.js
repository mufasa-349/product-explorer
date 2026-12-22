const express = require('express');
const cors = require('cors');
const multer = require('multer');
const crypto = require('crypto');
const { COUNTRIES, SITES } = require('./sites');
const { getRates } = require('./rates');
const { runSearch } = require('./search');
const { hasWorker, isWorkerAvailable, streamFromWorker } = require('./worker');

const app = express();
const PORT = process.env.PORT || 5001;
const HOST = process.env.HOST || '127.0.0.1';
const IMAGE_TTL_MS = 10 * 60 * 1000;
const MAX_QUERY_LENGTH = 200;

app.use(cors({ origin: 'http://localhost:3000' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});

const imageStore = new Map();

function putImage(buffer) {
  const now = Date.now();
  for (const [token, entry] of imageStore) {
    if (now > entry.expiresAt) imageStore.delete(token);
  }
  const token = crypto.randomUUID();
  imageStore.set(token, { buffer, expiresAt: now + IMAGE_TTL_MS });
  return token;
}

function takeImage(token) {
  const entry = imageStore.get(token);
  imageStore.delete(token);
  return entry && Date.now() <= entry.expiresAt ? entry.buffer : null;
}

app.get('/api/sites', (req, res) => {
  res.json({
    countries: Object.entries(COUNTRIES).map(([code, name]) => ({ code, name })),
    sites: SITES.map(({ id, label, country }) => ({ id, label, country }))
  });
});

app.post('/api/image', upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Görsel bulunamadı' });
  res.json({ token: putImage(req.file.buffer) });
});

// Her site bittikçe sonucu gönderir. İstemci bağlantıyı kapatırsa arama durur.
app.get('/api/search', async (req, res) => {
  const query = String(req.query.q || '').trim().slice(0, MAX_QUERY_LENGTH);
  const ids = new Set(String(req.query.sites || '').split(','));
  const sites = SITES.filter(site => ids.has(site.id));
  if (!query || !sites.length) {
    return res.status(400).json({ error: 'Ürün adı ve en az bir mağaza gerekli' });
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive'
  });
  const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  const controller = new AbortController();
  res.on('close', () => controller.abort());

  const imageBuffer = req.query.image ? takeImage(String(req.query.image)) : null;

  try {
    const [useWorker, rates] = await Promise.all([isWorkerAvailable(), getRates()]);
    const encoded = encodeURIComponent(query);
    send('start', {
      query,
      rates,
      fallback: hasWorker && !useWorker,
      sites: sites.map(site => ({ id: site.id, searchUrl: site.url(encoded) }))
    });

    let imageWarning = null;
    const searchHere = async (list) => {
      const outcome = await runSearch({
        query,
        sites: list,
        rates: rates.rates,
        imageBuffer,
        signal: controller.signal,
        onStart: site => send('site-start', { site: site.id }),
        onResult: result => send('site-result', result)
      });
      imageWarning = outcome.imageWarning || imageWarning;
    };
    const searchOnWorker = async (list) => {
      const remaining = new Set(list);
      try {
        await streamFromWorker({
          query,
          siteIds: list.map(site => site.id),
          imageBuffer,
          signal: controller.signal,
          onEvent: (event, data) => {
            if (event === 'site-start' || event === 'site-result') send(event, data);
            if (event === 'site-result') remaining.delete(list.find(site => site.id === data.site));
            if (event === 'done') imageWarning = data.imageWarning || imageWarning;
          }
        });
      } catch (error) {
        if (!controller.signal.aborted) console.error(`[WORKER] ${error.message}`);
      }
      // Bağlantı yarıda koparsa kalanları bu sunucu tamamlar
      if (remaining.size && !controller.signal.aborted) {
        send('fallback', {});
        await searchHere([...remaining]);
      }
    };

    const workerSites = useWorker ? sites.filter(site => site.runOn !== 'server') : [];
    const localSites = sites.filter(site => !workerSites.includes(site));
    await Promise.all([
      workerSites.length ? searchOnWorker(workerSites) : null,
      localSites.length ? searchHere(localSites) : null
    ]);
    if (!controller.signal.aborted) send('done', { imageWarning });
  } catch (error) {
    if (!controller.signal.aborted) {
      console.error(error);
      send('failed', { error: 'Arama yarıda kesildi, tekrar deneyin' });
    }
  }
  res.end();
});

app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    return res.status(400).json({ error: error.code === 'LIMIT_FILE_SIZE' ? 'Görsel 5 MB sınırını aşıyor' : 'Görsel yüklenemedi' });
  }
  next(error);
});

app.listen(PORT, HOST, () => {
  console.log(`Server ${PORT} portunda çalışıyor`);
}).on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} zaten kullanımda. Lütfen başka bir port kullanın veya mevcut process'i durdurun.`);
    process.exit(1);
  }
  throw err;
});
