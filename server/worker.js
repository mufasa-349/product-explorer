// Aramayı, mağazaların engellemediği bir bağlantıdaki ikinci sunucuya devreder
// (örn. SSH tüneliyle bağlı ev bilgisayarı). WORKER_URL yoksa devre dışıdır.
const WORKER_URL = process.env.WORKER_URL;
const HEALTH_TIMEOUT_MS = 2500;
// Mağaza başına süre sınırından uzun; bu kadar sessizlik bağlantının koptuğunu gösterir.
const IDLE_TIMEOUT_MS = 75000;

async function isWorkerAvailable() {
  if (!WORKER_URL) return false;
  try {
    const response = await fetch(`${WORKER_URL}/api/sites`, { signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS) });
    await response.arrayBuffer();
    return response.ok;
  } catch (e) {
    return false;
  }
}

async function uploadToWorker(imageBuffer, signal) {
  const body = new FormData();
  body.append('image', new Blob([imageBuffer]), 'image');
  const response = await fetch(`${WORKER_URL}/api/image`, { method: 'POST', body, signal });
  if (!response.ok) throw new Error(`Görsel aktarılamadı (${response.status})`);
  return (await response.json()).token;
}

async function streamFromWorker({ query, siteIds, imageBuffer, signal, onEvent }) {
  const idle = new AbortController();
  const combined = AbortSignal.any([signal, idle.signal]);
  let timer;
  const touch = () => {
    clearTimeout(timer);
    timer = setTimeout(() => idle.abort(new Error('Worker yanıt vermiyor')), IDLE_TIMEOUT_MS);
  };

  touch();
  try {
    const params = new URLSearchParams({ q: query, sites: siteIds.join(',') });
    if (imageBuffer) params.set('image', await uploadToWorker(imageBuffer, combined));
    const response = await fetch(`${WORKER_URL}/api/search?${params}`, { signal: combined });
    if (!response.ok) throw new Error(`Worker ${response.status} döndürdü`);
    let buffer = '';
    const decoder = new TextDecoder();
    for await (const chunk of response.body) {
      touch();
      buffer += decoder.decode(chunk, { stream: true });
      const messages = buffer.split('\n\n');
      buffer = messages.pop();
      messages.forEach((message) => {
        const [, event, data] = message.match(/^event: (.+)\ndata: (.+)$/) || [];
        if (event) onEvent(event, JSON.parse(data));
      });
    }
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { hasWorker: Boolean(WORKER_URL), isWorkerAvailable, streamFromWorker };
