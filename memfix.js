/* memory: a rendered page holds two big bitmaps (the pdf canvas, up to ~3.5M
   pixels, and the annotation canvas at devicePixelRatio). the reader never
   freed them, so every page she scrolled past stayed in RAM until Chrome
   killed the tab ("Aw, Snap!"). this frees the bitmaps of pages far from the
   viewport and leaves everything else alone: layout size is kept in style,
   annotations live in data (not in the canvas), and the reader's own
   IntersectionObserver (900px margin, inside our keep margin) re-renders a
   freed page at the same scale before it scrolls back into view -- its
   blank-canvas check sees the 1x1 white pixel, drops the "rendered" mark and
   paints the page again, annotations included. visible quality is unchanged. */
(function () {
  if (window.__memfix) return;

  var KEEP = 1400; // px beyond the viewport kept rendered (> observer's 900)
  var freed = 0;

  function freeCanvas(c) {
    if (!c || c.width <= 1) return;
    c.width = 1;
    c.height = 1;
    try {
      var x = c.getContext('2d');
      x.fillStyle = '#ffffff';
      x.fillRect(0, 0, 1, 1);
    } catch (e) {}
    freed++;
  }

  function sweep() {
    var pages = document.querySelectorAll('.page');
    if (!pages.length) return;
    var vh = window.innerHeight || 800;
    for (var i = 0; i < pages.length; i++) {
      var pg = pages[i];
      if (pg._rendering || !pg._parts) continue;
      var r = pg.getBoundingClientRect();
      if (r.bottom > -KEEP && r.top < vh + KEEP) continue; // near: keep full quality
      freeCanvas(pg._parts.pdfCanvas);
      freeCanvas(pg._parts.annoCanvas);
    }
  }

  var queued = false;
  function queue() {
    if (queued) return;
    queued = true;
    setTimeout(function () { queued = false; sweep(); }, 400);
  }

  document.addEventListener('scroll', queue, true);
  setInterval(sweep, 3000);
  window.__memfix = { sweep: sweep, freed: function () { return freed; } };
})();
