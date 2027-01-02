/* Rang-e-Bachpan — MotionSites Renaissance Film scroll engine
   Single rAF loop, eased scroll-to-film table, CSP-clean <video> frame extractor
   with instant WebP still fallback for low-end Android phones & reduced motion.
   Never touches show.js booking logic. */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  if (reduce) root.classList.add("reduced");

  var C = window.SHOW_CONFIG || {};

  /* 1. Optional sections driven by config.js flags */
  Array.prototype.forEach.call(document.querySelectorAll("[data-flag]"), function (el) {
    el.hidden = C[el.getAttribute("data-flag")] !== true;
  });
  var gl = document.getElementById("guests-list");
  if (gl && Array.isArray(C.GUESTS)) {
    C.GUESTS.forEach(function (g) {
      if (!g || !g.name) return;
      var d = document.createElement("div");
      d.className = "v2-guest";
      var b = document.createElement("b");
      b.textContent = g.name;
      d.appendChild(b);
      if (g.role) {
        var sp = document.createElement("span");
        sp.textContent = g.role;
        d.appendChild(sp);
      }
      gl.appendChild(d);
    });
  }
  var ot = document.getElementById("offer-text");
  if (ot && C.ROTARY_OFFER_TEXT) ot.textContent = C.ROTARY_OFFER_TEXT;

  /* 2. Intro title reveal (smooth, immediate under reduced motion) */
  if (!reduce) {
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        root.classList.remove("ms-intro-pending");
      });
    });
  } else {
    root.classList.remove("ms-intro-pending");
  }

  /* 3. Scroll reveals below the film */
  var reveals = Array.prototype.slice.call(document.querySelectorAll("[data-reveal]"));
  if (!reduce && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("is-in"); });
  }

  /* 4. Pinned scroll-story film engine */
  var track = document.getElementById("ms-track");
  var stageWrap = document.getElementById("ms-stage-wrap");
  var canvas = document.getElementById("ms-canvas");
  var veil = document.getElementById("ms-film-veil");
  var heroEl = document.getElementById("ms-hero");
  var hdr = document.getElementById("ms-hdr");
  var sticky = document.getElementById("ms-sticky");
  var bookEl = document.getElementById("book");
  var afterEl = document.getElementById("ms-after");

  if (!track || !canvas) return;
  var cx = canvas.getContext("2d", { alpha: false });

  var STILLS = [
    "assets/stage-still-1.webp",
    "assets/stage-still-2.webp",
    "assets/stage-still-3.webp"
  ];
  var isPhone = Math.min(window.innerWidth, window.innerHeight) <= 760;
  var CLIPS = isPhone
    ? ["assets/stage-clip-1-sm.mp4", "assets/stage-clip-2-sm.mp4"]
    : ["assets/stage-clip-1.mp4", "assets/stage-clip-2.mp4"];

  var stillImgs = STILLS.map(function (src) {
    var im = new Image();
    im.decoding = "async";
    im.src = src;
    return im;
  });

  /* Low-end phone / Save-Data / reduced-motion check */
  function shouldSkipVideo() {
    if (reduce) return "reduced-motion";
    var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn) {
      if (conn.saveData) return "save-data";
      if (conn.effectiveType === "slow-2g" || conn.effectiveType === "2g") return "slow-connection";
    }
    if (navigator.deviceMemory && navigator.deviceMemory <= 2) return "low-memory";
    if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) return "low-cores";
    return "";
  }

  /* CSP-clean frame store: each clip holds an array of off-screen canvases / ImageBitmaps */
  var clipFrames = [[], []];
  var clipReady = [false, false];
  var skipVideoReason = shouldSkipVideo();
  if (skipVideoReason) {
    window.__SHOW_FILM_FALLBACK__ = skipVideoReason;
  }

  function decodeClip(idx) {
    if (idx >= CLIPS.length || skipVideoReason) return;
    var v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.src = CLIPS[idx];
    v.style.cssText = "position:fixed;width:2px;height:2px;opacity:0.01;pointer-events:none;left:-9999px;top:0;";
    document.body.appendChild(v);

    var targetFps = isPhone ? 10 : 14;
    var maxW = isPhone ? 720 : 1080;
    var lastCaptured = -1;
    var finished = false;

    function cleanup() {
      if (finished) return;
      finished = true;
      try { v.pause(); v.removeAttribute("src"); v.load(); } catch (_) {}
      if (v.parentNode) v.parentNode.removeChild(v);
      if (clipFrames[idx].length > 4) clipReady[idx] = true;
      decodeClip(idx + 1);
    }

    function captureFrame() {
      if (finished || !v.videoWidth || !v.videoHeight) return;
      var step = Math.floor(v.currentTime * targetFps);
      if (step <= lastCaptured) return;
      lastCaptured = step;
      var scale = Math.min(1, maxW / v.videoWidth);
      var w = Math.round(v.videoWidth * scale);
      var h = Math.round(v.videoHeight * scale);
      if (typeof createImageBitmap === "function") {
        createImageBitmap(v, { resizeWidth: w, resizeHeight: h }).then(function (bm) {
          if (!finished) clipFrames[idx].push(bm);
        }).catch(function () {});
      } else {
        var oc = document.createElement("canvas");
        oc.width = w; oc.height = h;
        oc.getContext("2d").drawImage(v, 0, 0, w, h);
        clipFrames[idx].push(oc);
      }
    }

    v.addEventListener("loadedmetadata", function () {
      v.playbackRate = 2.5;
      var p = v.play();
      if (p && p.catch) {
        p.catch(function () { cleanup(); });
      }
      function stepLoop() {
        if (finished) return;
        captureFrame();
        if (v.ended || (v.duration && v.currentTime >= v.duration - 0.04)) {
          cleanup();
          return;
        }
        if ("requestVideoFrameCallback" in v) {
          v.requestVideoFrameCallback(stepLoop);
        } else {
          requestAnimationFrame(stepLoop);
        }
      }
      stepLoop();
    }, { once: true });

    v.addEventListener("error", cleanup, { once: true });
    setTimeout(cleanup, 12000);
  }

  /* Defer video decoding until after first paint */
  if (!skipVideoReason) {
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if ("requestIdleCallback" in window) {
          window.requestIdleCallback(function () { decodeClip(0); }, { timeout: 600 });
        } else {
          setTimeout(function () { decodeClip(0); }, 180);
        }
      });
    });
  }

  /* Draw helper: cover-fit centered with optional alpha */
  function drawImg(im, W, H, alpha) {
    var iw = im.naturalWidth || im.width;
    var ih = im.naturalHeight || im.height;
    if (!iw || !ih) return false;
    var scale = Math.max(W / iw, H / ih);
    var w = iw * scale;
    var h = ih * scale;
    var x = (W - w) / 2;
    var y = (H - h) / 2;
    cx.globalAlpha = alpha;
    cx.drawImage(im, x, y, w, h);
    cx.globalAlpha = 1;
    return true;
  }

  function renderFilm(t) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = Math.max(2, Math.round(canvas.clientWidth * dpr));
    var H = Math.max(2, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    cx.fillStyle = "#e8cca9";
    cx.fillRect(0, 0, W, H);

    var clamped = Math.max(0, Math.min(2, t));
    var k = clamped >= 2 ? 1 : Math.floor(clamped);
    var local = clamped - k;
    var frames = clipFrames[k];

    if (clipReady[k] && frames.length > 2) {
      var fi = Math.min(frames.length - 1, Math.floor(local * (frames.length - 1)));
      drawImg(frames[fi], W, H, 1);
      return;
    }

    /* Smooth WebP still crossfade while decoding or on low-end / reduced-motion */
    var a = stillImgs[k];
    var b = stillImgs[Math.min(2, k + 1)];
    if (a && a.complete && a.naturalWidth) drawImg(a, W, H, 1);
    if (local > 0.01 && b && b.complete && b.naturalWidth) drawImg(b, W, H, local);
  }

  /* Non-linear scroll-to-film table (progress p in 0..1 -> film t in 0..2):
     Flat while reading hero & captions, steeper during pull-backs. */
  var TABLE = [
    [0.00, 0.00],
    [0.10, 0.00],
    [0.36, 0.92],
    [0.54, 1.00],
    [0.80, 1.94],
    [1.00, 2.00]
  ];

  function mapScrollToFilm(p) {
    if (p <= 0) return 0;
    if (p >= 1) return 2;
    for (var i = 1; i < TABLE.length; i++) {
      if (p <= TABLE[i][0]) {
        var p0 = TABLE[i - 1][0], p1 = TABLE[i][0];
        var t0 = TABLE[i - 1][1], t1 = TABLE[i][1];
        var u = (p - p0) / (p1 - p0);
        return t0 + (t1 - t0) * u;
      }
    }
    return 2;
  }

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function smoothstep(v) { var x = clamp01(v); return x * x * (3 - 2 * x); }

  /* Captions with [inStart, inEnd, outStart, outEnd] in film time t (0..2) */
  var captions = [
    { el: document.getElementById("ms-cap-1"), w: [0.68, 0.90, 1.18, 1.38], stay: false },
    { el: document.getElementById("ms-cap-2"), w: [1.60, 1.84, 9.0, 9.5], stay: true }
  ];

  function updateCaption(c, t) {
    if (!c.el) return;
    var w = c.w;
    var alpha = 0;
    var shift = 105;
    if (t >= w[0] && (c.stay || t <= w[3])) {
      if (t < w[1]) {
        var u = smoothstep((t - w[0]) / (w[1] - w[0]));
        alpha = u;
        shift = (1 - u) * 105;
      } else if (!c.stay && t > w[2]) {
        var v = smoothstep((t - w[2]) / (w[3] - w[2]));
        alpha = 1 - v;
        shift = -v * 90;
      } else {
        alpha = 1;
        shift = 0;
      }
    }
    c.el.classList.toggle("is-active", alpha > 0.01);
    c.el.style.opacity = alpha.toFixed(3);
    var line = c.el.querySelector(".ms-cap-line");
    if (line) line.style.transform = "translateY(" + shift.toFixed(1) + "%)";
  }

  /* Main single animation loop */
  var easedP = 0;
  var lastTs = performance.now();

  function tick(ts) {
    var dt = Math.min(64, ts - lastTs);
    lastTs = ts;

    var vh = window.innerHeight || 1;
    var rect = track.getBoundingClientRect();
    var scrollable = Math.max(1, track.offsetHeight - vh);
    var goalP = clamp01(-rect.top / scrollable);

    if (reduce) {
      easedP = goalP;
    } else {
      easedP += (goalP - easedP) * (1 - Math.exp(-dt / 120));
    }

    var t = mapScrollToFilm(easedP);
    renderFilm(t);

    /* Stage grows smoothly from bottom hero framing to full-bleed during early pull-back */
    var grow = smoothstep(t / 0.42);
    if (stageWrap) {
      var minH = 66 + 34 * grow;
      stageWrap.style.width = "max(100vw, calc(" + minH.toFixed(2) + "svh * 16 / 9))";
      var maskPct = (28 * (1 - smoothstep((t - 0.12) / 0.3))).toFixed(1) + "%";
      stageWrap.style.setProperty("--ms-mask", maskPct);
    }
    if (veil) {
      veil.style.opacity = smoothstep((t - 0.35) / 0.4).toFixed(3);
    }

    /* Hero fades cleanly as the scrim lifts */
    if (heroEl) {
      var hOut = smoothstep(easedP / 0.16);
      heroEl.style.opacity = (1 - hOut).toFixed(3);
      heroEl.style.visibility = hOut > 0.99 ? "hidden" : "visible";
      var titleEl = heroEl.querySelector(".ms-hero-title");
      if (titleEl && !reduce) {
        titleEl.style.transform = "translateY(" + (hOut * 36).toFixed(1) + "px)";
      }
    }

    /* Update captions */
    for (var i = 0; i < captions.length; i++) updateCaption(captions[i], t);

    /* Header tone: light parchment -> dark stage -> solid paper below the film */
    if (hdr && afterEl) {
      var afterTop = afterEl.getBoundingClientRect().top;
      if (afterTop <= 72) {
        hdr.setAttribute("data-tone", "paper");
      } else if (t > 0.38) {
        hdr.setAttribute("data-tone", "dark");
      } else {
        hdr.setAttribute("data-tone", "light");
      }
    }

    /* Mobile sticky CTA */
    if (sticky && bookEl && afterEl) {
      var pastTrack = afterEl.getBoundingClientRect().top < vh * 0.5;
      var br = bookEl.getBoundingClientRect();
      var bookVisible = br.top < vh * 0.9 && br.bottom > 0;
      sticky.classList.toggle("is-visible", pastTrack && !bookVisible);
    }

    requestAnimationFrame(tick);
  }

  /* Ensure first frame draws as soon as still 1 loads */
  stillImgs[0].addEventListener("load", function () { renderFilm(0); }, { once: true });
  requestAnimationFrame(tick);
})();
