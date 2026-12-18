const Jimp = require('jimp');

async function computeImageHash(buffer) {
  const image = await Jimp.read(buffer);
  image.resize(8, 8).grayscale();
  const pixels = [];
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      pixels.push(Jimp.intToRGBA(image.getPixelColor(x, y)).r);
    }
  }
  const avg = pixels.reduce((sum, val) => sum + val, 0) / pixels.length;
  return pixels.map(val => val >= avg);
}

async function addImageSimilarity(offers, referenceHash) {
  await Promise.all(offers.map(async (offer) => {
    if (!offer.image) return;
    try {
      const response = await fetch(offer.image, { signal: AbortSignal.timeout(5000) });
      if (!response.ok) return;
      const hash = await computeImageHash(Buffer.from(await response.arrayBuffer()));
      const same = hash.filter((bit, i) => bit === referenceHash[i]).length;
      offer.imageSimilarity = Math.round((same / hash.length) * 100);
    } catch (e) {
      // Görsel alınamazsa skor eklenmez
    }
  }));
}

module.exports = { computeImageHash, addImageSimilarity };
