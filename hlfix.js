/* the highlighter, by hand: a tap marks the word under her finger (not the whole
   line), and a bar she presses on and drags follows her finger instead of staying
   put. the app's own press handler still opens the handles; this only refines the
   mark to the word and adds the move. nothing else is touched. */
(function () {
  if (window.__hlfix) return;
  window.__hlfix = 1;

  var press = null;

  function app() { return window.__pdfapp || null; }
  function armed() {
    var on = document.querySelector('.tool.on[data-tool]');
    return on ? on.getAttribute('data-tool') : null;
  }
  function pageAt(x, y) {
    var el = document.elementFromPoint(x, y);
    var pgEl = el && el.closest && el.closest('.page');
    if (!pgEl) return null;
    var P = app();
    if (!P || !P.pages || !pgEl._parts || !pgEl._parts.box) return null;
    var page = null;
    for (var i = 0; i < P.pages.length; i++) if (P.pages[i].id === pgEl.dataset.pid) page = P.pages[i];
    if (!page) return null;
    var box = pgEl._parts.box.getBoundingClientRect();
    var z = (window.__reader && window.__reader.docZoom) || 1;
    return { pageEl: pgEl, pg: page, vp: P.vpFor(page, P.scaleOf(page)), box: box, z: z || 1 };
  }
  function barAt(info, x, y) {
    var P = app();
    var list = ((P.annos && P.annos[info.pg.id]) || []).filter(function (a) { return a && a.t === 'bar' && a.kind !== 'reveal'; });
    var lx = (x - info.box.left) / info.z, ly = (y - info.box.top) / info.z;
    var best = null, bd = 1e9;
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      var t = info.vp.convertToViewportPoint(a.x, a.y);
      var b = info.vp.convertToViewportPoint(a.x + (a.w || 0), a.y - (a.h || 0));
      var left = Math.min(t[0], b[0]), right = Math.max(t[0], b[0]);
      var top = Math.min(t[1], b[1]), bot = Math.max(t[1], b[1]);
      var pad = 6;
      if (lx >= left - pad && lx <= right + pad && ly >= top - pad && ly <= bot + pad) {
        var d = Math.abs(ly - (top + bot) / 2);
        if (d < bd) { bd = d; best = a; }
      }
    }
    return best;
  }
  function infoForBarAt(cx, cy) {
    var P = app();
    if (!P) return null;
    var els = document.querySelectorAll('.page');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (!el._parts || !el._parts.box) continue;
      var box = el._parts.box.getBoundingClientRect();
      if (cx < box.left || cx > box.right || cy < box.top || cy > box.bottom) continue;
      var page = null;
      for (var j = 0; j < P.pages.length; j++) if (P.pages[j].id === el.dataset.pid) page = P.pages[j];
      if (!page) continue;
      var z = (window.__reader && window.__reader.docZoom) || 1;
      var info = { pageEl: el, pg: page, vp: P.vpFor(page, P.scaleOf(page)), box: box, z: z || 1 };
      var bar = barAt(info, cx, cy);
      if (bar) return { info: info, bar: bar };
    }
    return null;
  }
  function wordAt(info, x, y) {
    var tl = info.pageEl._parts && info.pageEl._parts.textLayer;
    if (!tl) return null;
    var px = x - info.box.left, py = y - info.box.top;
    var best = null, bd = 1e9;
    var spans = tl.querySelectorAll('span');
    for (var i = 0; i < spans.length; i++) {
      var sp = spans[i], node = sp.firstChild;
      if (!node || !node.nodeValue) continue;
      var txt = node.nodeValue, re = /\S+/g, m;
      while ((m = re.exec(txt))) {
        var r = document.createRange();
        r.setStart(node, m.index);
        r.setEnd(node, m.index + m[0].length);
        var rect = r.getBoundingClientRect();
        if (!rect.width || !rect.height) continue;
        var lx = rect.left - info.box.left, ly = rect.top - info.box.top;
        var dx = px < lx ? lx - px : (px > lx + rect.width ? px - (lx + rect.width) : 0);
        var dy = py < ly ? ly - py : (py > ly + rect.height ? py - (ly + rect.height) : 0);
        if (dy > 14 || dx > 8) continue;
        var d = dy * 3 + dx;
        if (d < bd) { bd = d; best = { lx: lx, ly: ly, w: rect.width, h: rect.height, word: m[0] }; }
      }
    }
    return best;
  }
  function render(info) {
    var P = app();
    try { P.renderDom(info.pageEl, info.pg, P.vpFor(info.pg, P.scaleOf(info.pg))); } catch (e) {}
    // keep the handles on the bar while it moves
    try {
      var sc = document.getElementById('r-scroll') || document.querySelector('.r-scroll');
      if (sc) sc.dispatchEvent(new Event('scroll'));
    } catch (e) {}
  }
  function save() {
    var P = app();
    try { if (P.save) P.save(); } catch (e) {}
  }
  // a highlight keeps the thickness it was made with: the app measured it from the
  // ink of the word. only the position and the width are set here, never the height.
  function shape(info, word, bar) {
    var vp = info.vp;
    var hb = 14;   // fixed thickness: same for every word, scaled only by her slider
    var cyCss = word.ly + word.h / 2;
    var pt = vp.convertToPdfPoint(word.lx, cyCss);
    return { x: pt[0], y: pt[1] + hb / 2, w: word.w / vp.scale, hb: hb };
  }

  // a bar narrower than the two handles has no free body to grab: there a press on
  // a handle moves the whole bar, and the handles still resize anything wider.
  document.addEventListener('pointerdown', function (e) {
    if (e.isPrimary === false || e.button > 0) return;
    if (armed() !== 'pdfhi') return;
    var h = e.target && e.target.closest && e.target.closest('.bar-h');
    if (!h) return;
    var r = h.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var hit = infoForBarAt(cx, cy);
    if (!hit) return;
    var info = hit.info, bar = hit.bar;
    var t = info.vp.convertToViewportPoint(bar.x, bar.y);
    var b2 = info.vp.convertToViewportPoint(bar.x + bar.w, bar.y - bar.h);
    var lS = info.box.left + Math.min(t[0], b2[0]) * info.z;
    var rS = info.box.left + Math.max(t[0], b2[0]) * info.z;
    if (Math.abs(rS - lS) >= 46) return;                 // wide bar: handles resize as before
    // narrow bar: the outer part of a handle resizes, the part over the word moves it
    if (e.clientX < lS - 4 || e.clientX > rS + 4) return;
    e.preventDefault();
    e.stopPropagation();
    press = { info: info, bar: bar, before: [], x0: e.clientX, y0: e.clientY, moved: false, bx: bar.x, by: bar.y };
  }, true);

  document.addEventListener('pointerdown', function (e) {
    if (e.isPrimary === false || e.button > 0) return;
    if (armed() !== 'pdfhi') return;
    if (e.target && e.target.closest && e.target.closest('.bar-ui')) return;
    var info = pageAt(e.clientX, e.clientY);
    if (!info) return;
    var P = app();
    var before = ((P.annos && P.annos[info.pg.id]) || []).map(function (a) { return a.id; });
    var bar = barAt(info, e.clientX, e.clientY);
    press = { info: info, bar: bar, before: before, x0: e.clientX, y0: e.clientY, moved: false, bx: bar ? bar.x : 0, by: bar ? bar.y : 0 };
  }, true);

  document.addEventListener('pointermove', function (e) {
    if (!press || e.isPrimary === false) return;
    var dx = e.clientX - press.x0, dy = e.clientY - press.y0;
    if (!press.moved && Math.sqrt(dx * dx + dy * dy) < 8) return;
    if (!press.bar) return;               // a fresh mark: the app makes it, we refine on release
    press.moved = true;
    var b = press.bar, info = press.info;
    var k = (info.vp.scale || 1) * (info.z || 1);
    b.x = press.bx + dx / k;
    b.y = press.by - dy / k;
    b.__fixed = 1;
    render(info);
  }, true);

  document.addEventListener('pointerup', function (e) {
    if (!press || e.isPrimary === false) { press = null; return; }
    var p = press; press = null;
    var P = app();
    if (!P) return;
    if (p.bar) {
      if (p.moved) { p.bar.__fixed = 1; save(); }
      return;
    }
    // a tap on plain text: the app has just made a line-wide bar, cut it to the word
    var now = ((P.annos && P.annos[p.info.pg.id]) || []);
    var fresh = null;
    for (var i = 0; i < now.length; i++) {
      var a = now[i];
      if (a && a.t === 'bar' && p.before.indexOf(a.id) < 0) fresh = a;
    }
    if (!fresh) return;
    var word = wordAt(p.info, e.clientX, e.clientY);
    if (!word) return;
    var s = shape(p.info, word, fresh);
    var ratio = (fresh.hb > 0 && fresh.h > 0) ? fresh.h / fresh.hb : 1;
    fresh.x = s.x; fresh.y = s.y; fresh.w = s.w; fresh.hb = s.hb;
    fresh.h = s.hb * ratio;
    fresh.word = word.word;
    fresh.__fixed = 1;
    render(p.info);
    save();
  }, true);


  /* dragging a handle extends the bar sideways only: its thickness is locked
     to the value it had when the drag began, whatever else touches it */
  var lockH = null;
  document.addEventListener('pointerdown', function (e) {
    var hd = e.target && e.target.closest && e.target.closest('.bar-h');
    if (!hd) { lockH = null; return; }
    var r = hd.getBoundingClientRect();
    var hit = infoForBarAt(r.left + r.width / 2, r.top + r.height / 2);
    lockH = hit ? { bar: hit.bar, h: hit.bar.h, hb: hit.bar.hb, y: hit.bar.y } : null;
  }, true);
  document.addEventListener('pointermove', function () {
    if (!lockH) return;
    var L = lockH;
    requestAnimationFrame(function () {
      if (L.bar.h !== L.h) { L.bar.h = L.h; L.bar.hb = L.hb; L.bar.y = L.y; }
    });
  }, true);
  document.addEventListener('pointerup', function () { lockH = null; }, true);

  /* the translation card goes where she puts it, and stays there after a reload */
  (function () {
    var KEY = 'mthTrPos';
    var pos = null;
    try { pos = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { pos = null; }
    function card() { return document.querySelector('.mth-tr-card'); }
    function apply() {
      var c = card();
      if (!c) return;
      c.style.pointerEvents = 'auto';
      if (!pos || c.style.display === 'none') return;
      c.style.pointerEvents = 'auto';
      c.style.left = Math.round(pos.left) + 'px';
      c.style.top = Math.round(pos.top) + 'px';
    }
    setInterval(apply, 120);
    var drag = null;
    document.addEventListener('pointerdown', function (e) {
      var c = card();
      if (!c || c.style.display === 'none') return;
      if (!e.target || !e.target.closest || !e.target.closest('.mth-tr-card')) return;
      if (e.target.closest('button')) return;
      var r = c.getBoundingClientRect();
      drag = { x0: e.clientX, y0: e.clientY, left: r.left, top: r.top, c: c };
      c.style.pointerEvents = 'auto';
      e.preventDefault();
      e.stopPropagation();
    }, true);
    document.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var left = drag.left + (e.clientX - drag.x0), top = drag.top + (e.clientY - drag.y0);
      left = Math.max(4, Math.min(left, window.innerWidth - 60));
      top = Math.max(4, Math.min(top, window.innerHeight - 40));
      drag.c.style.left = Math.round(left) + 'px';
      drag.c.style.top = Math.round(top) + 'px';
      pos = { left: left, top: top };
      try { localStorage.setItem(KEY, JSON.stringify(pos)); } catch (e2) {}
      e.preventDefault();
      e.stopPropagation();
    }, true);
    function end() {
      if (!drag) return;
      drag = null;
      try { if (pos) localStorage.setItem(KEY, JSON.stringify(pos)); } catch (e) {}
      setTimeout(apply, 30);
    }
    document.addEventListener('pointerup', end, true);
    window.addEventListener('pointerup', end, true);
    document.addEventListener('pointercancel', end, true);
  })();
})();
