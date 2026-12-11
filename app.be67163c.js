/* recovery stub: an older cached shell must never keep running an old build */
(function () {
  var go = function () { location.replace('./index.html?v=' + Date.now()); };
  try {
    Promise.resolve()
      .then(function () { return window.caches ? caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }) : null; })
      .then(function () { return (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) ? navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); }) : null; })
      .then(go, go);
  } catch (e) { go(); }
})();
