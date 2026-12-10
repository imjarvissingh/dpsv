/* DPS Varanasi T20 Championship: registration form (pay-first, autosave, drop-off tracking).
   No third-party scripts. Talks only to this site's Supabase project (see supabase/t20_registrations.sql). */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var C = window.T20_CONFIG || {};
  var D = window.DPSV_CONFIG || {};
  var form = $("#t20-form");
  if (!form) return;
  var live = C.MODE === "live" && !!(D.supabaseUrl && D.supabaseAnonKey);
  var base = (D.supabaseUrl || "").replace(/\/$/, "");
  var STATE_KEY = "t20_reg_v2";
  var DEMO_KEY = "dpsv_t20_demo_registrations";
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia && window.matchMedia("(pointer: fine)").matches;
  var SCREENS = ["school", "coach", "team", "declare", "pay"];
  var PCT = { school: 0, coach: 20, team: 40, declare: 60, pay: 80, done: 100 };
  var STEP_NAME = { 1: "Team details", 2: "Declaration", 3: "Payment" };
  var FIELDS = { email: "#f-email", school_name: "#f-school", school_address: "#f-address", principal_name: "#f-principal",
    coach_name: "#f-coach", coach_whatsapp: "#f-coach-wa", coach_email: "#f-coach-email", alternate_phone: "#f-alt",
    manager_name: "#f-manager", manager_phone: "#f-manager-phone",
    payment_txn_id: "#f-txn", payment_date: "#f-paydate", payment_screenshot_url: "#f-proof" };

  /* ---------- small helpers ---------- */
  function rnd(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); }
  function uuid() { var h = rnd(16).split(""); h[12] = "4"; h[16] = "89ab"[parseInt(h[16], 16) & 3]; h = h.join(""); return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20); }
  function sha256hex(s) { return crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)).then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); }); }
  function load() { try { return JSON.parse(localStorage.getItem(STATE_KEY) || "null"); } catch (e) { return null; } }
  function fresh() { return { sid: uuid(), tok: rnd(24), data: {}, screen: "school", reg: null, done: false, ev: {} }; }
  var S = load(); if (!S || !S.sid || !S.tok) S = fresh(); S.ev = S.ev || {}; S.data = S.data || {};
  function persist() { try { localStorage.setItem(STATE_KEY, JSON.stringify(S)); } catch (e) {} }
  function today() { var d = new Date(Date.now() + 330 * 60000); return d.toISOString().slice(0, 10); }
  function cleanPhone(v) { var d = String(v || "").replace(/[^\d]/g, ""); if (d.length === 12 && d.indexOf("91") === 0) d = d.slice(2); if (d.length === 11 && d[0] === "0") d = d.slice(1); return d; }
  function val(sel) { var e = $(sel); return e ? e.value.trim() : ""; }
  function device() {
    var ua = navigator.userAgent || "", w = Math.min(window.innerWidth || 9999, (screen && screen.width) || 9999);
    if (/Mobi|iPhone|Android.+Mobile/i.test(ua) || w < 600) return "mobile";
    if (/iPad|Tablet|Android/i.test(ua) || (w < 1100 && "ontouchstart" in window)) return "tablet";
    return "desktop";
  }
  function referrer() {
    var u = new URLSearchParams(location.search).get("utm_source");
    if (u) return ("utm:" + u).slice(0, 300);
    try { if (!document.referrer) return null; var r = new URL(document.referrer); return (r.origin + r.pathname).slice(0, 300); } catch (e) { return null; }
  }
  function api(path, body, extra) {
    var h = { apikey: D.supabaseAnonKey, Authorization: "Bearer " + D.supabaseAnonKey, "Content-Type": "application/json" };
    Object.keys(extra || {}).forEach(function (k) { h[k] = extra[k]; });
    return fetch(base + path, { method: "POST", headers: h, body: JSON.stringify(body), keepalive: true });
  }

  /* ---------- engagement tracking (first-party, anonymous session id) ---------- */
  function track(name) {
    if (name !== "page_view" && S.ev[name]) return;
    if (name !== "page_view") { S.ev[name] = 1; persist(); }
    if (!live) return;
    api("/rest/v1/t20_events", { session_id: S.sid, event: name, device: device(), referrer: referrer(), path: location.pathname.slice(0, 200) },
      { Prefer: "return=minimal" }).catch(function () {});
  }
  var draftTimer = null;
  function saveDraft(now) {
    if (!live || !S.ev.form_start) return;
    clearTimeout(draftTimer);
    draftTimer = setTimeout(function () {
      var step = S.done ? 4 : stepOf(S.screen);
      api("/rest/v1/rpc/t20_save_draft", { p_session: S.sid, p_token: S.tok, p_step: step, p_screen: S.done ? "done" : S.screen,
        p_data: S.data, p_ref: S.reg ? S.reg.ref : null, p_device: device(), p_referrer: referrer() }).catch(function () {});
    }, now ? 0 : 1500);
  }
  track("page_view");
  if ("IntersectionObserver" in window) {
    var seen = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { track("step_1"); seen.disconnect(); } }, { threshold: 0.5 });
    seen.observe($("#progress"));
  }

  /* ---------- payment link ---------- */
  var payUrl = (C.T20_PAYMENT_URL || "").trim();
  var payActive = /^https:\/\//i.test(payUrl);
  function payHref() {
    if (!C.PAYMENT_REF_PARAM || !S.reg) return payUrl;
    return payUrl + (payUrl.indexOf("?") < 0 ? "?" : "&") + encodeURIComponent(C.PAYMENT_REF_PARAM) + "=" + encodeURIComponent(S.reg.ref);
  }

  /* ---------- validation ---------- */
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var RULES = {
    "f-email": function (v) { return !v ? "Please enter the email address." : EMAIL.test(v) ? "" : "Please enter a valid email, e.g. name@school.in"; },
    "f-school": function (v) { return v ? "" : "Please enter the school name."; },
    "f-address": function (v) { return v ? "" : "Please enter the school address."; },
    "f-principal": function (v) { return v ? "" : "Please enter the principal's name."; },
    "f-coach": function (v) { return v ? "" : "Please enter the coach's name."; },
    "f-coach-wa": function (v) { return !v ? "Please enter the coach's WhatsApp number." : /^[6-9]\d{9}$/.test(cleanPhone(v)) ? "" : "Enter a valid 10-digit mobile number."; },
    "f-coach-email": function (v) { return !v ? "Please enter the coach's email." : EMAIL.test(v) ? "" : "Please enter a valid email, e.g. coach@school.in"; },
    "f-alt": function (v) { return !v || /^\+?[\d\s-]{7,16}$/.test(v) ? "" : "Enter a valid phone number, or leave it empty."; },
    "f-manager": function (v) { return v ? "" : "Please enter the team manager's name."; },
    "f-manager-phone": function (v) { return !v ? "Please enter the manager's contact number." : /^[6-9]\d{9}$/.test(cleanPhone(v)) ? "" : "Enter a valid 10-digit mobile number."; },
    "f-txn": function (v) { v = v.replace(/\s/g, ""); return !v ? "Please enter the transaction ID / UTR." : /^[A-Za-z0-9/_-]{6,40}$/.test(v) ? "" : "Use only letters and numbers (6 to 40 characters)."; },
    "f-paydate": function (v) { return !v ? "Please choose the payment date." : (v < "2026-11-01" || v > today()) ? "The date can't be in the future." : ""; },
    "f-proof": function (v) { return !v ? "Please paste the Google Drive link." : /^https:\/\/\S+$/i.test(v) ? "" : "Paste the full link starting with https://"; }
  };
  function errEl(field) {
    var e = field.querySelector(":scope > .err");
    if (!e) { e = document.createElement("div"); e.className = "err"; e.id = "err-" + Math.random().toString(36).slice(2, 8); field.appendChild(e); }
    return e;
  }
  function mark(input, msg) {
    var field = input.closest(".field");
    var e = errEl(field);
    e.textContent = msg || "";
    field.classList.toggle("invalid", !!msg);
    field.classList.toggle("valid", !msg && !!input.value.trim());
    input.setAttribute("aria-invalid", msg ? "true" : "false");
    var ids = (input.getAttribute("aria-describedby") || "").split(" ").filter(function (x) { return x && x !== e.id; });
    if (msg) ids.push(e.id);
    if (ids.length) input.setAttribute("aria-describedby", ids.join(" ")); else input.removeAttribute("aria-describedby");
  }
  function checkInput(input, show) {
    var rule = RULES[input.id]; if (!rule) return true;
    var msg = rule(input.value.trim());
    if (show || !msg) mark(input, msg);
    return !msg;
  }
  function markGroup(fs, msg) {
    fs.classList.toggle("invalid", !!msg);
    var e = errEl(fs); e.textContent = msg || ""; if (msg) e.setAttribute("role", "alert"); else e.removeAttribute("role");
  }
  function checked(name) { var c = $("input[name='" + name + "']:checked"); return c ? c.value : ""; }
  function validScreen(name, show) {
    var sec = $(".t20-screen[data-screen='" + name + "']"), ok = true, first = null;
    $$("input[id], textarea[id]", sec).forEach(function (i) {
      if (!RULES[i.id] || i.closest("[hidden]")) return;
      if (!checkInput(i, show)) { ok = false; first = first || i; }
    });
    if (name === "team") {
      var sq = checked("squad_size") === "15", age = !!checked("age_category");
      if (show) { markGroup($("#fs-squad"), sq ? "" : "Please confirm that your squad has exactly 15 players."); markGroup($("#fs-age"), age ? "" : "Please choose the age category."); }
      if (!sq || !age) { ok = false; first = first || $("input[name=squad_size]"); }
    }
    if (name === "declare") {
      var dep = $("#d-deposit").checked, all = $("#d-all").checked;
      if (show) { markGroup($("#f-deposit"), dep ? "" : "Please confirm the cash security deposit."); markGroup($("#f-declaration"), all ? "" : "Please agree to all 7 conditions to continue."); }
      if (!dep || !all) { ok = false; first = first || (!dep ? $("#d-deposit") : $("#d-all")); }
    }
    if (!ok && show && first) first.focus();
    return ok;
  }

  /* ---------- data <-> fields ---------- */
  function collectData() {
    var d = {};
    Object.keys(FIELDS).forEach(function (k) { var v = val(FIELDS[k]); if (v) d[k] = v; });
    var a = checked("age_category"), q = checked("squad_size");
    if (a) d.age_category = a; if (q) d.squad_size = q;
    if ($("#same-as-coach").checked) d.same_as_coach = "1";
    return d;
  }
  function fillData(d) {
    Object.keys(FIELDS).forEach(function (k) { if (d[k] !== undefined && $(FIELDS[k])) $(FIELDS[k]).value = d[k]; });
    var squad = $("input[name=squad_size][value='15']");
    if (squad) squad.checked = String(d.squad_size || "") === "15";
    if (d.same_as_coach) { $("#same-as-coach").checked = true; syncSame(); }
  }

  /* ---------- screens & progress ---------- */
  function stepOf(name) { var s = $(".t20-screen[data-screen='" + name + "']"); return s ? +s.getAttribute("data-step") : 1; }
  var current = "school";
  function setProgress(name) {
    var pct = PCT[name], step = name === "done" ? 3 : stepOf(name);
    $("#progress-label").textContent = name === "done" ? "Done · 100%" : "Step " + step + " of 3 · " + pct + "%";
    $("#progress-name").textContent = name === "done" ? "Registration complete" : STEP_NAME[step];
    $("#progress-fill").style.width = pct + "%";
    $("#progress-ball").style.left = pct + "%";
    $("#progress-bar").setAttribute("aria-valuenow", String(pct));
    if (!reduceMotion) { var b = $("#progress-ball"); b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); }
  }
  function show(name, focus) {
    current = name; S.screen = name; persist();
    $$(".t20-screen").forEach(function (s) { s.hidden = s.getAttribute("data-screen") !== name; });
    var i = SCREENS.indexOf(name), step = stepOf(name);
    var back = $("#back-btn"), next = $("#next-btn");
    back.hidden = i === 0 || name === "pay";
    next.hidden = false; next.disabled = false;
    next.textContent = name === "declare" ? "Save & go to payment" : name === "pay" ? "Submit payment details" : "Next";
    if (name === "pay") setupPay();
    setProgress(name);
    $("#form-error").hidden = true;
    $("#step-status").textContent = "Step " + step + " of 3: " + STEP_NAME[step] + ". " + $(".t20-screen[data-screen='" + name + "'] .t20-q").textContent;
    if (step >= 2) track("step_" + step);
    if (name === "declare") renderReview();
    if (focus) {
      $("#t20-card").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      var sec = $(".t20-screen[data-screen='" + name + "']");
      var empty = finePointer && $$("input:not([type=checkbox]):not([type=radio]):not([disabled]), textarea", sec).filter(function (x) { return !x.value; })[0];
      (empty || $(".t20-q", sec)).focus({ preventScroll: true });
    }
    saveDraft(true);
  }
  function renderReview() {
    var d = collectData(), box = $("#review-box"); box.textContent = "";
    var h = document.createElement("p"); h.className = "t20-review-title"; h.textContent = "Check your details";
    box.appendChild(h);
    [["School", d.school_name], ["Coach", (d.coach_name || "") + " · " + (d.coach_whatsapp || "")], ["Manager", (d.manager_name || "") + " · " + (d.manager_phone || "")],
     ["Squad", (d.age_category || "") + " · " + (d.squad_size || "") + " players"]].forEach(function (r) {
      var p = document.createElement("p"); var b = document.createElement("b"); b.textContent = r[0] + ": "; p.appendChild(b); p.appendChild(document.createTextNode(r[1])); box.appendChild(p);
    });
    var e = document.createElement("button"); e.type = "button"; e.className = "t20-linkbtn"; e.textContent = "Edit details";
    e.addEventListener("click", function () { show("school", true); }); box.appendChild(e);
  }

  /* ---------- pay step ---------- */
  function setupPay() {
    $("#pay-ref").textContent = S.reg ? S.reg.ref : "";
    var btn = $("#pay-btn"), note = $("#pay-note"), next = $("#next-btn");
    if (payActive) {
      btn.disabled = false; $("#payfields").hidden = false; next.hidden = false;
      note.textContent = "Opens the payment page in a new tab. Keep this page open.";
    } else {
      btn.disabled = true; $("#payfields").hidden = true; next.hidden = true;
      $("#pay-intro").textContent = "Your place is saved as Payment pending. Registration is complete only after you pay.";
      note.textContent = "Online payment opens soon. Come back to this page on this device once it opens, or we'll WhatsApp the payment link to the coach. Questions: 83170 79200.";
    }
    var pd = $("#f-paydate"); pd.max = today(); pd.min = "2026-11-01"; if (!pd.value) pd.value = today();
  }
  $("#pay-btn").addEventListener("click", function () {
    if (!payActive) return;
    track("pay_click");
    window.open(payHref(), "_blank", "noopener");
    $("#pay-note").textContent = "After paying, enter the transaction ID, date and screenshot link below.";
    $("#f-txn").focus();
  });
  $("#txn-letters").addEventListener("click", function () { var t = $("#f-txn"); t.setAttribute("inputmode", "text"); this.hidden = true; t.focus(); });

  /* ---------- save registration (end of step 2) ---------- */
  function newRef() { var a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", s = "", r = new Uint8Array(6); crypto.getRandomValues(r); for (var i = 0; i < 6; i++) s += a[r[i] % a.length]; return "T20-" + s; }
  function payload(ref, hash) {
    var d = collectData();
    return { ref: ref, email: d.email, school_name: d.school_name, school_address: d.school_address, principal_name: d.principal_name,
      coach_name: d.coach_name, coach_whatsapp: cleanPhone(d.coach_whatsapp), coach_email: d.coach_email, alternate_phone: d.alternate_phone || null,
      manager_name: d.manager_name, manager_phone: cleanPhone(d.manager_phone), age_category: d.age_category, squad_size: +d.squad_size,
      deposit_ack: $("#d-deposit").checked, declarations: $("#d-all").checked, client_token_hash: hash, session_id: S.sid };
  }
  function register() {
    var token = rnd(24);
    return sha256hex(token).then(function (hash) {
      function attempt(n) {
        var p = payload(newRef(), hash);
        if (!live) {
          var all = []; try { all = JSON.parse(localStorage.getItem(DEMO_KEY) || "[]"); } catch (e) {}
          var copy = Object.assign({}, p); delete copy.client_token_hash; delete copy.session_id;
          copy.payment_txn_id = null; copy.payment_date = null; copy.payment_screenshot_url = null;
          all.push({ saved_at: new Date().toISOString(), data: copy }); localStorage.setItem(DEMO_KEY, JSON.stringify(all));
          return Promise.resolve(p.ref);
        }
        return api("/rest/v1/t20_registrations", p, { Prefer: "return=minimal" }).then(function (r) {
          if (r.ok) return p.ref;
          if (r.status === 409 && n < 3) return attempt(n + 1);
          return r.text().then(function (t) { throw new Error(t || r.statusText); });
        });
      }
      return attempt(0);
    }).then(function (ref) { S.reg = { ref: ref, token: token }; persist(); return ref; });
  }

  /* ---------- submit payment details (end of step 3) ---------- */
  function submitPayment() {
    var txn = val("#f-txn").replace(/\s/g, ""), date = val("#f-paydate"), url = val("#f-proof");
    if (!live) {
      var all = []; try { all = JSON.parse(localStorage.getItem(DEMO_KEY) || "[]"); } catch (e) {}
      all.forEach(function (e) { if (e.data && e.data.ref === S.reg.ref) { e.data.payment_txn_id = txn; e.data.payment_date = date; e.data.payment_screenshot_url = url; } });
      localStorage.setItem(DEMO_KEY, JSON.stringify(all));
      return Promise.resolve();
    }
    return api("/rest/v1/rpc/t20_submit_payment", { p_ref: S.reg.ref, p_token: S.reg.token, p_txn: txn, p_date: date, p_url: url }).then(function (r) {
      if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { throw new Error(j.message || "save failed"); });
    });
  }

  function showDone() {
    form.hidden = true; $("#resume-box").hidden = true;
    setProgress("done");
    var d = S.data || {};
    $("#done-ref").textContent = S.reg ? S.reg.ref : "";
    $("#done-demo").hidden = live;
    $("#done-summary").textContent = (d.school_name || "") + " · " + (d.age_category || "Under 14") + " · Squad of " + (d.squad_size || "") + " players.";
    var done = $("#t20-done"); done.hidden = false;
    if (!reduceMotion) done.classList.add("animate");
    done.focus({ preventScroll: true });
    done.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  }

  function fail(msg) { var e = $("#form-error"); e.textContent = msg; e.hidden = false; e.focus && e.scrollIntoView({ block: "nearest" }); }

  /* ---------- navigation ---------- */
  var busy = false;
  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (busy) return;
    var name = current, i = SCREENS.indexOf(name);
    if (!validScreen(name, true)) { fail("Please fix the highlighted fields."); return; }
    S.data = collectData(); persist();
    if (name === "declare") {
      for (var k = 0; k < 3; k++) if (!validScreen(SCREENS[k], true)) { show(SCREENS[k], true); fail("Please fix the highlighted fields."); return; }
      if ($("#f-company").value) return; // honeypot
      busy = true; var btn = $("#next-btn"); btn.disabled = true; btn.textContent = "Saving…";
      (S.reg ? Promise.resolve(S.reg.ref) : register()).then(function () { busy = false; show("pay", true); saveDraft(true); }).catch(function () {
        busy = false; btn.disabled = false; btn.textContent = "Save & go to payment";
        fail("We could not save the registration just now. Please try again, or call 83170 79200 / 89480 88386.");
      });
      return;
    }
    if (name === "pay") {
      if (!payActive || !S.reg) return;
      busy = true; var b2 = $("#next-btn"); b2.disabled = true; b2.textContent = "Submitting…";
      submitPayment().then(function () {
        busy = false; S.done = true; persist(); track("payment_submitted"); track("completed"); saveDraft(true); showDone();
      }).catch(function (e) {
        busy = false; b2.disabled = false; b2.textContent = "Submit payment details";
        var m = String(e && e.message || "");
        fail(/transaction/.test(m) ? "Please check the transaction ID / UTR." : /date/.test(m) ? "Please check the payment date." : /link/.test(m) ? "Please check the screenshot link (it must start with https://)." :
          "We could not save the payment details just now. Please try again, or call 83170 79200 / 89480 88386.");
      });
      return;
    }
    show(SCREENS[i + 1], true);
  });
  $("#back-btn").addEventListener("click", function () { var i = SCREENS.indexOf(current); if (i > 0) show(SCREENS[i - 1], true); });

  // Enter moves to the next field (or the next screen); inline validation as people type.
  form.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" || e.target.tagName !== "INPUT" || /checkbox|radio/.test(e.target.type)) return;
    e.preventDefault();
    var sec = e.target.closest(".t20-screen");
    var inputs = $$("input:not([type=checkbox]):not([type=radio]):not([disabled]):not([readonly]), textarea", sec).filter(function (x) { return !x.closest("[hidden]") && !x.closest("[aria-hidden=true]"); });
    if (!checkInput(e.target, true)) return;
    var nxt = inputs[inputs.indexOf(e.target) + 1];
    if (nxt) nxt.focus(); else form.requestSubmit ? form.requestSubmit() : $("#next-btn").click();
  });
  form.addEventListener("input", function (e) {
    var t = e.target;
    if (!S.ev.form_start && t.id !== "f-company") { track("form_start"); }
    $("#form-error").hidden = true;
    if (RULES[t.id]) { var f = t.closest(".field"); checkInput(t, f.classList.contains("invalid") || f.classList.contains("touched")); }
    if (t.id === "f-coach-wa") syncSame();
    if (t.name === "squad_size" || t.name === "age_category") markGroup(t.closest("fieldset"), "");
    if (t.id === "d-deposit" || t.id === "d-all") markGroup(t.closest("fieldset"), "");
    S.data = collectData(); persist(); saveDraft(false);
  });
  form.addEventListener("focusout", function (e) { var t = e.target; if (RULES[t.id] && t.value.trim()) { t.closest(".field").classList.add("touched"); checkInput(t, true); } });
  // Auto-advance after tapping a squad size, when everything else on the screen is filled in.
  $$("input[name=squad_size]").forEach(function (r) {
    r.addEventListener("change", function () { if (validScreen("team", false)) setTimeout(function () { if (current === "team") form.requestSubmit ? form.requestSubmit() : $("#next-btn").click(); }, 350); });
  });
  // "Same as coach" for the manager's number.
  function syncSame() {
    var on = $("#same-as-coach").checked, m = $("#f-manager-phone");
    m.readOnly = on;
    if (on) { m.value = val("#f-coach-wa"); checkInput(m, !!m.value); }
  }
  $("#same-as-coach").addEventListener("change", function () { syncSame(); S.data = collectData(); persist(); });

  /* ---------- start / resume ---------- */
  function reset() { S = fresh(); persist(); form.reset(); $$(".field, fieldset").forEach(function (f) { f.classList.remove("invalid", "valid", "touched"); }); $$(".err").forEach(function (e) { e.textContent = ""; }); syncSame(); form.hidden = false; $("#t20-done").hidden = true; $("#resume-box").hidden = true; show("school", false); }
  if (!live) $("#t20-demo").hidden = false;
  var hasData = Object.keys(S.data).some(function (k) { return k !== "age_category"; });
  if (S.done && S.reg) {
    fillData(S.data); showDone();
    var rb = $("#resume-box"); rb.hidden = false; $("#resume-text").textContent = "This device has already registered " + (S.data.school_name || "a team") + " (" + S.reg.ref + ").";
    $("#resume-go").hidden = true; $("#resume-new").textContent = "Register another team";
  } else if (S.reg) {
    fillData(S.data); show("pay", false);
    $("#resume-box").hidden = false; $("#resume-go").hidden = true;
    $("#resume-text").textContent = "Your place is saved (" + S.reg.ref + "). Finish the payment step below.";
    $("#resume-new").textContent = "Start a new form";
  } else if (hasData) {
    $("#resume-box").hidden = false;
    $("#resume-text").textContent = "Continue where you left off" + (S.data.school_name ? " (" + S.data.school_name + ")" : "") + ".";
    fillData(S.data); show(SCREENS.indexOf(S.screen) >= 0 && S.screen !== "pay" ? S.screen : "school", false);
  } else {
    show("school", false);
  }
  $("#resume-go").addEventListener("click", function () { $("#resume-box").hidden = true; show(current, true); });
  $("#resume-new").addEventListener("click", function () { if (S.reg && !S.done && !confirm("Start a new form? The saved registration " + S.reg.ref + " stays with the school as Payment pending.")) return; reset(); $("#t20-card").scrollIntoView({ block: "start" }); });
  // Optional return from the payment page (if the provider supports a return URL with ?paid=1).
  if (new URLSearchParams(location.search).get(C.PAYMENT_RETURN_PARAM || "paid") && S.reg && !S.done) {
    show("pay", false); $("#pay-note").textContent = "Welcome back from the payment page. Enter the transaction details below to finish.";
  }

  /* ---------- slots full: close NEW registrations once all MAX_TEAMS are payment-verified ----------
     Teams that already registered on this device keep the payment step and the success screen. */
  function applySlots(sl) {
    if (!sl || sl.verified === null || sl.verified === undefined || C.CLOSE_WHEN_FULL === false) return;
    var full = sl.left <= 0 && sl.verified >= sl.max;
    if (!full || S.reg) return;
    $("#t20-full").hidden = false;
    form.hidden = true; $("#progress").hidden = true; $("#resume-box").hidden = true;
    // hero buttons say the slots are full instead of inviting registration
    Array.prototype.forEach.call(document.querySelectorAll('a[href="#register"].btn'), function (a) { a.textContent = "All " + sl.max + " slots are full"; });
  }
  document.addEventListener("t20:slots", function (e) { applySlots(e.detail); });
  applySlots(window.T20_SLOTS);
})();
