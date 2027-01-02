/* Rang-e-Bachpan — poster pull-back scroll story.
   Key-art poster (opening) → close on the When the River Calls poster → full River poster on the playbill wall
   → across to the Macbeth poster → wide view of both posters, "Two Plays, One Evening".
   Pure CSS transforms on layered poster images; no video. Never touches show.js booking logic. */
(function () {
  "use strict";
  var root = document.documentElement;
  var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  if (reduce) root.classList.add("reduced");
  var C = window.SHOW_CONFIG || {};

  Array.prototype.forEach.call(document.querySelectorAll("[data-flag]"), function (el) {
    el.hidden = C[el.getAttribute("data-flag")] !== true;
  });
  var gl = document.getElementById("guests-list");
  if (gl && Array.isArray(C.GUESTS)) {
    C.GUESTS.forEach(function (g) {
      if (!g || !g.name) return;
      var d = document.createElement("div"); d.className = "v2-guest";
      var b = document.createElement("b"); b.textContent = g.name; d.appendChild(b);
      if (g.role) { var sp = document.createElement("span"); sp.textContent = g.role; d.appendChild(sp); }
      gl.appendChild(d);
    });
  }
  var ot = document.getElementById("offer-text");
  if (ot && C.ROTARY_OFFER_TEXT) ot.textContent = C.ROTARY_OFFER_TEXT;

  /* Story posters follow the poster slots in config.js (same files as the Plays section). */
  Array.prototype.forEach.call(document.querySelectorAll("[data-story-poster]"), function (im) {
    var src = im.getAttribute("data-story-poster") === "river" ? C.POSTER_RIVER_SRC : C.POSTER_MACBETH_SRC;
    if (src && im.getAttribute("src") !== src) im.setAttribute("src", src);
  });

  var reveals = Array.prototype.slice.call(document.querySelectorAll("[data-reveal]"));
  if (!reduce && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("is-in"); });
  }

  var track = document.getElementById("ms-track");
  var key = document.getElementById("pb-key");
  var wall = document.querySelector(".pb-wall");
  var river = document.getElementById("pb-river");
  var mac = document.getElementById("pb-mac");
  var hdr = document.getElementById("ms-hdr");
  var sticky = document.getElementById("ms-sticky");
  var bookEl = document.getElementById("book");
  var afterEl = document.getElementById("ms-after");
  if (!track || !river || !mac) return;

  var RATIO = 1536 / 1024;
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function smooth(v) { var x = clamp01(v); return x * x * (3 - 2 * x); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  /* progress of p between a and b, smoothed */
  function seg(p, a, b) { return smooth((p - a) / (b - a)); }

  var caps = [
    { el: document.getElementById("ms-cap-1"), a: 0.47, b: 0.53, c: 0.59, d: 0.63 },
    { el: document.getElementById("ms-cap-2"), a: 0.72, b: 0.76, c: 0.83, d: 0.87 },
    { el: document.getElementById("ms-cap-3"), a: 0.88, b: 0.94, c: 2, d: 3 }
  ];

  function layout() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var phone = vw <= 760;
    var fullH = phone ? Math.min(vh * 0.54, vw * 0.84 * RATIO) : vh * 0.66;
    var fullW = fullH / RATIO;
    return { vw: vw, vh: vh, phone: phone, fullW: fullW, fullH: fullH };
  }

  function place(el, cx, cy, w, h, opacity) {
    el.style.width = w.toFixed(1) + "px";
    el.style.height = h.toFixed(1) + "px";
    el.style.transform = "translate3d(" + (cx - w / 2).toFixed(1) + "px," + (cy - h / 2).toFixed(1) + "px,0)";
    el.style.opacity = opacity.toFixed(3);
  }

  function render(p) {
    var L = layout(), vw = L.vw, vh = L.vh, phone = L.phone;
    var W = L.fullW, H = L.fullH;

    /* Key art: holds, then grows past the viewer and fades (a pull-through into the poster) */
    var kOut = seg(p, 0.08, 0.24);
    if (key) {
      key.style.opacity = (1 - kOut).toFixed(3);
      key.style.visibility = kOut >= 1 ? "hidden" : "visible";
      key.style.transform = reduce ? "none" : "scale(" + (1 + 0.55 * kOut).toFixed(4) + ")";
    }
    if (wall) wall.style.opacity = seg(p, 0.10, 0.24).toFixed(3);

    /* Camera over the poster wall.
       River poster centre at world x=0; Macbeth poster centre at x = W + gap.
       The gap keeps the other poster off-screen while one poster is shown in full. */
    /* wide gap while one poster is shown; closes up for the final side-by-side composition */
    var gapWide = W * (phone ? 0.55 : 1.0), gapClose = W * 0.12;
    var gap = p < 0.76 ? gapWide : lerp(gapWide, gapClose, seg(p, 0.76, 0.92));
    var macX = W + gap;
    var detailZ = phone ? (vw * 1.45) / W : (vw * 0.95) / W;
    var bothSpan = 2 * W + gap;
    var bothZ = phone ? (vw * 0.92) / bothSpan : Math.min((vw * 0.62) / bothSpan, (vh * 0.60) / H);

    /* zoom keyframes (in poster-widths) */
    var z;
    if (p < 0.24) z = detailZ * lerp(1.10, 1, seg(p, 0.08, 0.24));
    else if (p < 0.34) z = detailZ;
    else if (p < 0.52) z = lerp(detailZ, 1, seg(p, 0.34, 0.52));
    else if (p < 0.62) z = 1;
    else if (p < 0.76) z = 1;
    else z = lerp(1, bothZ, seg(p, 0.76, 0.92));

    /* camera centre x: river detail → river full → across to Macbeth → midpoint of both */
    var cx;
    if (p < 0.62) cx = 0;
    else if (p < 0.76) cx = lerp(0, macX, seg(p, 0.62, 0.76));
    else cx = lerp(macX, macX / 2, seg(p, 0.76, 0.92));

    /* vertical focus: detail looks at the title area (~40% down the poster) */
    var focusDetail = (0.40 - 0.5) * H;
    var fy = p < 0.34 ? focusDetail : lerp(focusDetail, 0, seg(p, 0.34, 0.52));

    /* screen placement: phone keeps the lower part free for captions */
    var screenCY = phone ? vh * 0.47 : vh * 0.52;
    if (!phone && p > 0.76) screenCY = lerp(vh * 0.52, vh * 0.43, seg(p, 0.76, 0.92));
    if (phone && p > 0.76) screenCY = lerp(vh * 0.47, vh * 0.50, seg(p, 0.76, 0.92));

    /* desktop: river poster sits right of centre (caption on the left), Macbeth left of centre (caption on the right) */
    var screenCX = vw / 2;
    if (!phone) {
      var shiftR = vw * 0.10, shiftM = -vw * 0.10;
      var off = shiftR;
      if (p >= 0.62 && p < 0.76) off = lerp(shiftR, shiftM, seg(p, 0.62, 0.76));
      else if (p >= 0.76) off = lerp(shiftM, 0, seg(p, 0.76, 0.92));
      screenCX = vw / 2 + off;
    }

    var posterIn = seg(p, 0.12, 0.24);
    var w = W * z, h = H * z;
    var rx = screenCX + (0 - cx) * z;
    var mx = screenCX + (macX - cx) * z;
    var cy = screenCY - fy * z;
    place(river, rx, cy, w, h, posterIn);
    place(mac, mx, cy, w, h, posterIn);

    for (var i = 0; i < caps.length; i++) {
      var c = caps[i]; if (!c.el) continue;
      var a = seg(p, c.a, c.b) * (1 - seg(p, c.c, c.d));
      c.el.style.opacity = a.toFixed(3);
      c.el.classList.toggle("is-active", a > 0.01);
      if (!reduce) c.el.style.setProperty("--cap-shift", ((1 - seg(p, c.a, c.b)) * 24).toFixed(1) + "px");
    }

    if (hdr && afterEl) {
      hdr.setAttribute("data-tone", afterEl.getBoundingClientRect().top <= 72 ? "paper" : "light");
    }
    if (sticky && bookEl && afterEl) {
      var past = afterEl.getBoundingClientRect().top < vh * 0.6;
      var br = bookEl.getBoundingClientRect();
      sticky.classList.toggle("is-visible", past && !(br.top < vh * 0.9 && br.bottom > 0));
    }
  }

  if (reduce) return;

  var eased = 0, last = performance.now(), running = false;
  function progress() {
    var r = track.getBoundingClientRect();
    return clamp01(-r.top / Math.max(1, track.offsetHeight - window.innerHeight));
  }
  function tick(ts) {
    var dt = Math.min(64, ts - last); last = ts;
    var goal = progress();
    eased += (goal - eased) * (1 - Math.exp(-dt / 110));
    if (Math.abs(goal - eased) < 0.0004) eased = goal;
    render(eased);
    if (eased !== goal) requestAnimationFrame(tick); else running = false;
  }
  function kick() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); } }
  window.addEventListener("scroll", kick, { passive: true });
  window.addEventListener("resize", function () { render(eased); kick(); });
  eased = progress();
  render(eased);
})();
