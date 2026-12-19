/* test-path only: a text box follows the finger, and only the finger.
   nothing here moves it on a stray touch, on scroll, or when the device turns: a move
   happens only while a pointer is down and has travelled more than 9 px. */
(function () {
  if (window.__textfix) return;
  window.__textfix = true;
  var drag = null, suppressClick = false;
  function box(e) { return e.target && e.target.closest && e.target.closest('.a-text'); }
  function down(e) {
    var el = box(e);
    if (!el || el.classList.contains('a-text-edit')) return;
    drag = { el: el, id: el.dataset.aid, x0: e.clientX, y0: e.clientY,
      l0: parseFloat(el.style.left) || 0, t0: parseFloat(el.style.top) || 0,
      moved: false, dx: 0, dy: 0 };
  }
  function move(e) {
    if (!drag) return;
    var dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved && Math.sqrt(dx * dx + dy * dy) < 9) return;
    drag.moved = true; drag.dx = dx; drag.dy = dy;
    e.preventDefault(); e.stopPropagation();
    drag.el.style.left = (drag.l0 + dx) + 'px';
    drag.el.style.top = (drag.t0 + dy) + 'px';
  }
  function up(e) {
    if (!drag) return;
    var d = drag; drag = null;
    if (!d.moved) return;
    suppressClick = true;
    e.preventDefault(); e.stopPropagation();
    try { var sel = window.getSelection(); if (sel && sel.removeAllRanges) sel.removeAllRanges(); } catch (err) {}
    var A = window.__pdfapp && window.__pdfapp.annos;
    if (!A) return;
    var pid = null, hit = null;
    for (var k in A) { var list = A[k] || []; for (var i = 0; i < list.length; i++) if (list[i].id === d.id) { pid = k; hit = list[i]; } }
    if (!pid || !hit) return;
    var wPdf = hit.w || 180;
    var s = (parseFloat(d.el.style.width) || 0) / wPdf;
    if (!s || !isFinite(s)) return;
    hit.x = hit.x + d.dx / s;
    hit.y = hit.y - d.dy / s;
    try {
      var P = window.__pdfapp;
      var pageEl = d.el.closest('[data-pid]');
      var pg = (P.pages || []).filter(function (p) { return p.id === pid; })[0];
      if (pageEl && pg) P.renderDom(pageEl, pg, P.vpFor(pg, P.scaleOf(pg)));
    } catch (err) {}
    try {
      var open = indexedDB.open('mofakkira-pdf', 2);
      open.onsuccess = function () {
        var db = open.result;
        var rt = db.transaction('annos', 'readonly');
        var g = rt.objectStore('annos').get(docId());
        g.onsuccess = function () {
          var rec = g.result;
          if (!rec || !rec.data || !rec.data.pages) return;
          rec.data.pages[pid] = JSON.parse(JSON.stringify(A[pid] || []));
          rec.updatedAt = Date.now();
          var wt = db.transaction('annos', 'readwrite');
          wt.objectStore('annos').put(rec);
        };
      };
    } catch (err) {}
  }
  function docId() {
    var id = window.__voiceDoc || '';
    try { if (history.state && history.state.id) id = history.state.id; } catch (e) {}
    return id;
  }
  document.addEventListener('pointerdown', down, true);
  document.addEventListener('pointermove', move, true);
  document.addEventListener('pointerup', up, true);
  document.addEventListener('pointercancel', up, true);
  document.addEventListener('click', function (e) {
    if (suppressClick && box(e)) { suppressClick = false; e.stopPropagation(); e.preventDefault(); }
  }, true);
})();
