(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var C = window.T20_CONFIG || {};
  var STORE_KEY = "dpsv_t20_demo_registrations";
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
  // Live mode only: read the real count from the database (public.t20_slots_taken). Falls back to SLOTS_LEFT above.
  (function () {
    var dc = window.DPSV_CONFIG || {};
    if (C.MODE !== "live" || C.SLOTS_FROM_DB === false || !dc.supabaseUrl || !dc.supabaseAnonKey) return;
    fetch(dc.supabaseUrl.replace(/\/$/, "") + "/rest/v1/rpc/t20_slots_taken", {
      method: "POST", headers: { apikey: dc.supabaseAnonKey, Authorization: "Bearer " + dc.supabaseAnonKey, "Content-Type": "application/json" }, body: "{}"
    }).then(function (r) { return r.ok ? r.json() : Promise.reject(); })
      .then(function (n) { if (typeof n === "number" && n >= 0) showSlots(Math.max(0, maxTeams - n)); })
      .catch(function () { /* keep the configured value */ });
  })();

  /* ---------- WhatsApp share (opens the share sheet only; no phone number) ---------- */
  var share = $("#wa-share");
  if (share) {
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

  /* ---------- payment gating ---------- */
  var payUrl = (C.T20_PAYMENT_URL || "").trim();
  var payActive = /^https:\/\//i.test(payUrl);
  var mode = String(C.PAYMENT_FIELDS_REQUIRED || "auto").toLowerCase();
  // Is payment detail (fields 12-14) required?
  var payRequired = mode === "required" || (mode !== "optional" && payActive);
  // Disabled in the demo only while the link is missing and the mode is "auto".
  var payDisabled = mode === "auto" && !payActive;
  var payBtn = $("#pay-btn"), payNote = $("#pay-note");
  if (payActive) {
    payBtn.disabled = false;
    payNote.textContent = "Opens the payment page in a new tab.";
    payBtn.addEventListener("click", function () { window.open(payUrl, "_blank", "noopener"); });
  } else {
    payBtn.disabled = true;
    payNote.textContent = "Online payment link will be activated shortly.";
  }
  if (payDisabled) {
    $$(".payfield input").forEach(function (i) { i.disabled = true; i.removeAttribute("required"); });
    $$(".preq").forEach(function (i) { i.hidden = true; });
  }
  if (!payRequired) $$(".preq").forEach(function (i) { i.hidden = true; });

  /* ---------- helpers ---------- */
  function setErr(el, msg) {
    var f = el.closest(".field");
    var e = f.querySelector(":scope > .err");
    if (!msg) { f.classList.remove("invalid"); if (e) e.remove(); el.removeAttribute("aria-invalid"); return true; }
    f.classList.add("invalid");
    if (!e) { e = document.createElement("div"); e.className = "err"; f.appendChild(e); }
    el.setAttribute("aria-invalid", "true");
    e.textContent = msg;
    return false;
  }
  function setGroupErr(group, msg) {
    var e = group.querySelector(":scope > .err");
    if (!msg) { group.classList.remove("invalid"); if (e) e.remove(); return true; }
    group.classList.add("invalid");
    if (!e) { e = document.createElement("div"); e.className = "err"; group.appendChild(e); }
    e.textContent = msg;
    return false;
  }
  function cleanPhone(v) { return v.replace(/[\s\-()]/g, "").replace(/^(\+91|91)(?=\d{10}$)/, ""); }
  var isMobile = function (v) { return /^[6-9]\d{9}$/.test(cleanPhone(v)); };
  var isEmail = function (v) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim()); };
  function isUrl(v) { try { var u = new URL(v.trim()); return u.protocol === "https:" || u.protocol === "http:"; } catch (e) { return false; } }
  var val = function (id) { return $(id).value.trim(); };
  var checked = function (name) { var r = $("input[name=" + name + "]:checked"); return r ? r.value : ""; };

  /* ---------- steps ---------- */
  var steps = $$(".t20-step"), dots = $$("#stepper li"), current = 1;
  function showStep(n, focus) {
    current = n;
    steps.forEach(function (s) { s.hidden = +s.getAttribute("data-step") !== n; });
    dots.forEach(function (d) {
      var k = +d.getAttribute("data-step");
      d.classList.toggle("done", k < n);
      if (k === n) d.setAttribute("aria-current", "step"); else d.removeAttribute("aria-current");
    });
    $("#back-btn").hidden = n === 1;
    $("#next-btn").hidden = n === 3;
    $("#submit-btn").hidden = n !== 3;
    $("#step-status").textContent = "Step " + n + " of 3";
    if (focus) {
      var card = $("#t20-card");
      card.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      var first = steps[n - 1].querySelector("input:not([disabled]), textarea");
      if (first) first.focus({ preventScroll: true });
    }
  }

  function validateStep(n) {
    var ok = true, first = null;
    function chk(inp, msg) { var good = setErr(inp, msg); if (!good && !first) first = inp; ok = good && ok; }
    function grp(g, msg) { var good = setGroupErr(g, msg); if (!good && !first) first = g.querySelector("input"); ok = good && ok; }
    var req = function (id, msg) { chk($(id), val(id) ? "" : msg); };

    if (n === 1) {
      chk($("#f-email"), isEmail(val("#f-email")) ? "" : "Enter a valid email address.");
      req("#f-school", "Enter the name of the school.");
      req("#f-address", "Enter the complete school address.");
      req("#f-principal", "Enter the name of the principal.");
      req("#f-coach", "Enter the name of the team coach.");
      chk($("#f-coach-wa"), isMobile(val("#f-coach-wa")) ? "" : "Enter a valid 10-digit mobile number.");
      chk($("#f-coach-email"), isEmail(val("#f-coach-email")) ? "" : "Enter a valid email address.");
      var alt = val("#f-alt");
      chk($("#f-alt"), !alt || /^[\d\s\-+()]{7,16}$/.test(alt) ? "" : "Enter a valid phone number.");
      req("#f-manager", "Enter the team manager name.");
      chk($("#f-manager-phone"), isMobile(val("#f-manager-phone")) ? "" : "Enter a valid 10-digit mobile number.");
      grp($('fieldset[aria-labelledby="lbl-age"]'), checked("age_category") ? "" : "Select the age category.");
      grp($('fieldset[aria-labelledby="lbl-squad"]'), checked("squad_size") ? "" : "Select the total number of players in the squad.");
    }
    if (n === 2) {
      if (payRequired) {
        req("#f-txn", "Enter the payment transaction ID / UTR number.");
        req("#f-paydate", "Enter the date of payment.");
        chk($("#f-proof"), val("#f-proof") ? (isUrl(val("#f-proof")) ? "" : "Enter a valid link (starting with https://).") : "Paste the Google Drive link of your payment screenshot.");
      } else if (!payDisabled && val("#f-proof")) {
        chk($("#f-proof"), isUrl(val("#f-proof")) ? "" : "Enter a valid link (starting with https://).");
      }
      grp($("#f-deposit"), $("#d-deposit").checked ? "" : "Please confirm the security deposit.");
    }
    if (n === 3) {
      var all = $$(".decl").every(function (c) { return c.checked; });
      grp($("#f-declaration"), all ? "" : "Please agree to all the conditions.");
    }
    $("#form-error").hidden = ok;
    if (first) first.focus();
    return ok;
  }

  $("#next-btn").addEventListener("click", function () { if (validateStep(current)) showStep(current + 1, true); });
  $("#back-btn").addEventListener("click", function () { $("#form-error").hidden = true; showStep(current - 1, true); });

  // clear errors as the user corrects them
  $("#t20-form").addEventListener("input", function (e) {
    var t = e.target;
    if (t.matches("input, textarea")) {
      if (t.closest(".field")) setErr(t, "");
      var g = t.closest("fieldset.choice"); if (g) setGroupErr(g, "");
    }
  });
  $("#t20-form").addEventListener("change", function (e) {
    var g = e.target.closest("fieldset.choice"); if (g) setGroupErr(g, "");
  });

  /* ---------- submit ---------- */
  function newRef() {
    var chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", out = "", a = new Uint8Array(6);
    (window.crypto || window.msCrypto).getRandomValues(a);
    for (var i = 0; i < 6; i++) out += chars[a[i] % chars.length];
    return "T20-" + out;
  }
  function collect(ref) {
    return {
      ref: ref,
      email: val("#f-email"),
      school_name: val("#f-school"),
      school_address: val("#f-address"),
      principal_name: val("#f-principal"),
      coach_name: val("#f-coach"),
      coach_whatsapp: cleanPhone(val("#f-coach-wa")),
      coach_email: val("#f-coach-email"),
      alternate_phone: val("#f-alt") ? cleanPhone(val("#f-alt")) : null,
      manager_name: val("#f-manager"),
      manager_phone: cleanPhone(val("#f-manager-phone")),
      age_category: checked("age_category"),
      squad_size: +checked("squad_size"),
      payment_txn_id: payDisabled ? null : (val("#f-txn") || null),
      payment_date: payDisabled ? null : (val("#f-paydate") || null),
      payment_screenshot_url: payDisabled ? null : (val("#f-proof") || null),
      deposit_ack: $("#d-deposit").checked,
      declarations: $$(".decl").every(function (c) { return c.checked; })
    };
  }
  var cfg = window.DPSV_CONFIG || {};
  var live = C.MODE === "live" && !!(cfg.supabaseUrl && cfg.supabaseAnonKey);
  if (!live) $("#t20-demo").hidden = false;

  function save(payload) {
    if (live) {
      // Live mode: anonymous insert-only into public.t20_registrations (supabase/t20_registrations.sql).
      return fetch(cfg.supabaseUrl.replace(/\/$/, "") + "/rest/v1/t20_registrations", {
        method: "POST",
        headers: { apikey: cfg.supabaseAnonKey, Authorization: "Bearer " + cfg.supabaseAnonKey, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify(payload)
      }).then(function (r) { if (!r.ok) return r.text().then(function (b) { throw new Error(b || r.statusText); }); });
    }
    // Demo mode: keep the submission in this browser only (nothing leaves the device).
    return new Promise(function (resolve, reject) {
      try {
        var all = JSON.parse(localStorage.getItem(STORE_KEY) || "[]");
        all.push({ saved_at: new Date().toISOString(), data: payload });
        localStorage.setItem(STORE_KEY, JSON.stringify(all));
        resolve();
      } catch (e) { reject(e); }
    });
  }

  function showDone(payload) {
    $("#t20-form").hidden = true;
    var done = $("#t20-done");
    $("#done-ref").textContent = payload.ref;
    $("#done-demo").hidden = live;
    $("#done-summary").textContent = payload.school_name + " · Age category: " + payload.age_category + " · Squad: " + payload.squad_size + " players.";
    if (!payActive) $("#done-pay-later").hidden = false;
    done.hidden = false;
    done.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    done.focus({ preventScroll: true });
  }

  $("#t20-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (current !== 3) { if (validateStep(current)) showStep(current + 1, true); return; }
    if (!validateStep(3)) return;
    // re-check earlier steps in case something was changed
    for (var n = 1; n <= 2; n++) { if (!validateStep(n)) { showStep(n, true); return; } }
    if ($("#f-company").value) return; // honeypot
    var btn = $("#submit-btn"), payload = collect(newRef());
    btn.disabled = true; btn.textContent = "Submitting…";
    save(payload).then(function () { showDone(payload); }).catch(function () {
      var e = $("#form-error");
      e.textContent = "We could not save the registration just now. Please try again, or call 83170 79200 / 89480 88386.";
      e.hidden = false;
    }).then(function () { btn.disabled = false; btn.textContent = "Submit registration"; });
  });

  showStep(1, false);
})();
