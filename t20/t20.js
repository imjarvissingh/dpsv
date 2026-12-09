(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var C = window.T20_CONFIG || {};
  var releaseOpen = C.PUBLIC_REGISTRATION_OPEN === true && /^https:\/\//i.test(C.T20_PAYMENT_URL || "");
  if (releaseOpen) {
    var template = $("#t20-registration-template");
    template.parentNode.insertBefore(template.content.cloneNode(true), template);
    $("#review-notice").hidden = true;
    $("#slots-tile").hidden = false;
    $$('a[href="#register"]').forEach(function (a) { a.textContent = "Register your team"; });
  }
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- config-driven text ---------- */
  function inr(n) { return Number(n).toLocaleString("en-IN"); }
  $$("[data-cfg]").forEach(function (el) { var v = C[el.getAttribute("data-cfg")]; if (v !== undefined && v !== "") el.textContent = v; });
  $$("[data-cfg-num]").forEach(function (el) { var v = C[el.getAttribute("data-cfg-num")]; if (v !== undefined) el.textContent = inr(v); });
  $("#y").textContent = new Date().getFullYear();
  if (C.LAST_DATE) $("#last-date").textContent = C.LAST_DATE;
  if (C.T20_BROCHURE_URL && (/^https:\/\//i.test(C.T20_BROCHURE_URL) || !/^[a-z]+:/i.test(C.T20_BROCHURE_URL))) {
    var bb = $("#brochure-btn"); bb.href = C.T20_BROCHURE_URL; bb.hidden = false;
  }

  /* ---------- menu ---------- */
  var toggle = $(".nav-toggle"), nav = $("#site-nav");
  toggle.addEventListener("click", function () { var o = nav.classList.toggle("open"); toggle.setAttribute("aria-expanded", String(o)); });
  nav.addEventListener("click", function (e) { if (e.target.tagName === "A") { nav.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); } });

  /* ---------- scoreboard countdown ---------- */
  var pad = function (n) { return (n < 10 ? "0" : "") + n; };
  var startIso = C.TOURNAMENT_START || "2027-01-20T00:00:00+05:30";
  var startMs = Date.parse(startIso);
  var endMs = startMs + 3 * 864e5; // tournament runs 20-22 January
  function tick() {
    var now = Date.now(), box = $("#scoreboard");
    if (!box || isNaN(startMs)) return;
    if (now >= startMs) {
      $("#sb-countdown").hidden = true;
      var live = $("#sb-live"); live.hidden = false;
      live.textContent = now < endMs ? "TOURNAMENT UNDER WAY" : "THANK YOU FOR PLAYING";
      return;
    }
    var s = Math.floor((startMs - now) / 1000);
    $("#sb-d").textContent = pad(Math.floor(s / 86400));
    $("#sb-h").textContent = pad(Math.floor(s % 86400 / 3600));
    $("#sb-m").textContent = pad(Math.floor(s % 3600 / 60));
    $("#sb-s").textContent = pad(s % 60);
  }
  tick(); setInterval(tick, 1000);

  /* ---------- slots tile ---------- */
  var maxTeams = +C.MAX_TEAMS || 8;
  var left = C.SLOTS_LEFT === undefined || C.SLOTS_LEFT === null || C.SLOTS_LEFT === "" ? maxTeams : Math.max(0, Math.min(maxTeams, +C.SLOTS_LEFT));
  $("#slots-max").textContent = maxTeams;
  function showSlots(n) {
    $("#slots-left").textContent = n;
    $("#slots-tile").setAttribute("aria-label", "Slots left: " + n + " of " + maxTeams + " teams");
  }
  showSlots(left);
  // The public count = teams whose payment the T20 admin has VERIFIED (see supabase/t20_registrations.sql).
  window.T20_SLOTS = { max: maxTeams, left: left, verified: null };
  function publishSlots(n, fromDb) {
    showSlots(n);
    window.T20_SLOTS = { max: maxTeams, left: n, verified: fromDb ? maxTeams - n : null };
    try { document.dispatchEvent(new CustomEvent("t20:slots", { detail: window.T20_SLOTS })); } catch (e) {}
  }
  publishSlots(left, false);
  // Live mode only: read the real count from the database (public.t20_slots_taken). Falls back to SLOTS_LEFT above.
  (function () {
    var dc = window.DPSV_CONFIG || {};
    if (!releaseOpen || C.MODE !== "live" || C.SLOTS_FROM_DB === false || !dc.supabaseUrl || !dc.supabaseAnonKey) return;
    fetch(dc.supabaseUrl.replace(/\/$/, "") + "/rest/v1/rpc/t20_slots_taken", {
      method: "POST", headers: { apikey: dc.supabaseAnonKey, Authorization: "Bearer " + dc.supabaseAnonKey, "Content-Type": "application/json" }, body: "{}"
    }).then(function (r) { return r.ok ? r.json() : Promise.reject(); })
      .then(function (n) { if (typeof n === "number" && n >= 0) publishSlots(Math.max(0, maxTeams - n), true); })
      .catch(function () { /* keep the configured value */ });
  })();

  /* ---------- WhatsApp share (opens the share sheet only; no phone number) ---------- */
  var share = $("#wa-share");
  if (share && releaseOpen) {
    share.hidden = false;
    var pageUrl = C.SHARE_URL || (location.origin && location.origin !== "null" ? location.origin + location.pathname : location.href);
    var text = "DPS Varanasi T20 Championship, Under-14 Boys, " + (C.DATES_LABEL || "20\u201322 January 2027") +
      ". Only 8 teams, first come, first served. Register your team: " + pageUrl;
    share.href = "https://wa.me/?text=" + encodeURIComponent(text);
  }

  /* ---------- scroll-in animation ---------- */
  var reveals = $$(".reveal");
  if (reduceMotion || !("IntersectionObserver" in window)) {
    reveals.forEach(function (el) { el.classList.add("in"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { threshold: 0.12 });
    reveals.forEach(function (el) { io.observe(el); });
  }

  // The public review draft must not load the data-collecting form.
  if (releaseOpen) {
    var registrationScript = document.createElement("script");
    registrationScript.src = "form.js";
    document.body.appendChild(registrationScript);
  }
})();
