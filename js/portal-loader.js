/*
 * Chooses the portal's data layer. With Supabase settings in js/config.js it loads the live
 * layer (js/portal-supabase.js); otherwise the demo layer with sample data (js/portal-data.js).
 * Pages wait on window.PortalReady before calling window.PortalAPI.
 */
(function () {
  "use strict";
  var cfg = window.DPSV_CONFIG || {};
  var live = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);
  var base = (document.currentScript && document.currentScript.src || "").replace(/portal-loader\.js.*$/, "");
  // Served from this site (js/vendor, MIT licence) rather than a CDN, so no third-party script runs in the portal.
  var SUPABASE_JS = base + "vendor/supabase.js";

  function load(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src; s.onload = resolve;
      s.onerror = function () { reject(new Error("Could not load " + src + ". Check your internet connection and reload.")); };
      document.head.appendChild(s);
    });
  }

  window.PortalMode = live ? "live" : "demo";
  window.PortalReady = (live ? load(SUPABASE_JS).then(function () { return load(base + "portal-supabase.js"); })
                             : load(base + "portal-data.js"));
  document.documentElement.setAttribute("data-portal-mode", window.PortalMode);
})();
