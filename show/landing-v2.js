/* Rang-e-Bachpan landing page v3: scroll reveals, progress line, sticky book bar, optional sections,
   short skippable intro, and progressive-enhancement lazy WebGL stage loader.
   Does not touch the booking form logic in show.js. */
(function () {
  "use strict";
  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) root.className += " reduced";
  var C = window.SHOW_CONFIG || {};

  /* Optional sections stay hidden until the school confirms them (flags in config.js). */
  Array.prototype.forEach.call(document.querySelectorAll("[data-flag]"), function (el) {
    el.hidden = C[el.getAttribute("data-flag")] !== true;
  });
  var gl = document.getElementById("guests-list");
  if (gl && Array.isArray(C.GUESTS)) {
    C.GUESTS.forEach(function (g) {
      if (!g || !g.name) return;
      var d = document.createElement("div"); d.className = "v2-guest";
      var b = document.createElement("b"); b.textContent = g.name; d.appendChild(b);
      if (g.role) { var s = document.createElement("span"); s.textContent = g.role; d.appendChild(s); }
      gl.appendChild(d);
    });
  }
  var ot = document.getElementById("offer-text");
  if (ot && C.ROTARY_OFFER_TEXT) ot.textContent = C.ROTARY_OFFER_TEXT;

  /* Short cinematic intro (<= 1.25s, skippable, never blocks Book tickets) */
  var introDone = false;
  var skipBtn = document.getElementById("v2-skip-intro");
  var introTimer = 0;
  function finishIntro(instant) {
    if (introDone) return;
    introDone = true;
    if (introTimer) { clearTimeout(introTimer); introTimer = 0; }
    root.classList.remove("v2-intro");
    if (instant) root.classList.add("v2-intro-done");
    if (skipBtn) skipBtn.hidden = true;
    if (window.__SHOW_STAGE__ && typeof window.__SHOW_STAGE__.finishIntro === "function") {
      window.__SHOW_STAGE__.finishIntro();
    }
  }
  if (!reduce) {
    root.classList.add("v2-intro");
    if (skipBtn) {
      skipBtn.hidden = false;
      skipBtn.addEventListener("click", function () { finishIntro(true); });
    }
    window.addEventListener("keydown", function onKey(e) {
      if (e.key === "Escape") { finishIntro(true); window.removeEventListener("keydown", onKey); }
    });
    document.addEventListener("click", function onBook(e) {
      if (e.target && e.target.closest && e.target.closest('a[href="#book"]')) {
        finishIntro(true);
        document.removeEventListener("click", onBook);
      }
    });
    introTimer = setTimeout(function () { finishIntro(false); }, 1250);
  } else {
    introDone = true;
  }

  /* Scroll reveals */
  var items = Array.prototype.slice.call(document.querySelectorAll("[data-reveal]"));
  if (!reduce && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add("is-in"); });
  }

  /* Header state, progress line, sticky mobile book bar */
  var nav = document.querySelector(".evt-nav");
  var bar = document.getElementById("v2-progress");
  var sticky = document.getElementById("v2-sticky");
  var hero = document.querySelector(".v2-hero");
  var book = document.getElementById("book");
  var ticking = false;
  function update() {
    ticking = false;
    var y = window.scrollY || window.pageYOffset || 0;
    var max = Math.max(1, root.scrollHeight - window.innerHeight);
    if (nav) nav.classList.toggle("is-scrolled", y > 12);
    if (bar) bar.style.transform = "scaleX(" + Math.min(1, y / max).toFixed(4) + ")";
    if (sticky && hero && book) {
      var past = y > hero.offsetTop + hero.offsetHeight - 80;
      var r = book.getBoundingClientRect();
      var bookVisible = r.top < window.innerHeight * 0.9 && r.bottom > 0;
      sticky.classList.toggle("is-visible", past && !bookVisible);
    }
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  update();

  /* Progressive enhancement: lazy-load WebGL stage only on capable devices after first paint */
  function webglSkipReason() {
    if (reduce) return "reduced-motion";
    var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn) {
      if (conn.saveData) return "save-data";
      if (conn.effectiveType === "slow-2g" || conn.effectiveType === "2g") return "slow-connection";
    }
    if (navigator.deviceMemory && navigator.deviceMemory <= 2) return "low-memory";
    if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) return "low-cores";
    try {
      var c = document.createElement("canvas");
      var ctx = c.getContext("webgl2") || c.getContext("webgl") || c.getContext("experimental-webgl");
      if (!ctx) return "no-webgl";
    } catch (e) {
      return "no-webgl";
    }
    return "";
  }

  var skip = webglSkipReason();
  if (skip) {
    window.__SHOW_STAGE_FALLBACK__ = skip;
    return;
  }

  function loadStage() {
    import("./stage-webgl.js?v=1").then(function (mod) {
      if (mod && typeof mod.initStage === "function") {
        mod.initStage({ skipIntro: introDone });
      }
    }).catch(function () {
      window.__SHOW_STAGE_FALLBACK__ = "load-error";
    });
  }

  /* Wait until after first paint so initial render is never delayed */
  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      if ("requestIdleCallback" in window) {
        window.requestIdleCallback(loadStage, { timeout: 250 });
      } else {
        setTimeout(loadStage, 60);
      }
    });
  });
})();
