/* test-path only: a text box follows the finger, and only the finger.
   nothing here moves it on a stray touch, on scroll, or when the device turns: a move
   happens only while a pointer is down and has travelled more than 9 px. */
(function () {
  if (window.__textfix) return;
  window.__textfix = true;
  let drag = null, suppressClick = false;
  function box(e) { return e.target && e.target.closest && e.target.closest('.a-text'); }
  function down(e) {
    const el = box(e);
    if (!el || el.classList.contains('a-text-edit')) return;
    const r = el.getBoundingClientRect();
    drag = { el, id: el.dataset.aid, x0: e.clientX, y0: e.clientY, l0: parseFloat(el.style.left) || 0, t0: parseFloat(el.style.top) || 0, moved: false, dx: 0, dy: 0 };
  }
  function move(e) {
    if (!drag) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved && Math.hypot(dx, dy) < 9) return;
    drag.moved = true;
    drag.dx = dx; drag.dy = dy;
    e.preventDefault();
    e.stopPropagation();
    drag.el.style.left = (drag.l0 + dx) + 'px';
    drag.el.style.top = (drag.t0 + dy) + 'px';
  }
  async function up(e) {
    if (!drag) return;
    const d = drag; drag = null;
    if (!d.moved) return;
    suppressClick = true;
    e.preventDefault(); e.stopPropagation();
    try {
      const db = await new Promise((res, rej) => { const q = indexedDB.open('mofakka-pdf', 2); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
      db.close();
    } catch (err) {}
    try {
      const db = await new Promise((res, rej) => { const q = indexedDB.open('mofakkira-pdf', 2); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
      const docId = (history.state && history.state.id) || window.__voiceDoc || '';
      const rec = await new Promise((res, rej) => { const t = db.transaction('annos', 'readonly'); const q = t.objectStore('annos').get(docId); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
      if (!rec || !rec.data || !rec.data.pages) return;
      let hit = null;
      for (const pid in rec.data.pages) for (const it of rec.data.pages[pid]) if (it.id === d.id) hit = it;
      if (!hit) return;
      const s = (parseFloat(d.el.style.width) || 0) / (hit.w || 180);
      if (!s || !isFinite(s)) return;
      hit.x = hit.x + d.dx / s;
      hit.y = hit.y - d.dy / s;
      await new Promise((res, rej) => { const t = db.transaction('annos', 'readwrite'); t.objectStore('annos').put({ docId, data: rec.data, updatedAt: Date.now() }); t.oncomplete = res; t.onerror = () => rej(t.error); });
    } catch (err) {}
  }
  document.addEventListener('pointerdown', down, true);
  document.addEventListener('pointermove', move, true);
  document.addEventListener('pointerup', up, true);
  document.addEventListener('pointercancel', up, true);
  document.addEventListener('click', (e) => { if (suppressClick && box(e)) { suppressClick = false; e.stopPropagation(); e.preventDefault(); } }, true);
})();
