/* DPS Varanasi Annual Show 2027: ticket booking (pay-first, autosave, drop-off tracking, idempotent).
   No third-party scripts. Talks only to this site's Supabase project (see supabase/show_bookings.sql). */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var C = window.SHOW_CONFIG || {};
  var D = window.SHOW_BACKEND || {};
  var live = C.MODE === "live" && !!(D.supabaseUrl && D.supabaseAnonKey);
  var base = (D.supabaseUrl || "").replace(/\/$/, "");
  var assigned = D.seats === true;
  var STATE_KEY = "show_booking_jarvis_v1:" + base;
  var DEMO_KEY = "dpsv_show_demo_bookings";
  var TIERS = C.TIERS || { diamond: 999, gold: 599 };
  var TIER_NAME = { diamond: "Diamond", gold: "Gold" };
  var MAXQ = +C.MAX_QTY || 10;
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var SCREENS = ["tickets", "details", "pay"];
  var PCT = { tickets: 5, details: 40, pay: 75, done: 100 };
  var NAMES = { tickets: "Tickets", details: "Your details", pay: "Payment" };

  /* ---------- config-driven bits ---------- */
  $("#y").textContent = new Date().getFullYear();
  function setPoster(id, capId, src, isPh) {
    var im = $(id); if (src && im.getAttribute("src") !== src) im.setAttribute("src", src);
    if (!isPh) $(capId).hidden = true;
  }
  setPoster("#poster-river", "#cap-river", C.POSTER_RIVER_SRC, C.POSTER_RIVER_IS_PLACEHOLDER !== false);
  setPoster("#poster-macbeth", "#cap-macbeth", C.POSTER_MACBETH_SRC, C.POSTER_MACBETH_IS_PLACEHOLDER !== false);
  if (C.PAYMENT_QR_SRC && $("#qr-img").getAttribute("src") !== C.PAYMENT_QR_SRC) $("#qr-img").setAttribute("src", C.PAYMENT_QR_SRC);
  var phone = (C.HELP_PHONE || "").replace(/[^\d+]/g, "");
  if (phone) { $("#help-li").hidden = false; var ha = $("#help-a"); ha.href = "tel:" + phone; ha.textContent = C.HELP_PHONE; }
  var payUrl = /^https:\/\//i.test(C.PAYMENT_URL || "") ? C.PAYMENT_URL : "";
  ["#pay-btn", "#resume-pay"].forEach(function (s) { if (payUrl) $(s).href = payUrl; else $(s).setAttribute("aria-disabled", "true"); });

  /* ---------- helpers ---------- */
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); }
  function rnd(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); }
  function uuid() { var h = rnd(16).split(""); h[12] = "4"; h[16] = "89ab"[parseInt(h[16], 16) & 3]; h = h.join(""); return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20); }
  function sha256hex(s) { return crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)).then(hex); }
  function inr(n) { return "₹" + Number(n).toLocaleString("en-IN"); }
  function today() { return new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10); }
  function fmtDate(iso) { var p = String(iso || "").split("-"); return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : iso; }
  /* Indian mobile: accepts +91 / 91 / 0 prefixes, spaces, dashes, brackets; returns 10 digits or "" */
  function cleanPhone(v) {
    var d = String(v || "").replace(/[^\d]/g, "");
    if (d.length === 12 && d.indexOf("91") === 0) d = d.slice(2);
    else if (d.length === 11 && d[0] === "0") d = d.slice(1);
    else if (d.length === 13 && d.indexOf("091") === 0) d = d.slice(3);
    return d;
  }
  function prettyPhone(d) { return /^\d{10}$/.test(d) ? d.slice(0, 5) + " " + d.slice(5) : d; }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
  function device() {
    var ua = navigator.userAgent || "", w = Math.min(window.innerWidth || 9999, (screen && screen.width) || 9999);
    if (/Mobi|iPhone|Android.+Mobile/i.test(ua) || w < 600) return "mobile";
    if (/iPad|Tablet|Android/i.test(ua) || (w < 1100 && "ontouchstart" in window)) return "tablet";
    return "desktop";
  }
  /* Booking source: ?src= (e.g. meta, poster, whatsapp, rotary, school) or utm_source / utm_medium / utm_campaign.
     First tagged visit on this device is kept for 30 days, so a later untagged visit still carries the source.
     Stored in the existing referrer field of show_events and (with consent) show_drafts. Format:
     "src:<src>|utm:<source>|med:<medium>|cmp:<campaign>", or "utm:<source>" when only utm_source is present (as before). */
  var SRC_KEY = "show_source_v1";
  function cleanTag(v) { return String(v || "").toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 40); }
  function sourceTag() {
    var q = new URLSearchParams(location.search), parts = [];
    var src = cleanTag(q.get("src")), us = cleanTag(q.get("utm_source")), um = cleanTag(q.get("utm_medium")), uc = cleanTag(q.get("utm_campaign"));
    if (src) parts.push("src:" + src);
    if (us) parts.push("utm:" + us);
    if (um) parts.push("med:" + um);
    if (uc) parts.push("cmp:" + uc);
    var now = Date.now(), saved = null;
    try { saved = JSON.parse(localStorage.getItem(SRC_KEY) || "null"); } catch (e) {}
    if (saved && !(saved.t && now - saved.t < 30 * 86400000)) saved = null;
    if (parts.length) {
      var tag = parts.join("|");
      if (!saved || saved.v !== tag) { try { localStorage.setItem(SRC_KEY, JSON.stringify({ v: tag, t: now })); } catch (e) {} }
      return tag;
    }
    return saved ? String(saved.v).slice(0, 300) : null;
  }
  function referrer() {
    var t = sourceTag();
    if (t) return t;
    try { if (!document.referrer) return null; var r = new URL(document.referrer); return (r.origin + r.pathname).slice(0, 300); } catch (e) { return null; }
  }
  function api(path, body, extra) {
    var h = { apikey: D.supabaseAnonKey, Authorization: "Bearer " + D.supabaseAnonKey, "Content-Type": "application/json" };
    Object.keys(extra || {}).forEach(function (k) { h[k] = extra[k]; });
    // Keep only analytics alive on navigation; a save must return a result in this tab.
    var opts={method:"POST",headers:h,body:JSON.stringify(body)};
    if(path==="/rest/v1/show_events")opts.keepalive=true;
    var timer,controller=typeof AbortController==="function"?new AbortController():null;
    if(controller&&path!=="/rest/v1/show_events"){opts.signal=controller.signal;timer=setTimeout(function(){controller.abort();},18000);}
    return fetch(base+path,opts).finally(function(){if(timer)clearTimeout(timer);});
  }

  /* ---------- state (kept on this device so a refresh or a later visit resumes) ---------- */
  function fresh() { return { sid: uuid(), tok: rnd(24), data: {}, screen: "tickets", pending: null, reg: null, done: false, ev: {} }; }
  function load() { try { return JSON.parse(localStorage.getItem(STATE_KEY) || "null"); } catch (e) { return null; } }
  var S = load(); if (!S || !S.sid || !S.tok) S = fresh(); S.ev = S.ev || {}; S.data = S.data || {}; S.consent = S.consent || { save: false, follow: false };
  function persist() { try { localStorage.setItem(STATE_KEY, JSON.stringify(S)); } catch (e) {} }
  /* This device may remember a choice from when there were three ticket types. The row decides the type now (B to J Diamond, the rest Gold):
     a saved booking takes its new name and keeps its amount; an unfinished choice that no longer fits is cleared so the visitor picks again. */
  function tierOfSeat(code) { return /^[B-J]\d/.test(code) ? "diamond" : "gold"; }
  var tiersChanged = false;
  if (S.reg) { if ((S.reg.seat_codes || []).length) S.reg.tier = tierOfSeat(S.reg.seat_codes[0]); }
  else if (S.data.tier && (!TIERS[S.data.tier] || (S.data.seats || []).some(function (c) { return tierOfSeat(c) !== S.data.tier; }))) {
    delete S.data.tier; delete S.data.seats; S.pending = null; S.screen = "tickets"; tiersChanged = true; persist();
  }

  var form = $("#form");
  var current = "tickets", picker=null;

  /* ---------- tracking + draft autosave ---------- */
  function track(name) {
    if (name !== "page_view" && S.ev[name]) return;
    if (name !== "page_view") { S.ev[name] = 1; persist(); }
    if (!live) return;
    api("/rest/v1/show_events", { session_id: S.sid, event: name, device: device(), referrer: referrer(), path: location.pathname.slice(0, 200) }, { Prefer: "return=minimal" }).catch(function () {});
  }
  function draftData() {
    var d = S.data || {}, o = {};
    if (d.tier) o.tier = d.tier; if (d.quantity) o.quantity = d.quantity;
    if (d.name) o.buyer_name = d.name; if (d.phone) o.buyer_phone = d.phone; if (d.email) o.buyer_email = d.email;
    if (d.parent) o.is_dps_parent = d.parent === "yes" ? "true" : "false"; if (d.cls) o.student_class = d.cls;
    if (d.utr) o.payment_utr = d.utr; if (d.date) o.payment_date = d.date; if (d.url) o.payment_screenshot_url = d.url;
    return o;
  }
  var draftTimer = null;
  function saveDraft(now) {
    if (!live || !S.ev.form_start || !S.consent.save) return;   // nothing is stored on the server until the visitor agrees
    clearTimeout(draftTimer);
    draftTimer = setTimeout(function () {
      api("/rest/v1/rpc/show_save_draft", { p_session: S.sid, p_token: S.tok, p_step: S.done ? 4 : SCREENS.indexOf(S.screen) + 1,
        p_screen: S.done ? "done" : S.screen, p_data: draftData(), p_ref: S.reg ? S.reg.ref : null, p_device: device(), p_referrer: referrer(),
        p_consent: true, p_followup: !!S.consent.follow }).catch(function () {});
    }, now ? 0 : 1500);
  }
  track("page_view");
  if ("IntersectionObserver" in window) {
    var seen = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { track("step_1"); seen.disconnect(); } }, { threshold: 0.4 });
    seen.observe($("#card"));
  } else track("step_1");

  /* ---------- fields <-> data ---------- */
  function checked(name) { var c = $("input[name='" + name + "']:checked"); return c ? c.value : ""; }
  function val(sel) { return $(sel).value.trim(); }
  var qty = 1;
  function collect() {
    var d = S.data || {};
    var t = checked("tier"); if (t) d.tier = t; else delete d.tier;
    d.quantity = String(qty);
    ["name", "phone", "email", "cls", "utr", "date", "url"].forEach(function (k) {
      var map = { name: "#f-name", phone: "#f-phone", email: "#f-email", cls: "#f-class", utr: "#f-utr", date: "#f-date", url: "#f-url" };
      var v = val(map[k]); if (v) d[k] = v; else delete d[k];
    });
    var p = checked("parent"); if (p) d.parent = p; else delete d.parent;
    if ($("#c-book").checked) d.cbook = "1"; else delete d.cbook;
    return d;
  }
  function fill(d) {
    if (d.tier) { var r = $("input[name=tier][value='" + d.tier + "']"); if (r) r.checked = true; }
    qty = Math.max(1, Math.min(MAXQ, +d.quantity || 1));
    var map = { name: "#f-name", phone: "#f-phone", email: "#f-email", cls: "#f-class", utr: "#f-utr", date: "#f-date", url: "#f-url" };
    Object.keys(map).forEach(function (k) { if (d[k] !== undefined) $(map[k]).value = d[k]; });
    if (d.parent) { var p = $("input[name=parent][value='" + d.parent + "']"); if (p) p.checked = true; }
    $("#c-book").checked = d.cbook === "1";
    $("#c-save").checked = !!S.consent.save; $("#c-follow").checked = !!(S.consent.save && S.consent.follow); $("#c-follow").disabled = !S.consent.save;
    syncClass(); renderTotal(); if(picker)picker.sync();
  }
  function onChange() { $("#form-error").hidden = true; S.data = collect(); persist(); if (!S.ev.form_start) track("form_start"); saveDraft(false); }

  /* ---------- consent (optional "save my progress" + separate optional follow-up) ---------- */
  $("#c-save").addEventListener("change", function () {
    S.consent.save = this.checked;
    $("#c-follow").disabled = !this.checked;
    if (!this.checked) {
      S.consent.follow = false; $("#c-follow").checked = false; clearTimeout(draftTimer);
      if (live) api("/rest/v1/rpc/show_forget_draft", { p_session: S.sid, p_token: S.tok }).catch(function () {});   // withdrawing consent deletes the saved draft
    }
    persist();
    if (this.checked) { if (!S.ev.form_start) track("form_start"); saveDraft(true); }
  });
  $("#c-follow").addEventListener("change", function () { S.consent.follow = this.checked && S.consent.save; persist(); saveDraft(true); });
  $("#c-book").addEventListener("change", function () { $("#err-c-book").textContent = ""; $("#fs-book").classList.remove("invalid"); onChange(); });

  /* ---------- tickets ---------- */
  function amount() { var t = checked("tier"); return t ? TIERS[t] * qty : 0; }
  function seatNav(){
    if(!assigned||!picker)return;
    var c=S.data.seats||[],t=checked("tier"), n=c.length;
    $("#seat-nav-summary").hidden=current!=="tickets";
    $("#booking-nav").classList.toggle("seat-nav",current==="tickets");
    $("#seat-nav-total").textContent=n?(n+" of "+qty+" seats · "+inr(n*(TIERS[t]||0))):"Select seats to continue";
    $("#seat-nav-codes").textContent=n?c.join(", "):"Choose a section";
    if(current==="tickets")$("#next-btn").disabled=busy||!picker.valid();
  }
  function showZoneCounts(inv){
    Object.keys(TIERS).forEach(function(t){
      var el=$("#avail-"+t), n=Array.isArray(inv)?inv.filter(function(s){return s.tier===t&&s.state==="available";}).length:null;
      el.textContent=n===null?"":n===0?"Sold out":n+" available";
    });
  }
  function renderTotal() {
    var t = checked("tier");
    $("#qty-out").textContent = qty;
    $("#qty-minus").disabled = qty <= 1; $("#qty-plus").disabled = qty >= MAXQ;
    $("#total-line").textContent = t ? qty + " × " + TIER_NAME[t] + " (" + inr(TIERS[t]) + " each)" : "Choose a ticket type";
    $("#total-amt").textContent = inr(amount());
    if(assigned){$("#total").hidden=true;seatNav();}
  }
  $("#qty-minus").addEventListener("click", function () { if (qty > 1) { qty--; renderTotal(); if(picker)picker.sync(); onChange(); } });
  $("#qty-plus").addEventListener("click", function () { if (qty < MAXQ) { qty++; renderTotal(); onChange(); } });
  $$("input[name=tier]").forEach(function (i) { i.addEventListener("change", function () { $("#err-tier").textContent = ""; $("#seat-form-error").textContent=""; renderTotal(); if(picker){picker.sync();$("#numbered-seats").scrollIntoView({block:"nearest",behavior:reduceMotion?"auto":"smooth"});} onChange(); }); });
  function syncClass() { var y = checked("parent") === "yes"; $("#class-field").hidden = !y; }
  $$("input[name=parent]").forEach(function (i) { i.addEventListener("change", function () { syncClass(); $("#err-parent").textContent = ""; $("#fs-parent").classList.remove("invalid"); onChange(); }); });

  /* ---------- validation ---------- */
  var HOST_OK = /^https:\/\/([a-z0-9-]+\.)?(drive\.google\.com|docs\.google\.com|photos\.google\.com|photos\.app\.goo\.gl|dropbox\.com|imgur\.com)\/[^\s\\@]*$/i;   // same list as the database
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var RULES = {
    "f-name": function (v) { return v.length >= 2 ? "" : "Please enter your full name."; },
    "f-phone": function (v) {
      if (!v) return "Please enter your mobile number.";
      var d = cleanPhone(v);
      if (/^[6-9]\d{9}$/.test(d)) return "";
      if (d.length !== 10) return "Please enter a 10-digit mobile number. You can start with +91 or 0.";
      return "Indian mobile numbers start with 6, 7, 8 or 9. Please check the number.";
    },
    "f-email": function (v) { return !v || EMAIL.test(v) ? "" : "That email doesn't look right. Check it, or leave it empty."; },
    "f-class": function (v) { return checked("parent") !== "yes" || v ? "" : "Please enter your child's class, e.g. VII-B."; },
    "f-utr": function (v) { v = v.replace(/\s/g, ""); return !v ? "Please enter the transaction ID / UTR from your receipt." : /^[A-Za-z0-9/_-]{6,40}$/.test(v) ? "" : "Use only letters and numbers (6 to 40 characters)."; },
    "f-date": function (v) { return !v ? "Please choose the date you paid." : (v < "2026-11-01" || v > today()) ? "The payment date can't be in the future." : ""; },
    "f-url": function (v) {
      if (!v) return "Please paste the link to your payment screenshot.";
      if (!/^https:\/\/\S+$/i.test(v)) return "Paste the full link, starting with https://";
      return HOST_OK.test(v) ? "" : "Please use a link from Google Drive, Google Photos, Dropbox or Imgur.";
    }
  };
  function mark(id, msg) {
    var inp = $("#" + id), f = inp.closest(".field"), e = $("#err-" + id);
    e.textContent = msg || ""; f.classList.toggle("invalid", !!msg); f.classList.toggle("valid", !msg && !!inp.value.trim());
    inp.setAttribute("aria-invalid", msg ? "true" : "false");
    var ids = (inp.getAttribute("aria-describedby") || "").split(" ").filter(function (x) { return x && x !== e.id; });
    if (msg) ids.push(e.id); if (ids.length) inp.setAttribute("aria-describedby", ids.join(" ")); else inp.removeAttribute("aria-describedby");
  }
  function check(id, show) { var m = RULES[id]($("#" + id).value.trim()); if (show || !m) mark(id, m); return !m; }
  Object.keys(RULES).forEach(function (id) {
    var i = $("#" + id);
    i.addEventListener("blur", function () {
      if (id === "f-phone") { var d = cleanPhone(i.value); if (/^[6-9]\d{9}$/.test(d)) i.value = prettyPhone(d); }
      if (id === "f-utr") i.value = i.value.replace(/\s/g, "");
      if (i.value.trim()) check(id, true);
    });
    i.addEventListener("input", function () { var f = i.closest(".field"); if (f.classList.contains("invalid")) check(id, false); onChange(); });
  });
  function validScreen(name, show) {
    var ok = true, first = null;
    if (name === "tickets") {
      if (!checked("tier")) { ok = false; first = $("input[name=tier]"); if (show) $("#err-tier").textContent = "Please choose Diamond or Gold."; }
    }
    if ((name === "tickets" || name === "details") && assigned && (!picker || !picker.valid())) {
      ok=false; first=first||$("#numbered-seats select");
      if(show)$("#seat-form-error").textContent="Select exactly "+qty+" available seat"+(qty===1?"":"s")+" before continuing.";
    }
    if (name === "details") {
      ["f-name", "f-phone", "f-email", "f-class"].forEach(function (id) { if (!$("#" + id).closest("[hidden]") && !check(id, show)) { ok = false; first = first || $("#" + id); } });
      if (!checked("parent")) { ok = false; first = first || $("input[name=parent]"); if (show) { $("#err-parent").textContent = "Please choose Yes or No."; $("#fs-parent").classList.add("invalid"); } }
      if (!$("#c-book").checked) { ok = false; first = first || $("#c-book"); if (show) { $("#err-c-book").textContent = "Please tick the box to agree, so we can keep your details for the tickets."; $("#fs-book").classList.add("invalid"); } }
    }
    if (name === "pay") {
      ["f-utr", "f-date", "f-url"].forEach(function (id) { if (!check(id, show)) { ok = false; first = first || $("#" + id); } });
    }
    if (!ok && show && first) first.focus();
    return ok;
  }

  /* ---------- screens ---------- */
  function sumRows(container, rows, total) {
    container.textContent = "";
    rows.forEach(function (r) { var d = el("div", "sum-row"); d.appendChild(el("span", "", r[0])); d.appendChild(el("b", "", r[1])); container.appendChild(d); });
    if (total) { var t = el("div", "sum-row sum-total"); t.appendChild(el("span", "", "Total")); t.appendChild(el("b", "", total)); container.appendChild(t); }
  }
  function summaryRows() {
    var b = S.reg || { tier: checked("tier"), quantity: qty, amount: amount() };
    return [["Tickets", b.quantity + " × " + TIER_NAME[b.tier]]].concat(assigned && (b.seat_codes||S.data.seats)?.length ? [["Seats",(b.seat_codes||S.data.seats).join(", ")]] : []).concat(S.reg ? [["Reference", S.reg.ref], ["Status", "Payment pending"]] : []);
  }
  function setProgress(name) {
    var i = SCREENS.indexOf(name);
    $("#progress-label").textContent = name === "done" ? "Done" : "Step " + (i + 1) + " of 3";
    $("#progress-name").textContent = name === "done" ? "Booking complete" : NAMES[name];
    $("#bar-fill").style.width = PCT[name] + "%"; $("#bar").setAttribute("aria-valuenow", String(PCT[name]));
  }
  var busy = false;
  function setBusy(b, label) {
    busy = b; var n = $("#next-btn"), bk = $("#back-btn");
    n.disabled = b; bk.disabled = b; if (label) n.textContent = label;
    form.setAttribute("aria-busy", b ? "true" : "false");
  }
  function nextLabel(name) { return name === "tickets" ? (assigned?"Continue":"Next: your details") : name === "details" ? "Save booking & go to payment" : "Submit payment details"; }
  function show(name, focus) {
    current = name; S.screen = name; persist();
    $$(".screen").forEach(function (s) { s.hidden = s.getAttribute("data-screen") !== name; });
    $("#back-btn").hidden = name === "tickets" || name === "pay";
    setBusy(false, nextLabel(name));
    setProgress(name);seatNav();
    $("#form-error").hidden = true;
    var h = $(".screen[data-screen='" + name + "'] h3");
    $("#step-status").textContent = "Step " + (SCREENS.indexOf(name) + 1) + " of 3: " + NAMES[name];
    if (name === "details") { track("step_2"); var d = collect(); sumRows($("#mini-sum"), summaryRows().concat([["Total", inr(amount())]])); }
    if (name === "pay") { track("step_3"); renderPay(); var dt = $("#f-date"); dt.max = today(); dt.min = "2026-11-01"; if (!dt.value) dt.value = today(); }
    if (focus) {
      $("#card").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      h.focus({ preventScroll: true });
    }
    saveDraft(true);
  }
  function renderPay() {
    var b = S.reg; if (!b) return;
    sumRows($("#pay-sum"), [["Reference", b.ref], ["Tickets", b.quantity + " × " + TIER_NAME[b.tier]], ["Booked by", b.name || ""], ["Status", "Payment pending"]], inr(b.amount));
    $("#pay-amt").textContent = inr(b.amount);
  }

  /* ---------- save the booking (idempotent: ref + token are made once and kept until the insert succeeds) ---------- */
  var REFCH = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  function newRef() { var r = new Uint8Array(6), s = ""; crypto.getRandomValues(r); for (var i = 0; i < 6; i++) s += REFCH[r[i] % REFCH.length]; return "SHW-" + s; }
  function bookingPayload(p, hash, d) {
    var body = { ref: p.ref, tier: d.tier, quantity: +d.quantity, amount: TIERS[d.tier] * +d.quantity, buyer_name: d.name, buyer_phone: cleanPhone(d.phone),
      buyer_email: d.email || null, is_dps_parent: d.parent === "yes", student_class: d.parent === "yes" ? d.cls : null, client_token_hash: hash, session_id: S.sid, consent_at: new Date().toISOString() };
    if(assigned)body.seat_codes=(d.seats||[]).slice();return body;
  }
  /* resolves {ok:false} when we could not ask (offline), {ok:true, j:null} when the booking no longer exists, {ok:true, j:{...}} otherwise */
  function bookingState(ref, token) {
    return api("/rest/v1/rpc/show_booking_state", { p_ref: ref, p_token: token })
      .then(function (r) { return r.ok ? r.json().then(function (j) { return { ok: true, j: j }; }) : { ok: false }; })
      .catch(function () { return { ok: false }; });
  }
  function errCode(t) { try { var j = JSON.parse(t); return String(j.message || ""); } catch (e) { return String(t || ""); } }
  /* an unpaid booking is released by the school after 72 hours: start again with the details still filled in */
  function expireBooking() {
    if(assigned){S.reg=null;S.pending=null;S.done=false;S.screen="tickets";picker.clear();picker.reload();persist();show("tickets",true);fail("That seat hold is no longer active. Choose seats again, or contact the school if you already paid.");return;}
    var old = S.reg; S.reg = null; S.pending = null; S.done = false; S.screen = "details"; persist();
    show("details", false);
    var rb = $("#resume-box"); rb.hidden = false; $("#resume-pay").hidden = true; $("#resume-go").hidden = true;
    $("#resume-text").textContent = "Your earlier booking " + (old ? old.ref : "") + " was not paid within 72 hours, so the school released it. Your details are still here: check them and press \"Save booking\" to book again.";
    $("#resume-new").textContent = "Start over";
  }
  function saveBooking() {
    var d = collect(); S.data = d;
    if (!S.pending) { S.pending = { ref: newRef(), token: rnd(24) }; persist(); }   // same key across double taps / refreshes
    var P = S.pending;
    return sha256hex(P.token).then(function (hash) {
      var body = bookingPayload(P, hash, d);
      function done() { S.reg = { ref: P.ref, token: P.token, tier: body.tier, quantity: body.quantity, amount: body.amount, name: body.buyer_name, seat_codes: body.seat_codes }; S.pending = null; persist(); return S.reg; }
      if (!live && C.MODE==="live")throw Error("booking_offline");
      if (!live) {
        var all = []; try { all = JSON.parse(localStorage.getItem(DEMO_KEY) || "[]"); } catch (e) {}
        if (!all.some(function (x) { return x.ref === body.ref; })) { var c = Object.assign({}, body); delete c.client_token_hash; delete c.session_id; c.payment_status = "pending"; c.created_at = new Date().toISOString(); all.push(c); localStorage.setItem(DEMO_KEY, JSON.stringify(all)); }
        return done();
      }
      function attempt(n) {
        return api("/rest/v1/show_bookings", body, { Prefer: "return=minimal" }).then(function (r) {
          if (r.ok) return done();
          if (r.status === 409) {   // duplicate ref: ours (retry after a lost response) or a stranger's (extremely rare)
            return bookingState(P.ref, P.token).then(function (s) {
              if (s.ok && s.j) return done();
              if (n < 3) { S.pending = { ref: newRef(), token: P.token }; P = S.pending; body.ref = P.ref; persist(); return attempt(n + 1); }
              throw new Error("conflict");
            });
          }
          return r.text().then(function (t) { throw new Error(errCode(t) || r.statusText); });
        });
      }
      return attempt(0);
    });
  }

  /* ---------- submit payment details ---------- */
  function openCheckout() {
    if(!assigned)return Promise.resolve();
    return api("/rest/v1/rpc/show_open_checkout",{p_ref:S.reg.ref,p_token:S.reg.token}).then(function(r){if(r.ok)return;return r.text().then(function(t){throw Error(errCode(t)||"checkout_unavailable");});});
  }
  function submitPayment() {
    var utr = val("#f-utr").replace(/\s/g, ""), date = val("#f-date"), url = val("#f-url");
    if (!live) {
      var all = []; try { all = JSON.parse(localStorage.getItem(DEMO_KEY) || "[]"); } catch (e) {}
      all.forEach(function (x) { if (x.ref === S.reg.ref) { x.payment_utr = utr; x.payment_date = date; x.payment_screenshot_url = url; } });
      localStorage.setItem(DEMO_KEY, JSON.stringify(all)); return Promise.resolve();
    }
    return api("/rest/v1/rpc/show_submit_payment", { p_ref: S.reg.ref, p_token: S.reg.token, p_utr: utr, p_date: date, p_url: url }).then(function (r) {
      if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { throw new Error(j.message || "save failed"); });
    });
  }

  /* ---------- confirmation card (only after payment details are in) ---------- */
  function showDone(status) {
    form.hidden = true; $("#resume-box").hidden = true; setProgress("done");
    var b = S.reg || {}, d = S.data || {};
    $("#done-ref").textContent = b.ref || "";
    var head = $("#done-status"), h = $("#done-h"), note = $("#done-note");
    head.className = "ticket-status";
    if (status === "verified") { head.classList.add("verified"); h.textContent = "Payment verified: your tickets are confirmed"; note.textContent = "Please keep this card. If you booked online, go to the registration desk, where our team will verify your details against its list of online bookings. Please keep your booking ID and the name and mobile number used for booking handy. See you on 31 January!"; }
    else if (status === "rejected") { head.classList.add("rejected"); h.textContent = "We could not verify your payment"; note.textContent = "The show desk could not match your payment. Please contact the school with your reference."; $(".tick", head).textContent = "!"; }
    else { h.textContent = "Payment details submitted, under verification"; note.textContent = "We will check your payment and confirm on WhatsApp. Please keep this card: take a screenshot and keep it with you. If you booked online, go to the registration desk, where our team will verify your details against its list of online bookings. Please keep your booking ID and the name and mobile number used for booking handy."; }
    var dl = $("#done-dl"); dl.textContent = "";
    var rows = [["Ticket type", TIER_NAME[b.tier] || ""], ["Quantity", String(b.quantity || "")], ["Amount paid", inr(b.amount || 0)],
      ["Booked by", b.name || ""], ["Date", C.SHOW_DATE_LABEL || "31 January 2027"], ["Time", C.SHOW_TIME_LABEL || "4:00 PM to 8:00 PM"], ["Venue", C.VENUE || ""]];
    if(assigned && b.seat_codes?.length)rows.splice(2,0,["Seats",b.seat_codes.join(", ")]);
    (C.SHOWS || []).forEach(function (s) { rows.push([s.time, s.title]); });
    if (d.utr) rows.push(["UTR", d.utr]);
    rows.forEach(function (r) { var x = el("div"); x.appendChild(el("dt", "", r[0])); x.appendChild(el("dd", "", r[1])); dl.appendChild(x); });
    var dn = $("#done"); dn.hidden = false; dn.focus({ preventScroll: true });
    dn.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  }

  /* ---------- navigation ---------- */
  function fail(msg, keepFieldVisible) { var e = $("#form-error"); e.textContent = msg; e.hidden = false; if(!keepFieldVisible)e.scrollIntoView({ block: "nearest" }); }
  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (busy) return;
    var name = current;
    if (!validScreen(name, true)) {
      if(name==="details"&&assigned&&picker&&!picker.valid()){
        show("tickets",true);$("#seat-form-error").textContent="Check the available seats and pick "+qty+" before continuing.";
        fail("Please check your seat selection.",true);return;
      }
      var screen=$(".screen[data-screen='"+name+"']");
      var errors=$(".err",screen).map(function(n){return n.textContent.trim();}).filter(Boolean);
      fail(errors[0]||"Please check the highlighted details.",true);return;
    }
    $("#form-error").hidden = true; S.data = collect(); persist();
    if (name === "tickets") { show("details", true); return; }
    if (name === "details") {
      setBusy(true, "Saving…");
      Promise.resolve().then(function(){ return S.reg||saveBooking(); }).then(openCheckout).then(function () { setBusy(false); show("pay", true); }).catch(function (e) {
        setBusy(false, nextLabel("details"));
        var m = (e && e.message) || "";
        if(assigned&&/seats_unavailable|seat_hold_expired|select_the_number_of_seats/i.test(m)){S.reg=null;S.pending=null;picker.clear();picker.reload();show("tickets",true);fail("Some seats are no longer available. Nothing was charged. Please pick new seats.");}
        else if (m === "too_many_bookings_for_phone") fail("There have already been several bookings with this mobile number in the last hour. Please finish the payment for your earlier booking, or try again after an hour. Need more tickets? One booking can have up to 10.");
        else if (m === "busy_try_later") fail("The booking page is very busy right now. Nothing was charged. Please wait a minute and try again.");
        else if (e && e.name==="AbortError") fail("The connection is taking too long. No payment was taken. Tap Save again to resume the same booking.");
        else if (S.reg) fail("Your booking is saved. Payment hasn’t started. Tap Save again to open Jodo payment instructions.");
        else fail("We couldn’t confirm the booking yet. No payment was taken. Check your connection and tap Save again.");
      });
      return;
    }
    if (name === "pay") {
      if (!S.reg) return;
      setBusy(true, "Submitting…");
      submitPayment().then(function () {
        S.done = true; persist(); track("payment_submitted"); track("completed"); saveDraft(true); showDone();
      }).catch(function (e) {
        setBusy(false, nextLabel("pay"));
        var m = (e && e.message) || "";
        if (m === "duplicate_utr") { mark("f-utr", "This transaction ID is already used for another booking. Please check the UTR on your receipt."); $("#f-utr").focus(); fail("That transaction ID (UTR) is already used for another booking. Check it against your payment receipt. If it is correct, please contact the school with your reference " + S.reg.ref + "."); }
        else if (m === "invalid_screenshot_host") { mark("f-url", "Please use a link from Google Drive, Google Photos, Dropbox or Imgur."); $("#f-url").focus(); fail("The screenshot link must be from Google Drive, Google Photos, Dropbox or Imgur."); }
        else if (/token|not found/i.test(m)) {
          bookingState(S.reg.ref, S.reg.token).then(function (s) {
            if (s.ok && s.j === null) expireBooking();
            else fail("We could not match this booking on this device. Please call the school with your reference " + S.reg.ref + ".");
          });
        } else fail("We could not save the payment details. Please check your connection and try again.");
      });
    }
  });
  $("#back-btn").addEventListener("click", function () { if (busy) return; var i = SCREENS.indexOf(current); if (i > 0) show(SCREENS[i - 1], true); });
  $("#pay-btn").addEventListener("click", function (e) { if (!payUrl) { e.preventDefault(); return; } track("pay_click"); setTimeout(function () { $("#f-utr").focus({ preventScroll: true }); }, 400); });
  $("#resume-pay").addEventListener("click", function () { track("pay_click"); });

  function reset() {
    try { localStorage.removeItem(STATE_KEY); } catch (e) {}
    location.reload();
  }
  $("#resume-new").addEventListener("click", function () {
    if (S.reg && !S.done && !confirm("Start a new booking? Your saved booking " + S.reg.ref + " stays with the school as Payment pending.")) return;
    reset();
  });
  $("#done-new").addEventListener("click", reset);
  $("#resume-go").addEventListener("click", function () { $("#resume-box").hidden = true; show("pay", true); });

  function loadSeatInventory(){
    // The default API response stops at 1,000 rows. Read this hall's full layout.
    return Promise.all([0,500,1000].map(function(offset){
      return api("/rest/v1/rpc/show_availability?order=row_order.asc,seat_number.desc&limit=500&offset="+offset,{}).then(function(r){
        if(!r.ok)throw Error("unavailable");return r.json();
      }).then(function(rows){if(!Array.isArray(rows))throw Error("unavailable");return rows;});
    })).then(function(parts){
      var seats=parts.flat();
      if(seats.length!==1188||new Set(seats.map(function(s){return s.code;})).size!==1188)throw Error("incomplete_inventory");
      return seats;
    });
  }

  /* ---------- start: restore ---------- */
  var d0 = S.data;
  if(assigned && live){$("#numbered-seats").hidden=false;picker=window.mountShowSeatPicker($("#numbered-seats"),loadSeatInventory,function(){return checked("tier");},function(){return qty;},S.data.seats||[],function(seats){S.data.seats=seats;persist();seatNav();},showZoneCounts);picker.reload();}
  if (S.done && S.reg) {
    fill(d0); showDone();
    if (live) bookingState(S.reg.ref, S.reg.token).then(function (s) { var j = s.j; if (s.ok && j && (j.payment_status === "verified" || j.payment_status === "rejected")) showDone(j.payment_status); });
  } else if (S.reg) {
    fill(d0); if(!assigned)show("pay",false);else {show("details",false);setBusy(true,"Checking seats…");openCheckout().then(function(){show("pay",false);}).catch(function(e){setBusy(false,nextLabel("details"));if(/seats_unavailable|seat_hold_expired/.test(e.message))expireBooking();else fail("Couldn’t confirm your seats. Please retry before paying.");});}
    var rb = $("#resume-box"); rb.hidden = false;
    $("#resume-text").textContent = "Welcome back. Your booking " + S.reg.ref + " (" + S.reg.quantity + " × " + TIER_NAME[S.reg.tier] + ", " + inr(S.reg.amount) + ") is saved, but payment is not done yet. Your seats are confirmed only after you pay and submit the details.";
    if(assigned){$("#resume-box").hidden=true;$("#resume-pay").hidden=true;$("#resume-go").hidden=true;}
    $("#resume-pay").textContent = "Pay " + inr(S.reg.amount) + " now"; $("#resume-pay").hidden = assigned;
    $("#resume-go").hidden = assigned;
    if (live) bookingState(S.reg.ref, S.reg.token).then(function (s) {
      if (!s.ok) return;
      if (s.j === null) expireBooking();
      else if (s.j.payment_submitted) { S.done = true; persist(); showDone(s.j.payment_status); }
    });
  } else {
    var has = Object.keys(d0).some(function (k) { return k !== "quantity"; });
    fill(d0);
    if (has || tiersChanged) {
      var sc = SCREENS.indexOf(S.screen) >= 0 && S.screen !== "pay" ? S.screen : "tickets";
      if (sc === "details" && !d0.tier) sc = "tickets";
      show(sc, false);
      $("#resume-box").hidden = false; $("#resume-text").textContent = "Welcome back. We kept what you had typed so far." + (tiersChanged ? " The ticket types have changed, so please choose your section and seats again." : "");
      $("#resume-new").textContent = "Start over";
    } else show("tickets", false);
  }
  setProgress(S.done ? "done" : current);seatNav();
  if(assigned&&!S.done&&current==="tickets")$("#next-btn").textContent="Continue";
})();
