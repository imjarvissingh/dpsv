(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var C = window.T20_CONFIG || {};
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var ROLES = ["Batter", "Bowler", "All-rounder", "Wicket-keeper"];
  var CLASSES = ["IV", "V", "VI", "VII", "VIII", "IX", "X"];
  var MIN_P = +C.MIN_PLAYERS || 11, MAX_P = +C.MAX_PLAYERS || 15;
  var STORE_KEY = "dpsv_t20_demo_registrations";

  /* ---------- config-driven text ---------- */
  function fmtDate(iso) { var p = iso.split("-"); return +p[2] + " " + MONTHS[+p[1] - 1] + " " + p[0]; }
  function inr(n) { return Number(n).toLocaleString("en-IN"); }
  document.querySelectorAll("[data-cfg]").forEach(function (el) { var v = C[el.getAttribute("data-cfg")]; if (v !== undefined && v !== "") el.textContent = v; });
  document.querySelectorAll("[data-cfg-num]").forEach(function (el) { var v = C[el.getAttribute("data-cfg-num")]; if (v !== undefined) el.textContent = inr(v); });
  $("#y").textContent = new Date().getFullYear();

  /* ---------- age rule ---------- */
  // Under MAX_AGE_EXCLUSIVE on AGE_AS_OF: the earliest allowed birth date is (AGE_AS_OF minus that many years) plus one day.
  var asOf = C.AGE_AS_OF || "2027-01-20";
  var maxAge = +C.MAX_AGE_EXCLUSIVE || 14, minAge = +C.MIN_AGE || 8;
  function shiftYears(iso, years, plusDays) {
    var p = iso.split("-").map(Number);
    var d = new Date(Date.UTC(p[0] - years, p[1] - 1, p[2] + (plusDays || 0)));
    return d.toISOString().slice(0, 10);
  }
  var dobMin = shiftYears(asOf, maxAge, 1);   // born on or after this date
  var dobMax = shiftYears(asOf, minAge, 0);   // born on or before this date (typing-mistake guard)
  $("#pmin").textContent = MIN_P; $("#pmax").textContent = MAX_P;
  $("#pasof").textContent = fmtDate(asOf); $("#pearliest").textContent = fmtDate(dobMin);
  $("#age-cutoff-note").textContent = fmtDate(asOf);
  if (C.LAST_DATE) $("#last-date").textContent = C.LAST_DATE;
  if (C.T20_BROCHURE_URL) { var b = $("#brochure-btn"); b.href = C.T20_BROCHURE_URL; b.hidden = false; }

  function validDob(v) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return "Enter the date of birth.";
    var d = new Date(v + "T00:00:00Z");
    if (isNaN(d) || d.toISOString().slice(0, 10) !== v) return "That date doesn't look right.";
    if (v < dobMin) return "Over age: must be under " + maxAge + " on " + fmtDate(asOf) + " (born on or after " + fmtDate(dobMin) + ").";
    if (v > dobMax) return "Please check the date of birth.";
    return "";
  }

  /* ---------- menu + icons helpers ---------- */
  var toggle = $(".nav-toggle"), nav = $("#site-nav");
  toggle.addEventListener("click", function () { var o = nav.classList.toggle("open"); toggle.setAttribute("aria-expanded", String(o)); });
  nav.addEventListener("click", function (e) { if (e.target.tagName === "A") { nav.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); } });

  /* ---------- field errors (same look as the main site) ---------- */
  function setErr(el, msg) {
    var f = el.closest(".field, .pf");
    var e = f.querySelector(":scope > .err");
    if (!msg) { f.classList.remove("invalid"); if (e) e.remove(); el.removeAttribute("aria-invalid"); return true; }
    f.classList.add("invalid");
    if (!e) { e = document.createElement("div"); e.className = "err"; f.appendChild(e); }
    el.setAttribute("aria-invalid", "true");
    e.textContent = msg;
    return false;
  }
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { if (k === "text") n.textContent = attrs[k]; else n.setAttribute(k, attrs[k]); });
    (kids || []).forEach(function (c) { n.appendChild(c); });
    return n;
  }

  /* ---------- player rows (built with DOM calls, never innerHTML) ---------- */
  var list = $("#players"), uid = 0;
  function addPlayer() {
    if (list.children.length >= MAX_P) return;
    var i = ++uid;
    var name = el("input", { id: "p-name-" + i, maxlength: "100", autocomplete: "off", "aria-label": "Player name" });
    var dob = el("input", { id: "p-dob-" + i, type: "date", min: dobMin, max: dobMax, "aria-label": "Date of birth" });
    var cls = el("select", { id: "p-class-" + i, "aria-label": "Class" }, [el("option", { value: "", text: "Class" })].concat(CLASSES.map(function (c) { return el("option", { value: c, text: c }); })));
    var role = el("select", { id: "p-role-" + i, "aria-label": "Role" }, [el("option", { value: "", text: "Role" })].concat(ROLES.map(function (r) { return el("option", { value: r, text: r }); })));
    var cap = el("input", { type: "radio", name: "captain", id: "p-cap-" + i, "aria-label": "Captain" });
    var rm = el("button", { type: "button", class: "btn btn-ghost prm", "aria-label": "Remove player", text: "Remove" });
    var row = el("div", { class: "prow" }, [
      el("span", { class: "pno" }),
      rm,
      el("div", { class: "pf pname" }, [el("label", { for: name.id, text: "Player name" }), name]),
      el("div", { class: "pf" }, [el("label", { for: dob.id, text: "Date of birth" }), dob]),
      el("div", { class: "pf" }, [el("label", { for: cls.id, text: "Class" }), cls]),
      el("div", { class: "pf" }, [el("label", { for: role.id, text: "Role" }), role]),
      el("label", { class: "check pcap", for: cap.id }, [cap, el("span", { text: "Captain" })])
    ]);
    rm.addEventListener("click", function () { if (list.children.length > MIN_P) { row.remove(); renumber(); } });
    [name, dob, cls, role].forEach(function (inp) { inp.addEventListener("input", function () { setErr(inp, ""); }); inp.addEventListener("change", function () { setErr(inp, ""); }); });
    list.appendChild(row);
    renumber();
  }
  function renumber() {
    Array.prototype.forEach.call(list.children, function (r, idx) {
      r.querySelector(".pno").textContent = idx + 1;
      r.querySelector(".prm").hidden = list.children.length <= MIN_P;
    });
    $("#player-count").textContent = list.children.length + " of " + MAX_P + " players added";
    $("#add-player").disabled = list.children.length >= MAX_P;
  }
  for (var k = 0; k < MIN_P; k++) addPlayer();
  $("#add-player").addEventListener("click", function () { addPlayer(); var rows = list.children; rows[rows.length - 1].querySelector("input").focus(); });

  /* ---------- validation ---------- */
  function cleanPhone(v) { return v.replace(/\D/g, "").replace(/^91(?=\d{10}$)/, ""); }
  function validate() {
    var ok = true, first = null;
    function chk(inp, msg) { var good = setErr(inp, msg); if (!good && !first) first = inp; ok = good && ok; }
    var req = function (id, msg) { var i = $(id); chk(i, i.value.trim() ? "" : msg); };
    req("#f-school", "Enter the school name.");
    req("#f-address", "Enter the school address.");
    req("#f-city", "Enter the city.");
    req("#f-tic", "Enter the teacher's name.");
    chk($("#f-phone"), /^[6-9]\d{9}$/.test(cleanPhone($("#f-phone").value)) ? "" : "Enter a 10-digit Indian mobile number.");
    chk($("#f-email"), /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test($("#f-email").value.trim()) ? "" : "Enter a valid email address.");

    var seen = {}, rows = list.children, capChosen = false, perr = $("#players-err");
    perr.hidden = true;
    Array.prototype.forEach.call(rows, function (r) {
      var n = r.querySelector("input:not([type])"), d = r.querySelector("input[type=date]"), sel = r.querySelectorAll("select");
      chk(n, n.value.trim() ? "" : "Enter the player's name.");
      chk(d, validDob(d.value));
      chk(sel[0], sel[0].value ? "" : "Choose the class.");
      chk(sel[1], sel[1].value ? "" : "Choose the role.");
      var key = n.value.trim().toLowerCase() + "|" + d.value;
      if (n.value.trim() && d.value) { if (seen[key]) chk(n, "This player is listed twice."); seen[key] = true; }
      if (r.querySelector("input[type=radio]").checked) capChosen = true;
    });
    if (rows.length < MIN_P) { perr.textContent = "Add at least " + MIN_P + " players."; perr.hidden = false; ok = false; first = first || $("#add-player"); }
    else if (!capChosen) { perr.textContent = "Select one player as captain."; perr.hidden = false; ok = false; first = first || rows[0].querySelector("input[type=radio]"); }

    [["#d-age", "Please confirm the ages."], ["#d-rules", "Please accept the rules."], ["#d-deposit", "Please acknowledge the cash deposit."], ["#d-consent", "Please confirm parent or guardian consent."]].forEach(function (c) {
      var i = $(c[0]); chk(i, i.checked ? "" : c[1]);
    });
    $("#form-error").hidden = ok;
    if (first) first.focus();
    return ok;
  }
  ["#f-school", "#f-address", "#f-city", "#f-tic", "#f-phone", "#f-email", "#d-age", "#d-rules", "#d-deposit", "#d-consent"].forEach(function (id) {
    var i = $(id); i.addEventListener("input", function () { setErr(i, ""); }); i.addEventListener("change", function () { setErr(i, ""); });
  });
  list.addEventListener("change", function (e) { if (e.target.type === "radio") $("#players-err").hidden = true; });

  /* ---------- submission ---------- */
  function newRef() {
    var chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", out = "", a = new Uint8Array(6);
    (window.crypto || window.msCrypto).getRandomValues(a);
    for (var i = 0; i < 6; i++) out += chars[a[i] % chars.length];
    return "T20-" + out;
  }
  function collect(ref) {
    var players = [], captain = "";
    Array.prototype.forEach.call(list.children, function (r) {
      var sel = r.querySelectorAll("select"), name = r.querySelector("input:not([type])").value.trim();
      players.push({ name: name, dob: r.querySelector("input[type=date]").value, "class": sel[0].value, role: sel[1].value });
      if (r.querySelector("input[type=radio]").checked) captain = name;
    });
    return {
      ref: ref,
      school_name: $("#f-school").value.trim(),
      school_address: $("#f-address").value.trim(),
      city: $("#f-city").value.trim(),
      incharge_name: $("#f-tic").value.trim(),
      incharge_phone: cleanPhone($("#f-phone").value),
      incharge_email: $("#f-email").value.trim(),
      coach_name: $("#f-coach").value.trim() || null,
      captain_name: captain,
      players: players,
      declarations: true
    };
  }
  var cfg = window.DPSV_CONFIG || {};
  var live = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);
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
    $("#done-summary").textContent = payload.school_name + ", " + payload.city + " · " + payload.players.length + " players · captain " + payload.captain_name + ".";
    var url = (C.T20_PAYMENT_URL || "").trim(), btn = $("#pay-btn"), note = $("#pay-note");
    if (/^https:\/\//i.test(url)) {
      btn.disabled = false;
      note.textContent = "The payment page opens in a new tab. Quote reference " + payload.ref + " if asked.";
      btn.onclick = function () { window.open(url, "_blank", "noopener"); };
    } else {
      btn.disabled = true;
      note.textContent = "Online payment link will be activated shortly. Your registration is saved; we'll share the payment link.";
    }
    done.hidden = false;
    done.scrollIntoView({ behavior: "smooth", block: "start" });
    done.focus({ preventScroll: true });
  }

  $("#t20-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (!validate()) return;
    if ($("#f-company").value) return; // honeypot
    var btn = $("#submit-btn"), payload = collect(newRef());
    btn.disabled = true; btn.textContent = "Submitting…";
    save(payload).then(function () { showDone(payload); }).catch(function () {
      var e = $("#form-error");
      e.textContent = "We could not save the registration just now. Please try again, or call 83170 79200 / 89480 88386.";
      e.hidden = false;
    }).then(function () { btn.disabled = false; btn.textContent = "Submit registration"; });
  });
})();
