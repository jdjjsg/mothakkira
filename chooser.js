/* test-path only: asking which collection a new file goes into.
   it never touches the app bundle: it takes over the add-file button, reads the file,
   writes the same record the app writes, then refreshes the library. */
(function () {
  if (window.__chooser) return;
  window.__chooser = true;
  const CSS = 'position:fixed;inset:0;z-index:99998;background:rgba(24,22,20,.42);display:flex;align-items:flex-end;justify-content:center;direction:rtl;font-family:inherit';
  const BOX = 'width:100%;max-width:520px;background:#fffdf8;border-radius:18px 18px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom));box-shadow:0 -8px 30px rgba(0,0,0,.22)';
  const ITEM = 'display:block;width:100%;text-align:right;background:#f4f1e9;border:0;border-radius:12px;padding:14px 16px;margin:8px 0;font:inherit;font-size:17px;color:#1e1c19';
  const BTN = 'display:block;width:100%;background:#0f5b50;color:#fff;border:0;border-radius:12px;padding:14px;margin-top:10px;font:inherit;font-size:17px';
  function openDb() {
    return new Promise((res, rej) => { const q = indexedDB.open('mofakkira-pdf', 2); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  }
  function tx(db, stores, mode, fn) {
    return new Promise((res, rej) => {
      const t = db.transaction(stores, mode);
      let out;
      try { out = fn(t); } catch (e) { rej(e); return; }
      t.oncomplete = () => res(out);
      t.onerror = () => rej(t.error);
    });
  }
  const all = (db, store) => new Promise((res, rej) => { const t = db.transaction(store, 'readonly'); const r = t.objectStore(store).getAll(); r.onsuccess = () => res(r.result || []); r.onerror = () => rej(r.error); });
  function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
  function ask(cols) {
    return new Promise((resolve) => {
      const wrap = document.createElement('div'); wrap.style.cssText = CSS;
      const box = document.createElement('div'); box.style.cssText = BOX;
      const h = document.createElement('div');
      h.textContent = 'إلى أي مجموعة؟';
      h.style.cssText = 'font-size:19px;font-weight:600;margin:2px 4px 10px;color:#1e1c19';
      box.append(h);
      const close = (v) => { wrap.remove(); resolve(v); };
      cols.forEach((c) => {
        const b = document.createElement('button'); b.type = 'button'; b.style.cssText = ITEM;
        b.textContent = '📁 ' + c.name;
        b.addEventListener('click', () => close(c));
        box.append(b);
      });
      const nw = document.createElement('button'); nw.type = 'button'; nw.style.cssText = ITEM;
      nw.textContent = '➕ مجموعة جديدة';
      nw.addEventListener('click', async () => {
        const name = prompt('اسم المجموعة؟', 'مجموعة جديدة');
        if (!name) return;
        const db = await openDb();
        const c = { id: uid(), name, createdAt: Date.now(), order: cols.length };
        await tx(db, 'collections', 'readwrite', (t) => t.objectStore('collections').put(c));
        close(c);
      });
      box.append(nw);
      const cancel = document.createElement('button'); cancel.type = 'button'; cancel.style.cssText = BTN;
      cancel.textContent = 'إلغاء';
      cancel.addEventListener('click', () => close(null));
      box.append(cancel);
      wrap.append(box);
      wrap.addEventListener('click', (e) => { if (e.target === wrap) close(null); });
      document.body.append(wrap);
    });
  }
  async function addFiles(files, col) {
    const db = await openDb();
    for (const f of files) {
      const buf = await f.arrayBuffer();
      let pageCount = 0, pages = [];
      try {
        const pdfjs = await import('./pdf.min.mjs');
        const doc = await pdfjs.getDocument({ data: new Uint8Array(buf.slice(0)) }).promise;
        pageCount = doc.numPages;
        pages = Array.from({ length: pageCount }, (_, i) => ({ id: 's' + i, kind: 'src', index: i, rot: 0 }));
        try { doc.destroy(); } catch (e) {}
      } catch (e) { pageCount = 0; pages = []; }
      const rec = { id: uid(), collectionId: col.id, name: f.name || 'ملف.pdf', bytes: buf, size: f.size || buf.byteLength,
        pageCount, pages, createdAt: Date.now(), order: Date.now(), updatedAt: Date.now(), progress: 0, lastPage: 0 };
      await tx(db, 'docs', 'readwrite', (t) => t.objectStore('docs').put(rec));
    }
    if (window.__app && window.__app.lib) await window.__app.lib.refresh();
  }
  async function start(ev) {
    ev.preventDefault(); ev.stopPropagation();
    const db = await openDb();
    const cols = (await all(db, 'collections')).sort((a, b) => (a.order || 0) - (b.order || 0));
    if (!cols.length) { alert('أنشئي مجموعة أولًا.'); return; }
    const col = await ask(cols);
    if (!col) return;
    const input = document.createElement('input');
    input.type = 'file'; input.multiple = true; input.accept = 'application/pdf';
    input.style.display = 'none';
    document.body.append(input);
    input.addEventListener('change', async () => {
      const files = Array.from(input.files || []);
      input.remove();
      if (!files.length) return;
      await addFiles(files, col);
    });
    input.click();
  }
  function hook() {
    const btns = [].slice.call(document.querySelectorAll('button, .icon, [role="button"]'));
    let n = 0;
    btns.forEach((b) => {
      const t = (b.textContent || '').trim();
      if (t === '+' && !b.__chooserHooked) { b.__chooserHooked = true; b.addEventListener('click', start, true); n++; }
    });
    return n;
  }
  const iv = setInterval(hook, 700);
  setTimeout(() => clearInterval(iv), 60000);
  hook();
})();
