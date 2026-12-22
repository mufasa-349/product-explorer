import { useCallback, useLayoutEffect, useRef } from 'react';

// Dokunan kişi bu kadar önce gördüğü listeye dokunur. Satırlar o arada yer
// değiştirdiyse parmağın altına kayan ülke değil, görülen ülke seçilir.
const REACTION_MS = 350;

function measure(body) {
  return [...body.querySelectorAll('tr[data-code]')].map((row) => {
    const { top, bottom } = row.getBoundingClientRect();
    return { code: row.dataset.code, top: top + window.scrollY, bottom: bottom + window.scrollY };
  });
}

const same = (a, b) => a.length === b.length && a.every((row, i) => row.code === b[i].code && row.top === b[i].top && row.bottom === b[i].bottom);

// anchor: satırlar kayarken ekranda yerinde kalması gereken (detayı açık) ülke.
export function useRowPointer({ anchor, onSelect }) {
  const body = useRef(null);
  const history = useRef([]);
  const pressed = useRef(null);

  const record = useCallback((anchorCode) => {
    if (!body.current) return;
    const now = performance.now();
    const rows = measure(body.current);
    const last = history.current.at(-1);
    if (last && same(last.rows, rows)) return;
    if (last) {
      last.scrollY = window.scrollY;
      const before = last.rows.find(row => row.code === anchorCode);
      const after = rows.find(row => row.code === anchorCode);
      const wasVisible = before && before.bottom > window.scrollY && before.top < window.scrollY + window.innerHeight;
      if (wasVisible && after && after.top !== before.top) window.scrollBy({ top: after.top - before.top, behavior: 'instant' });
    }
    // Tepki süresinden önce geçerliliğini yitirmiş yerleşimler gereksiz
    const kept = history.current.filter((layout, i, all) => (all[i + 1]?.at ?? now) > now - 2 * REACTION_MS);
    history.current = [...kept, { at: now, rows }];
  }, []);

  useLayoutEffect(() => record(anchor));

  // Görsel yüklenmesi gibi React dışı değişiklikler de satırları kaydırır
  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => record(null));
    observer.observe(body.current);
    return () => observer.disconnect();
  }, [record]);

  const onPointerDown = (event) => {
    const seenAt = performance.now() - REACTION_MS;
    const layouts = history.current;
    const seen = layouts.findLast(layout => layout.at <= seenAt) || layouts[0];
    pressed.current = null;
    if (!seen || seen === layouts.at(-1)) return;
    const y = event.clientY + seen.scrollY;
    pressed.current = seen.rows.find(row => y >= row.top && y < row.bottom)?.code || null;
  };

  const onClick = (event) => {
    const seen = event.detail ? pressed.current : null; // detail 0: klavye
    pressed.current = null;
    if (event.target.closest('.detail-row')) return;
    const code = seen || event.target.closest('tr[data-code]')?.dataset.code;
    if (code) onSelect(code);
  };

  return { ref: body, onPointerDown, onClick };
}
