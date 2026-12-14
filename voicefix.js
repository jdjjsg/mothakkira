/* test-path only: the voice marker a little smaller, and it follows the finger at once.
   it works from outside the app: the marker's own hold-then-drag never fires because the
   page takes the pointer first. */
(function () {
  if (window.__voicefix) return;
  window.__voicefix = true;
  const st = document.createElement('style');
  st.textContent = '.a-voice .a-voice-dot{width:22px!important;height:22px!important}'
    + '.a-voice .a-voice-dot svg{width:13px!important;height:13px!important}'
    + '.a-voice .a-voice-dur{font-size:9px!important}';
  document.head.append(st);
  let drag = null;
  function pdfPoint(el, cssX, cssY) {
    // css -> pdf using the page box: the page element is the whole pdf page
    const page = el.closest('.page');
    if (!page) return null;
    const r = page.getBoundingClientRect();
    const w = page.offsetWidth || r.width, h = page.offsetHeight || r.height;
    return { k: w / r.width, rx: cssX - r.left, ry: cssY - r.top, w, h };
  }
  function start(e) {
    const el = e.target && e.target.closest && e.target.closest('.a-voice');
    if (!el || e.target.closest('.a-voice-x')) return;
    const r = el.getBoundingClientRect();
    drag = { el, id: el.dataset.aid, x0: e.clientX, y0: e.clientY, moved: false, l0: r.left, t0: r.top, w: r.width, h: r.height };
  }
  function move(e) {
    if (!drag) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved && Math.hypot(dx, dy) < 9) return;
    drag.moved = true;
    e.preventDefault();
    e.stopPropagation();
    drag.el.style.left = (drag.l0 + dx) + 'px';
    drag.el.style.top = (drag.t0 + dy) + 'px';
    drag.el.style.transform = (drag.el.style.transform || '').replace(/rotate\([^)]*\)/, '');
    drag.el.classList.add('picked');
  }
  async function end(e) {
    if (!drag) return;
    const d = drag; drag = null;
    d.el.classList.remove('picked');
    if (!d.moved) return;
    e.preventDefault(); e.stopPropagation();
    const page = d.el.closest('.page');
    if (!page) return;
    const pr = page.getBoundingClientRect();
    const k = (page.offsetWidth || pr.width) / pr.width;   // css px -> layout px (zoom)
    const cx = parseFloat(d.el.style.left) + d.w / 2;      // css px inside the page
    const cy = parseFloat(d.el.style.top) + d.h / 2;
    try {
      const db = await new Promise((res, rej) => { const q = indexedDB.open('mofakkira-pdf', 2); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
      const rec = await new Promise((res, rej) => { const t = db.transaction('annos', 'readonly'); const q = t.objectStore('annos').get(docId()); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
      if (!rec || !rec.data || !rec.data.pages) return;
      let touched = false;
      for (const pid in rec.data.pages) {
        for (const it of rec.data.pages[pid]) {
          if (it.id !== d.id) continue;
          // the existing item tells us the scale: css centre = (x * s), and pdf height = pageCss / s
          const s = (d.l0 + d.w / 2) / it.x;
          if (!s || !isFinite(s)) continue;
          const pdfH = (page.offsetHeight || pr.height) / s;
          it.x = cx / s;
          it.y = pdfH - cy / s;
          touched = true;
        }
      }
      if (!touched) return;
      await new Promise((res, rej) => { const t = db.transaction('annos', 'readwrite'); t.objectStore('annos').put({ docId: docId(), data: rec.data, updatedAt: Date.now() }); t.oncomplete = res; t.onerror = () => rej(t.error); });
    } catch (err) {}
  }
  function docId() {
    const u = new URL(location.href);
    const m = document.querySelector('[data-pid]');
    // the reader keeps the doc id on the history state it pushed
    try { if (history.state && history.state.id) return history.state.id; } catch (e) {}
    return window.__voiceDoc || '';
  }
  document.addEventListener('pointerdown', start, true);
  document.addEventListener('pointermove', move, true);
  document.addEventListener('pointerup', end, true);
  document.addEventListener('pointercancel', end, true);
  document.addEventListener('click', (e) => {
    if (e.target && e.target.closest && e.target.closest('.a-voice') && window.__voiceMoved) { e.stopPropagation(); e.preventDefault(); window.__voiceMoved = false; }
  }, true);
})();
