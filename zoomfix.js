/* test-path only: keep a zoomed page in the middle of the screen.
   the app centres the page before scaling it and then scales from its left edge,
   so any zoom below 100% leaves the page off to one side. */
(function () {
  function fix() {
    const wrap = document.querySelector('.zoom-wrap');
    if (!wrap) return;
    const inner = wrap.firstElementChild;
    const tr = (inner && inner.style && inner.style.transform) || '';
    const m = /scale\(([\d.]+)\)/.exec(tr);
    const z = m ? parseFloat(m[1]) : 1;
    if (Math.abs(z - 1) < 0.001) {
      if (wrap.style.justifyContent) { wrap.style.justifyContent = ''; wrap.style.marginLeft = ''; wrap.style.marginRight = ''; }
    } else {
      if (wrap.style.justifyContent !== 'flex-start') wrap.style.justifyContent = 'flex-start';
      if (wrap.style.marginLeft !== 'auto') { wrap.style.marginLeft = 'auto'; wrap.style.marginRight = 'auto'; }
    }
  }
  setInterval(fix, 300);
  document.addEventListener('scroll', fix, true);
  window.addEventListener('resize', fix);
})();
