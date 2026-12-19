/* a placed text follows her finger and can be edited where it sits.

   drag: the text box moves only while a pointer is down on it and has travelled
   more than 9 px, at finger speed at any visual zoom, and the new place is saved
   through the app's own save so it survives reopening the file.
   edit: a double-tap on the text opens it for editing in place; tapping away
   saves, Escape cancels. a single tap does nothing, so studying taps and
   scrolling never open the keyboard by accident. nothing else is touched. */
(function () {
  if (window.__textfix) return;
  window.__textfix = true;

  var drag = null, suppressClick = false, lastTap = null, editing = null;

  function box(e) { return e.target && e.target.closest && e.target.closest('.a-text'); }
  function zoom() { var z = window.__reader && window.__reader.docZoom; return z > 0 ? z : 1; }
  function find(id) {
    var P = window.__pdfapp, A = P && P.annos;
    if (!A) return null;
    for (var k in A) {
      var list = A[k] || [];
      for (var i = 0; i < list.length; i++) if (list[i].id === id) return { pid: k, hit: list[i] };
    }
    return null;
  }
  function render(el, pid) {
    var P = window.__pdfapp;
    try {
      var pageEl = el.closest('[data-pid]');
      var pg = (P.pages || []).filter(function (p) { return p.id === pid; })[0];
      if (pageEl && pg) P.renderDom(pageEl, pg, P.vpFor(pg, P.scaleOf(pg)));
    } catch (err) {}
  }
  function save() { try { if (window.__pdfapp.save) window.__pdfapp.save(); } catch (err) {} }

  function down(e) {
    if (e.isPrimary === false || e.button > 0 || editing) return;
    var el = box(e);
    if (!el) return;
    drag = {
      el: el, id: el.dataset.aid, pid: e.pointerId,
      x0: e.clientX, y0: e.clientY, t0: Date.now(),
      l0: parseFloat(el.style.left) || 0, t0px: parseFloat(el.style.top) || 0,
      moved: false, dx: 0, dy: 0
    };
  }

  function move(e) {
    if (!drag || e.pointerId !== drag.pid) return;
    var dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved && Math.sqrt(dx * dx + dy * dy) < 9) return;
    drag.moved = true; drag.dx = dx; drag.dy = dy;
    e.preventDefault(); e.stopPropagation();
    var z = zoom();
    drag.el.style.left = (drag.l0 + dx / z) + 'px';
    drag.el.style.top = (drag.t0px + dy / z) + 'px';
  }

  function up(e) {
    if (!drag || e.pointerId !== drag.pid) return;
    var d = drag; drag = null;
    if (e.type === 'pointercancel' && !d.moved) return;
    if (!d.moved) {
      // a tap: only a second quick tap on the same text opens the editor
      var now = Date.now();
      if (lastTap && lastTap.id === d.id && now - lastTap.t < 350 &&
          Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 24) {
        lastTap = null;
        e.preventDefault(); e.stopPropagation();
        openEditor(d.el, d.id);
      } else {
        lastTap = { id: d.id, t: now, x: e.clientX, y: e.clientY };
      }
      return;
    }
    lastTap = null;
    suppressClick = true;
    e.preventDefault(); e.stopPropagation();
    try { var sel = window.getSelection(); if (sel && sel.removeAllRanges) sel.removeAllRanges(); } catch (err) {}
    var found = find(d.id);
    if (!found) return;
    var P = window.__pdfapp;
    var pg = (P.pages || []).filter(function (p) { return p.id === found.pid; })[0];
    var s = 0;
    try { s = P.vpFor(pg, P.scaleOf(pg)).scale; } catch (err) {}
    if (!s || !isFinite(s)) s = (parseFloat(d.el.style.width) || 0) / (found.hit.w || 180);
    if (!s || !isFinite(s)) return;
    var k = s * zoom();
    found.hit.x = found.hit.x + d.dx / k;
    found.hit.y = found.hit.y - d.dy / k;
    render(d.el, found.pid);
    save();
  }

  function openEditor(el, id) {
    var found = find(id);
    if (!found || editing) return;
    var ta = document.createElement('textarea');
    ta.className = 'a-text-edit';
    ta.dir = el.dir || found.hit.dir || 'rtl';
    ta.style.left = el.style.left;
    ta.style.top = el.style.top;
    ta.style.width = el.style.width;
    ta.style.fontSize = el.style.fontSize;
    ta.style.lineHeight = el.style.lineHeight || '1.36';
    ta.style.color = el.style.color;
    ta.style.textAlign = el.style.textAlign;
    ta.value = found.hit.text || '';
    el.style.visibility = 'hidden';
    el.parentNode.appendChild(ta);
    editing = { ta: ta, el: el, id: id, pid: found.pid, orig: ta.value };
    var fit = function () {
      ta.style.height = 'auto';
      ta.style.height = Math.max(parseFloat(el.style.fontSize) * 1.36 || 20, ta.scrollHeight) + 'px';
    };
    ta.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    ta.addEventListener('input', fit);
    ta.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { ta.value = editing.orig; ta.blur(); }
    });
    ta.addEventListener('blur', function () {
      if (!editing || editing.ta !== ta) return;
      var val = (ta.value || '').replace(/\s+$/, '');
      var f2 = find(id);
      editing = null;
      try { ta.remove(); } catch (err) {}
      el.style.visibility = '';
      if (f2 && val && val !== f2.hit.text) {
        f2.hit.text = val;
        render(el, f2.pid);
        save();
      }
    });
    fit();
    try { ta.focus({ preventScroll: true }); } catch (err) { try { ta.focus(); } catch (e2) {} }
    try { ta.setSelectionRange(ta.value.length, ta.value.length); } catch (err) {}
  }

  document.addEventListener('pointerdown', down, true);
  document.addEventListener('pointermove', move, true);
  document.addEventListener('pointerup', up, true);
  document.addEventListener('pointercancel', up, true);
  document.addEventListener('click', function (e) {
    if (suppressClick && box(e)) { suppressClick = false; e.stopPropagation(); e.preventDefault(); }
  }, true);
})();
