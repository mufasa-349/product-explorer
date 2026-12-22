import { useEffect, useRef, useState } from 'react';

// Düğme basılınca yerinde değiştiği için çift dokunuş, durdurulan aramayı yeniden başlatırdı.
const DOUBLE_TAP_MS = 600;

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.75, strokeLinecap: 'round', strokeLinejoin: 'round' };

export default function SearchBar({ large, query, onQuery, image, onImage, searching, canSearch, onSubmit, onStop }) {
  const fileInput = useRef(null);
  const toggledAt = useRef(-Infinity);
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!image) {
      setPreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(image);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  const toggle = (action) => {
    const now = performance.now();
    if (now - toggledAt.current < DOUBLE_TAP_MS) return;
    toggledAt.current = now;
    action();
  };

  const pasteImage = (event) => {
    const item = [...event.clipboardData.items].find(entry => entry.type.startsWith('image/'));
    const file = item?.getAsFile();
    if (file) {
      event.preventDefault();
      onImage(file);
    }
  };

  return (
    <form
      className={large ? 'search is-large' : 'search'}
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        if (!searching) toggle(onSubmit);
      }}
    >
      <div className="search-field">
        <svg className="search-icon" viewBox="0 0 20 20" {...stroke} aria-hidden="true"><circle cx="9" cy="9" r="5.5" /><path d="m13.2 13.2 3.8 3.8" /></svg>
        <input
          type="search"
          aria-label="Ürün adı"
          placeholder="Ürün adı, model ve kapasite"
          value={query}
          maxLength={200}
          autoFocus={large}
          onChange={event => onQuery(event.target.value)}
          onPaste={pasteImage}
        />
        <button
          type="button"
          className="search-image"
          onClick={() => (image ? onImage(null) : fileInput.current.click())}
          aria-label={image ? 'Referans görseli kaldır' : 'Referans görsel ekle'}
          title={image ? 'Referans görseli kaldır' : 'Referans görsel ekleyin veya yapıştırın'}
          disabled={searching}
        >
          {preview ? <img src={preview} alt="" /> : (
            <svg viewBox="0 0 20 20" {...stroke} aria-hidden="true"><rect x="2.5" y="3.5" width="15" height="13" rx="1.5" /><circle cx="7" cy="8" r="1.3" /><path d="m3.5 14.5 4-3.5 2.8 2.3L13.3 10l3.4 3.6" /></svg>
          )}
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            onImage(event.target.files[0] || null);
            event.target.value = '';
          }}
        />
      </div>
      {/* key olmadan React aynı düğmeyi "submit" yapar ve durduran dokunuş formu da gönderir */}
      {searching
        ? <button key="stop" type="button" className="button is-quiet" onClick={() => toggle(onStop)}>Durdur</button>
        : <button key="submit" type="submit" className="button" disabled={!canSearch}>Karşılaştır</button>}
    </form>
  );
}
