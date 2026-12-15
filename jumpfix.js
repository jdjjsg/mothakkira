/* test path only: tap the page number to jump to a page */
(function () {
  if (window.__jumpfix) return;
  window.__jumpfix = true;
  var card = null, input = null;
  function pages() { return [].slice.call(document.querySelectorAll('[data-pid]')); }
  function total() { return pages().length; }
  function build() {
    if (card) return card;
    card = document.createElement('div');
    card.setAttribute('style', 'position:fixed;inset:0;z-index:10080;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.28);direction:rtl');
    var box = document.createElement('div');
    box.setAttribute('style', 'background:#fffdf8;color:#221f1a;border-radius:18px;padding:18px 18px 14px;width:min(84vw,320px);box-shadow:0 18px 44px rgba(0,0,0,.28);font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif');
    var h = document.createElement('div');
    h.textContent = 'انتقال إلى صفحة';
    h.setAttribute('style', 'font-weight:700;margin-bottom:12px');
    input = document.createElement('input');
    input.type = 'text';
    input.inputMode = 'numeric';
    input.autocomplete = 'off';
    input.setAttribute('style', 'width:100%;box-sizing:border-box;padding:12px 14px;border:1px solid #d9d2c4;border-radius:12px;font-size:20px;text-align:center;background:#fff;color:#221f1a;direction:ltr');
    var row = document.createElement('div');
    row.setAttribute('style', 'display:flex;gap:10px;margin-top:14px');
    var go = document.createElement('button');
    go.textContent = 'انتقال';
    go.setAttribute('style', 'flex:1;padding:12px;border:0;border-radius:12px;background:#1f6f5c;color:#fff;font-size:16px;font-weight:700');
    var cancel = document.createElement('button');
    cancel.textContent = 'إلغاء';
    cancel.setAttribute('style', 'flex:1;padding:12px;border:1px solid #d9d2c4;border-radius:12px;background:#fff;color:#221f1a;font-size:16px');
    row.appendChild(go); row.appendChild(cancel);
    box.appendChild(h); box.appendChild(input); box.appendChild(row);
    card.appendChild(box);
    card.addEventListener('click', function (e) { if (e.target === card) hide(); });
    go.addEventListener('click', submit);
    cancel.addEventListener('click', hide);
    input.addEventListener('input',function(){var v=toAscii(input.value);if(v!==input.value)input.value=v;});
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); if (e.key === 'Escape') hide(); });
    document.body.appendChild(card);
    return card;
  }
  function show() {
    build();
    card.style.display = 'flex';
    input.value = '';
    setTimeout(function () { try { input.focus(); } catch (e) {} }, 40);
  }
  function hide() { if (card) card.style.display = 'none'; }
  function toAscii(v) {
    return String(v || '').replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); })
      .replace(/[^0-9]/g, '');
  }
  function submit() {
    var n = parseInt(toAscii(input && input.value), 10);
    var t = total();
    if (!n || !t) { hide(); return; }
    n = Math.max(1, Math.min(t, n));
    var el = pages()[n - 1];
    hide();
    if (!el) return;
    var sc = document.getElementById('r-scroll') || document.querySelector('.reader-scroll') || document.scrollingElement;
    if (sc && typeof el.offsetTop === 'number') sc.scrollTop = el.offsetTop - 6;
    else if (el.scrollIntoView) el.scrollIntoView();
  }
  document.addEventListener('click', function (e) {
    var chip = e.target && e.target.closest && e.target.closest('.pagechip');
    if (!chip) return;
    e.preventDefault(); e.stopPropagation();
    show();
  }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && card && card.style.display !== 'none') hide();
  });
})();
