(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var AC = window.SHOW_ADMIN_CONFIG || {};
  var SC = window.SHOW_CONFIG || {};
  var DC = window.SHOW_BACKEND || {};
  var TIERS = SC.TIERS || { diamond: 999, gold: 599 };
  var TIER_NAME = { diamond: "Diamond", gold: "Gold" };
  var OLD_NAME = { diamond: "Diamond", gold: "Gold", silver: "Silver" };   // names a booking may have been priced under before Dec 2026
  var SESSION_KEY = "show_admin_session";
  var base = (DC.supabaseUrl || "").replace(/\/$/, "");
  var anon = DC.supabaseAnonKey || "";

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { if (k === "text") n.textContent = attrs[k]; else if (attrs[k] !== null && attrs[k] !== undefined) n.setAttribute(k, attrs[k]); });
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }
  var STATUS_LABEL = { notpaid: "Payment pending", submitted: "Under verification", verified: "Verified", rejected: "Rejected" };
  function derived(r) { return r.payment_status === "verified" ? "verified" : r.payment_status === "rejected" ? "rejected" : r.payment_utr ? "submitted" : "notpaid"; }
  function inr(n) { return "₹" + Number(n).toLocaleString("en-IN"); }
  function fmtTime(iso) {
    if (!iso) return ""; var d = new Date(iso); if (isNaN(d)) return String(iso);
    return d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true }) + " IST";
  }
  function fmtDate(iso) { var p = String(iso || "").split("-"); return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : (iso || ""); }
  function fmtPhone(v) { var s = String(v || ""); return /^\d{10}$/.test(s) ? s.slice(0, 5) + " " + s.slice(5) : s; }
  function safeUrl(u) { try { var x = new URL(String(u)); return (x.protocol === "https:" || x.protocol === "http:") ? x.href : ""; } catch (e) { return ""; } }
  function linkEl(url, label) { var h = safeUrl(url); return h ? el("a", { href: h, target: "_blank", rel: "noopener noreferrer", text: label || "Open" }) : document.createTextNode(url ? String(url) : ""); }
  function waLink(p, text) {
    var d = String(p || "").replace(/\D/g, ""); if (d.length === 12 && d.indexOf("91") === 0) d = d.slice(2);
    return /^[6-9]\d{9}$/.test(d) ? "https://wa.me/91" + d + (text ? "?text=" + encodeURIComponent(text) : "") : "";
  }

  /* ---------- live API ---------- */
  var rows = [], current = null, lastFocus = null;
  function session() { try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null"); } catch (e) { return null; } }
  function authHeaders(tok) { return { apikey: anon, Authorization: "Bearer " + tok, "Content-Type": "application/json" }; }
  function expired() { var e = new Error("expired"); e.expired = true; return e; }
  function loadLive() {
    var s = session();
    return fetch(base + "/rest/v1/show_bookings?select=*&order=created_at.asc", { headers: authHeaders(s.token) }).then(function (r) {
      if (r.status === 401 || r.status === 403) throw expired(); if (!r.ok) throw new Error("load failed"); return r.json();
    });
  }
  /* every admin write is a database function (see supabase/show_bookings.sql); errors come back as short codes */
  function rpc(name, args) {
    var s = session(); if (!s || !s.token) return Promise.reject(expired());
    return fetch(base + "/rest/v1/rpc/" + name, { method: "POST", headers: authHeaders(s.token), body: JSON.stringify(args || {}) }).then(function (r) {
      if (r.status === 401) throw expired();
      if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { throw new Error(j.message || "failed"); });
      return r.json();
    });
  }
  function load() {
    return loadLive().then(function (list) { rows = list; rows.forEach(function (r, i) { r.n = i + 1; }); render(); }).catch(function (e) {
      if (e && e.expired) { signOut("Your session expired. Please sign in again."); return; }
      $("#result-count").textContent = "Could not load bookings. Check the connection and press Refresh.";
    });
  }

  /* ---------- render ---------- */
  function dupUtrs() {
    var seen = {}, dup = {};
    rows.forEach(function (r) { if (!r.payment_utr || r.payment_status === "rejected") return; var k = r.payment_utr.toLowerCase(); if (seen[k]) dup[k] = true; seen[k] = true; });
    return dup;
  }
  function hostOf(u) { try { return new URL(String(u)).hostname; } catch (e) { return ""; } }
  function badge(r) { var d = derived(r); return el("span", { class: "adm-badge " + d, text: STATUS_LABEL[d] }); }
  function view() {
    var q = $("#q").value.trim().toLowerCase(), f = $("#f-status").value, t = $("#f-tier").value;
    return rows.filter(function (r) {
      if (f !== "all" && derived(r) !== f) return false;
      if (t !== "all" && r.tier !== t) return false;
      if (!q) return true;
      var hay = [r.ref, r.buyer_name, r.buyer_phone, r.buyer_email, r.payment_utr, r.student_class].join(" ").toLowerCase();
      return hay.indexOf(q) !== -1 || hay.replace(/\s+/g, "").indexOf(q.replace(/\s+/g, "")) !== -1;
    }).sort(function (a, b) { return b.n - a.n; });
  }
  function totals() {
    var T = { all: { sold: 0, sub: 0, unpaid: 0, amt: 0 } };
    Object.keys(TIERS).forEach(function (k) { T[k] = { sold: 0, sub: 0, unpaid: 0, amt: 0 }; });
    rows.forEach(function (r) {
      var d = derived(r), t = T[r.tier]; if (!t) return;
      [t, T.all].forEach(function (x) {
        if (d === "verified") { x.sold += r.quantity; x.amt += r.amount; } else if (d === "submitted") x.sub += r.quantity; else if (d === "notpaid") x.unpaid += r.quantity;
      });
    });
    return T;
  }
  function render() {
    var DUP = dupUtrs();
    var T = totals(), rej = rows.filter(function (r) { return derived(r) === "rejected"; });
    $("#t-sold").textContent = T.all.sold; $("#t-sub").textContent = T.all.sub; $("#t-unpaid").textContent = T.all.unpaid; $("#t-amt").textContent = inr(T.all.amt);
    $("#t-sold-sub").textContent = "of " + (T.all.sold + T.all.sub) + " incl. awaiting verification";
    $("#t-rej").textContent = rej.length + " booking" + (rej.length === 1 ? "" : "s") + " rejected";
    var tb = $("#tier-body"); tb.textContent = "";
    Object.keys(TIERS).forEach(function (k) {
      tb.appendChild(el("tr", {}, [el("td", { text: TIER_NAME[k] }), el("td", { text: inr(TIERS[k]) }), el("td", { text: T[k].sold }), el("td", { text: T[k].sub }), el("td", { text: T[k].unpaid }), el("td", { text: inr(T[k].amt) })]));
    });
    tb.appendChild(el("tr", { class: "tot" }, [el("td", { text: "All tiers" }), el("td", { text: "" }), el("td", { text: T.all.sold }), el("td", { text: T.all.sub }), el("td", { text: T.all.unpaid }), el("td", { text: inr(T.all.amt) })]));
    Array.prototype.forEach.call(tb.lastChild.children, function (c) { c.style.fontWeight = "700"; });

    var list = view();
    $("#result-count").textContent = list.length + " of " + rows.length + " bookings";
    $("#empty-msg").hidden = list.length > 0;
    var body = $("#bk-body"), cards = $("#bk-cards"); body.textContent = ""; cards.textContent = "";
    var colour = { notpaid: "#9aa7b5", submitted: "#d9a21b", verified: "#1d7a46", rejected: "#b3261e" };
    list.forEach(function (r) {
      body.appendChild(el("tr", { tabindex: "0", "data-ref": r.ref, "aria-label": "Open details for " + r.ref + ", " + r.buyer_name }, [
        el("td", { text: fmtTime(r.created_at) }), el("td", { text: r.ref }), el("td", { text: r.buyer_name }), el("td", { text: fmtPhone(r.buyer_phone) }),
        el("td", { text: TIER_NAME[r.tier] }), el("td", { text: r.quantity }), el("td", { text: inr(r.amount) }), el("td", {}, [badge(r)]),
        el("td", { text: r.payment_utr || "" }), el("td", { text: fmtDate(r.payment_date) }), el("td", {}, [r.payment_screenshot_url ? linkEl(r.payment_screenshot_url, "Open") : null]),
        el("td", { text: r.is_dps_parent ? "Parent" + (r.student_class ? " · " + r.student_class : "") : "Guest" }), el("td", { text: r.buyer_email || "" })]));
      var c = el("button", { type: "button", class: "adm-card", "data-ref": r.ref, style: "border-left-color:" + colour[derived(r)] }, [
        el("span", { class: "row1" }, [el("strong", { text: r.buyer_name }), badge(r)]),
        el("span", { class: "meta", text: TIER_NAME[r.tier] + " × " + r.quantity + " · " + inr(r.amount) + " · " + r.ref }),
        el("span", { class: "meta", text: fmtPhone(r.buyer_phone) + " · " + fmtTime(r.created_at) }),
        el("span", { class: "meta", text: r.payment_utr ? "UTR " + r.payment_utr + (DUP[r.payment_utr.toLowerCase()] && r.payment_status !== "rejected" ? " (also used on another booking)" : "") : "No payment details yet" })]);
      cards.appendChild(c);
    });
    if (current) fillDrawer(current, true);
  }
  function find(ref) { for (var i = 0; i < rows.length; i++) if (rows[i].ref === ref) return rows[i]; return null; }

  /* ---------- drawer ---------- */
  function fillDrawer(ref, keepNote) {
    var r = find(ref); if (!r) return;
    if (!keepNote) eraseReset();
    $("#drawer-title").textContent = r.buyer_name; $("#drawer-sub").textContent = r.ref;
    var b = $("#drawer-badge"); b.className = "adm-badge " + derived(r); b.textContent = STATUS_LABEL[derived(r)];
    var F = [["Booked at", fmtTime(r.created_at)], ["Reference", r.ref], ["Tier", TIER_NAME[r.tier] + (r.price_tier ? " (booked at the earlier " + OLD_NAME[r.price_tier] + " price)" : "")], ["Quantity", r.quantity], ["Seats", (r.seat_codes || []).join(", ") || "Not assigned"], ["Amount", inr(r.amount)],
      ["Name", r.buyer_name], ["Phone / WhatsApp", fmtPhone(r.buyer_phone)], ["Email", r.buyer_email || "None"],
      ["DPS parent", r.is_dps_parent ? "Yes" + (r.student_class ? ", class " + r.student_class : "") : "No"],
      ["Amount to match in the bank / Jodo statement", inr(r.amount)], ["UTR", r.payment_utr || "Not provided"], ["Payment date", fmtDate(r.payment_date) || "Not provided"],
      ["Screenshot link", r.payment_screenshot_url ? el("span", {}, [linkEl(r.payment_screenshot_url, "Open screenshot in a new tab"), el("br"), el("small", { text: "Host: " + hostOf(r.payment_screenshot_url) })]) : "Not provided"],
      ["Payment details submitted", r.payment_submitted_at ? fmtTime(r.payment_submitted_at) : "Not yet"], ["Review note", r.office_note || "None"], ["Reviewed at", r.reviewed_at ? fmtTime(r.reviewed_at) : "Not reviewed"]];
    var dl = $("#drawer-dl"); dl.textContent = "";
    F.forEach(function (f) { dl.appendChild(el("div", {}, [el("dt", { text: f[0] }), el("dd", {}, [typeof f[1] === "object" ? f[1] : document.createTextNode(String(f[1]))])])); });
    var wa = $("#drawer-wa"); wa.textContent = "";
    var w = waLink(r.buyer_phone, "Hello " + r.buyer_name + ", this is DPS Varanasi about your Rang-e-Bachpan booking " + r.ref + ".");
    if (w) wa.appendChild(el("a", { class: "btn btn-wa btn-sm", href: w, target: "_blank", rel: "noopener noreferrer", text: "Message on WhatsApp" }));
    if (!keepNote) $("#review-note").value = r.office_note || "";
    var hasPay = !!r.payment_utr;
    $("#release-hold-btn").hidden = !(DC.seats&&r.payment_status==="pending"&&!hasPay&&r.checkout_opened_at);
    $("#verify-btn").disabled = !hasPay || r.payment_status === "verified"; $("#reject-btn").disabled = !hasPay || r.payment_status === "rejected"; $("#reset-btn").disabled = r.payment_status === "pending";
    $("#review-hint").textContent = hasPay ? "Check the UTR and screenshot against the bank / Jodo statement before verifying." : "No payment details yet: nothing to verify.";
  }
  function openDrawer(ref, trigger) { current = ref; lastFocus = trigger || document.activeElement; $("#review-saved").textContent = ""; fillDrawer(ref, false); $("#scrim").hidden = false; $("#drawer").hidden = false; document.body.classList.add("adm-lock"); $("#drawer").focus(); }
  function closeDrawerQuiet() { current = null; $("#scrim").hidden = true; $("#drawer").hidden = true; document.body.classList.remove("adm-lock"); }
  function closeDrawer() { closeDrawerQuiet(); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  function review(status) {
    var r = find(current); if (!r) return;
    ["#verify-btn", "#reject-btn", "#reset-btn"].forEach(function (x) { $(x).disabled = true; });
    // the guard: tell the database which payment details we looked at; it refuses if the buyer changed them since
    rpc("show_review", { p_ref: r.ref, p_status: status, p_note: $("#review-note").value.trim().slice(0, 500), p_seen_submitted_at: r.payment_submitted_at || "", p_seen_utr: r.payment_utr || "" }).then(function (res) {
      r.payment_status = res.payment_status; r.office_note = res.office_note; r.reviewed_at = res.reviewed_at; render();
      $("#review-saved").textContent = status === "verified" ? "Marked as verified." : status === "rejected" ? "Rejected." : "Reset to pending.";
    }).catch(function (e) {
      if (e && e.expired) { signOut("Your session expired. Please sign in again."); return; }
      if (e && e.message === "changed_since_review") {
        load().then(function () { $("#review-saved").textContent = ""; $("#review-hint").textContent = "The buyer changed their payment details while you were reviewing. The latest details are shown: please check them again before verifying."; });
        return;
      }
      fillDrawer(r.ref, true);
      $("#review-hint").textContent = e && e.message === "no_payment_details" ? "This booking has no payment details yet, so it cannot be verified." : "Could not save. You may not have permission, or the connection failed.";
    });
  }

  /* ---------- erase one booking (privacy erasure request) ---------- */
  function eraseReset() { $("#erase-confirm").hidden = true; $("#erase-btn").hidden = false; }
  $("#erase-btn").addEventListener("click", function () {
    var r = find(current); if (!r) return;
    $("#erase-q").textContent = "Erase booking " + r.ref + " for " + r.buyer_name + " permanently?"; $("#erase-confirm").hidden = false; this.hidden = true; $("#erase-no").focus();
  });
  $("#erase-no").addEventListener("click", function () { eraseReset(); $("#erase-btn").focus(); });
  $("#erase-yes").addEventListener("click", function () {
    var r = find(current); if (!r) return; var ref = r.ref;
    this.disabled = true;
    rpc("show_admin_erase", { p_ref: ref }).then(function () {
      rows = rows.filter(function (x) { return x.ref !== ref; }); closeDrawerQuiet(); render();
      $("#result-count").textContent = "Booking " + ref + " was erased permanently. " + $("#result-count").textContent;
    }).catch(function (e) {
      if (e && e.expired) { signOut("Your session expired. Please sign in again."); return; }
      $("#review-saved").textContent = ""; $("#review-hint").textContent = "Could not erase: " + ((e && e.message) || "failed") + ".";
    }).then(function () { $("#erase-yes").disabled = false; eraseReset(); });
  });

  /* ---------- CSV ---------- */
  function csvCell(v, forceText) {
    var s = v === null || v === undefined ? "" : String(v);
    if (forceText && /^\d+$/.test(s)) return '="' + s + '"';
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function download(name, lines) {
    var blob = new Blob(["\uFEFF" + lines.join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" });
    var a = el("a", { href: URL.createObjectURL(blob), download: name }); document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  function exportCsv() {
    var head = ["Booked at (IST)", "Reference", "Name", "Phone", "Email", "Tier", "Quantity", "Seats", "Amount (INR)", "Status", "UTR", "Payment date", "Screenshot link", "DPS parent", "Class", "Review note", "Reviewed at (IST)"];
    var lines = [head.map(function (h) { return csvCell(h); }).join(",")];
    view().slice().sort(function (a, b) { return a.n - b.n; }).forEach(function (r) {
      lines.push([fmtTime(r.created_at), r.ref, r.buyer_name, r.buyer_phone, r.buyer_email, TIER_NAME[r.tier], r.quantity, (r.seat_codes || []).join(" "), r.amount, STATUS_LABEL[derived(r)], r.payment_utr, r.payment_date, r.payment_screenshot_url,
        r.is_dps_parent ? "Yes" : "No", r.student_class, r.office_note, r.reviewed_at ? fmtTime(r.reviewed_at) : ""].map(function (v, i) { return csvCell(v, i === 3); }).join(","));
    });
    download("annual-show-bookings-" + new Date().toISOString().slice(0, 10) + ".csv", lines);
  }

  /* ---------- auth ---------- */
  $("#release-hold-btn").onclick=function(){
    var selectedRef=current, b=this;if(!selectedRef||b.disabled)return;
    if(!confirm("Confirm you checked Jodo and found no matching payment for "+selectedRef+". Release these seats?"))return;
    b.disabled=true;rpc("show_release_unpaid_hold",{p_ref:selectedRef}).then(function(){$("#review-saved").textContent="Unpaid hold released.";load();})
    .catch(function(e){$("#review-saved").textContent=/review_required/.test(e.message)?"Payment details already exist. Review them instead.":"The hold couldn’t be released. Refresh and check before trying again.";})
    .finally(function(){b.disabled=false;});
  };
  var venueForm=$("#venue-sale-form"), lastVenue=null;
  if (DC.seats===true && venueForm) {
    $("#box-office").hidden=false;
    venueForm.addEventListener("submit",function(e){
      e.preventDefault(); var btn=venueForm.querySelector('button'), p=$("#venue-sale-result");
      if(btn.disabled)return;
      var codes=$("#venue-codes").value.toUpperCase().split(/[\s,]+/).filter(Boolean).sort(), tier=$("#venue-tier").value;
      if(!codes.length||codes.length>10||codes.some(function(k){return !/^[A-Z]{1,2}[1-9][0-9]?$/.test(k);})||new Set(codes).size!==codes.length){p.textContent="Enter 1–10 different seat numbers, such as B20, B21.";return;}
      var total=codes.length*TIERS[tier];if(!confirm("Confirm payment collected: "+inr(total)+" for "+codes.join(", ")+"?"))return;
      var signature=tier+":"+codes.join(",");if(!lastVenue||lastVenue.signature!==signature){
        var bytes=crypto.getRandomValues(new Uint8Array(6));lastVenue={signature:signature,ref:"BOX-"+Array.from(bytes,function(v){return v.toString(16).padStart(2,"0");}).join("").toUpperCase()};
      }
      btn.disabled=true;p.textContent="Saving venue sale…";
      rpc("show_sell_at_venue",{p_ref:lastVenue.ref,p_tier:tier,p_codes:codes}).then(function(r){p.textContent=r.ref+" · "+r.seats.join(", ")+" · "+inr(r.total)+" recorded";$("#venue-codes").value="";lastVenue=null;})
      .catch(function(err){p.textContent=/seats_unavailable/.test(err.message)?"One or more seats are held or sold. Don’t issue a ticket until you select available seats.":"Couldn’t confirm this sale. Retry the same request before issuing a ticket.";})
      .finally(function(){btn.disabled=false;});
    });
  }
  function loginEmail(u) { return u.trim().toLowerCase(); }
  function loginLive(user, pass) {
    return fetch(base + "/auth/v1/token?grant_type=password", { method: "POST", headers: { apikey: anon, "Content-Type": "application/json" }, body: JSON.stringify({ email: loginEmail(user), password: pass }) })
      .then(function (r) { if (!r.ok) throw new Error("bad"); return r.json(); })
      .then(function (a) {
        return fetch(base + "/rest/v1/rpc/is_show_admin", { method: "POST", headers: authHeaders(a.access_token), body: "{}" }).then(function (r) { return r.ok ? r.json() : false; }).then(function (ok) {
          if (!ok) { fetch(base + "/auth/v1/logout", { method: "POST", headers: authHeaders(a.access_token) }).catch(function () {}); throw new Error("not admin"); }
          sessionStorage.setItem(SESSION_KEY, JSON.stringify({ token: a.access_token, email: (a.user && a.user.email) || user, exp: Date.now() + Math.min((a.expires_in || 3600), 3600) * 1000 }));
        });
      });
  }
  var LOCK_KEY = "show_admin_lock";
  var lk = (function () { try { return JSON.parse(localStorage.getItem(LOCK_KEY) || "{}"); } catch (e) { return {}; } })();
  var fails = lk.fails || 0, lockUntil = lk.until || 0, rounds = lk.rounds || 0;
  function saveLock() { try { localStorage.setItem(LOCK_KEY, JSON.stringify({ fails: fails, until: lockUntil, rounds: rounds })); } catch (e) {} }
  function showError(msg) { var e = $("#login-error"); e.textContent = msg; e.hidden = false; }
  function showLogin(msg) { $("#app-view").hidden = true; $("#login-view").hidden = false; $("#logout-btn").hidden = true; closeDrawerQuiet(); if (msg) showError(msg); $("#login-pass").value = ""; }
  function showApp(who) { $("#login-view").hidden = true; $("#app-view").hidden = false; $("#logout-btn").hidden = false; selectTab("bk"); $("#who").textContent = who ? "Signed in as " + who : ""; load(); window.scrollTo(0, 0); }
  function signOut(msg) {
    var s = session(); if (s && s.token) fetch(base + "/auth/v1/logout", { method: "POST", headers: authHeaders(s.token) }).catch(function () {});
    sessionStorage.removeItem(SESSION_KEY); rows = []; showLogin(msg);
  }
  $("#login-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var user = $("#login-user").value, pass = $("#login-pass").value, err = $("#login-error"); err.hidden = true;
    if (Date.now() < lockUntil) { showError("Too many failed attempts. Try again in " + Math.ceil((lockUntil - Date.now()) / 60000) + " minute(s)."); return; }
    if (!user.trim() || !pass) { showError("Enter your username and password."); return; }
    var btn = $("#login-btn"); btn.disabled = true; btn.textContent = "Signing in…";
    loginLive(user, pass).then(function () { fails = 0; rounds = 0; lockUntil = 0; saveLock(); showApp(session().email); }).catch(function () {
      fails++; if (fails >= 5) { fails = 0; rounds++; lockUntil = Date.now() + Math.min(60, Math.pow(2, rounds)) * 60000; showError("Too many failed attempts. Try again in " + Math.ceil((lockUntil - Date.now()) / 60000) + " minute(s)."); }
      else showError("That username or password is not right, or the account is not a show admin.");
      saveLock();
    }).then(function () { btn.disabled = false; btn.textContent = "Sign in"; $("#login-pass").value = ""; });
  });
  $("#pass-toggle").addEventListener("click", function () { var i = $("#login-pass"), show = i.type === "password"; i.type = show ? "text" : "password"; this.textContent = show ? "Hide" : "Show"; this.setAttribute("aria-pressed", String(show)); this.setAttribute("aria-label", show ? "Hide password" : "Show password"); });
  $("#logout-btn").addEventListener("click", function () { signOut(); });

  /* ---------- wiring ---------- */
  var t; $("#q").addEventListener("input", function () { clearTimeout(t); t = setTimeout(render, 120); });
  $("#f-status").addEventListener("change", render); $("#f-tier").addEventListener("change", render);
  $("#refresh-btn").addEventListener("click", load); $("#csv-btn").addEventListener("click", exportCsv);
  $("#bk-body").addEventListener("click", function (e) { if (e.target.closest("a")) return; var tr = e.target.closest("tr"); if (tr) openDrawer(tr.getAttribute("data-ref"), tr); });
  $("#bk-body").addEventListener("keydown", function (e) { if ((e.key === "Enter" || e.key === " ") && e.target.tagName === "TR") { e.preventDefault(); openDrawer(e.target.getAttribute("data-ref"), e.target); } });
  $("#bk-cards").addEventListener("click", function (e) { var c = e.target.closest(".adm-card"); if (c) openDrawer(c.getAttribute("data-ref"), c); });
  $("#drawer-close").addEventListener("click", closeDrawer); $("#scrim").addEventListener("click", closeDrawer);
  document.addEventListener("keydown", function (e) {
    if (!$("#drawer").hidden && e.key === "Escape") closeDrawer();
    if (!$("#drawer").hidden && e.key === "Tab") {
      var f = Array.prototype.slice.call($("#drawer").querySelectorAll("a[href], button:not([disabled]), textarea, input, select")).filter(function (n) { return n.offsetParent !== null; });
      if (!f.length) return; var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  $("#verify-btn").addEventListener("click", function () { review("verified"); });
  $("#reject-btn").addEventListener("click", function () { review("rejected"); });
  $("#reset-btn").addEventListener("click", function () { review("pending"); });

  /* ---------- data & privacy: retention purge ---------- */
  function purgeText(r) {
    return (r.dry_run ? "Would delete: " : "Deleted: ") + r.unpaid_bookings + " unpaid booking(s), " + r.rejected_bookings + " rejected booking(s), " + r.bookings_after_show + " booking(s) after the show date, " + r.drafts + " saved draft(s), " + r.events + " visit event(s).";
  }
  function purge(dry) {
    var out = $("#purge-out"); out.textContent = "Working…";
    rpc("show_admin_purge", { p_dry: dry }).then(function (r) { out.textContent = purgeText(r); if (!dry) load(); })
      .catch(function (e) { if (e && e.expired) { signOut("Your session expired. Please sign in again."); return; } out.textContent = "Could not run the purge: " + ((e && e.message) || "failed") + "."; });
  }
  $("#purge-dry").addEventListener("click", function () { $("#purge-confirm").hidden = true; purge(true); });
  $("#purge-run").addEventListener("click", function () { $("#purge-confirm").hidden = false; $("#purge-no").focus(); });
  $("#purge-no").addEventListener("click", function () { $("#purge-confirm").hidden = true; $("#purge-run").focus(); });
  $("#purge-yes").addEventListener("click", function () { $("#purge-confirm").hidden = true; purge(false); });

  /* ---------- tabs ---------- */
  var TABS = ["bk", "fun", "qr", "data"];
  function selectTab(which) {
    TABS.forEach(function (k) { var on = k === which, tb = $("#tab-" + k); tb.setAttribute("aria-selected", String(on)); tb.tabIndex = on ? 0 : -1; $("#panel-" + k).hidden = !on; });
    if (which === "fun") loadFunnel(); if (which === "qr") showQr();
  }
  TABS.forEach(function (k) { $("#tab-" + k).addEventListener("click", function () { selectTab(k); }); });
  $(".adm-tabs").addEventListener("keydown", function (e) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    var i = TABS.findIndex(function (k) { return $("#tab-" + k).getAttribute("aria-selected") === "true"; });
    var n = TABS[(i + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length]; selectTab(n); $("#tab-" + n).focus();
  });

  /* ---------- QR slot (same config value as the public page) ---------- */
  function showQr() {
    var src = "../" + (SC.PAYMENT_QR_SRC || "assets/payment-qr.png");
    var im = $("#adm-qr-img"); im.src = src; $("#qr-dl").href = src;
    $("#qr-kind").textContent = SC.PAYMENT_QR_IS_OFFICIAL ? "Official QR from the school." : "Stand-in QR generated from the school's Jodo link. It will be replaced by Namita Ma'am's official QR when it arrives.";
    var probe = new Image(); probe.onload = function () { $("#qr-size").textContent = "Image size: " + probe.naturalWidth + " × " + probe.naturalHeight + " px."; }; probe.src = src;
  }

  /* ---------- funnel ---------- */
  var STAGES = [["page_view", "Visited the page"], ["step_1", "Saw the booking form"], ["form_start", "Started booking (chose tickets or typed)"], ["step_2", "Reached step 2 · details"],
    ["step_3", "Saved booking · reached step 3 · payment"], ["pay_click", "Clicked Pay now"], ["payment_submitted", "Submitted payment details"], ["completed", "Saw the confirmation card"]];
  var SCREEN_LABEL = { tickets: "Step 1 · tickets", details: "Step 2 · details", pay: "Step 3 · payment", done: "Finished" };
  var drops = [];
  function since() { var v = $("#fun-range").value; return v === "all" ? null : new Date(Date.now() - (+v) * 864e5).toISOString(); }
  function loadFunnel() {
    var st = $("#fun-status"), s = session(); if (!s || !s.token) { signOut("Please sign in again."); return; }
    st.textContent = "Loading…";
    var h = authHeaders(s.token), sn = since();
    var q = "/rest/v1/show_drafts?select=*&completed_ref=is.null&consent_at=not.is.null&order=updated_at.desc&limit=500" + (sn ? "&updated_at=gte." + encodeURIComponent(sn) : "");
    Promise.all([fetch(base + "/rest/v1/rpc/show_funnel", { method: "POST", headers: h, body: JSON.stringify({ p_since: sn }) }), fetch(base + q, { headers: h })]).then(function (rs) {
      if (rs[0].status === 401 || rs[1].status === 401) throw expired(); if (!rs[0].ok || !rs[1].ok) throw new Error("load");
      return Promise.all([rs[0].json(), rs[1].json()]);
    }).then(function (res) { renderFunnel(res[0]); drops = res[1]; renderDrops(); st.textContent = "Updated " + fmtTime(new Date().toISOString()) + "."; })
      .catch(function (e) { if (e && e.expired) { signOut("Your session expired. Please sign in again."); return; } st.textContent = "Could not load the funnel. Check the connection and press Refresh."; });
  }
  function renderFunnel(list) {
    var by = {}; (list || []).forEach(function (r) { by[r.event] = +r.sessions; });
    var top = by.page_view || 0, prev = null, ol = $("#funnel"); ol.textContent = "";
    STAGES.forEach(function (s) {
      var n = by[s[0]] || 0, pct = top ? Math.round(n * 100 / top) : 0, drop = prev ? Math.max(0, Math.round((prev - n) * 100 / prev)) : null;
      var bar = el("span", { class: "bar" }); bar.style.width = Math.max(2, pct) + "%";
      ol.appendChild(el("li", { "data-stage": s[0] }, [el("span", { class: "lbl", text: s[1] }), el("span", { class: "track" }, [bar]),
        el("span", { class: "num" }, [el("b", { text: String(n) }), el("small", { text: (top ? pct + "% of visitors" : "") + (drop !== null ? " · drop " + drop + "%" : "") })])]));
      prev = n;
    });
  }
  function renderDrops() {
    var box = $("#drops"); box.textContent = "";
    var ok = drops.filter(function (d) { return d.followup_ok; }), other = drops.length - ok.length;
    $("#drop-count").textContent = "(" + ok.length + " may be contacted)";
    if (other) box.appendChild(el("p", { class: "adm-hint", text: other + " other visitor" + (other === 1 ? "" : "s") + " saved progress but did not agree to be contacted, so their details are not shown here." }));
    if (!ok.length) { box.appendChild(el("p", { class: "adm-empty", text: "Nobody who agreed to be contacted has left part-way in this period." })); return; }
    ok.forEach(function (d) {
      var x = d.data || {}, wa = waLink(x.buyer_phone, "Hello" + (x.buyer_name ? " " + x.buyer_name : "") + ", this is DPS Varanasi. You asked us to help if you did not finish booking Rang-e-Bachpan tickets. Can we help you finish?");
      var tier = x.tier ? (TIER_NAME[x.tier] || "Earlier " + OLD_NAME[x.tier]) + " × " + (x.quantity || 1) : "";
      var contact = [x.buyer_name, fmtPhone(x.buyer_phone), x.buyer_email, tier].filter(Boolean).join(" · ");
      var er = el("button", { type: "button", class: "btn btn-ghost btn-sm", text: "Erase" }); er.setAttribute("aria-label", "Erase saved progress of " + (x.buyer_name || "this visitor"));
      er.addEventListener("click", function () {
        if (er.getAttribute("data-sure") !== "1") { er.setAttribute("data-sure", "1"); er.textContent = "Tap again to erase for good"; return; }
        er.disabled = true;
        rpc("show_admin_erase_draft", { p_session: d.session_id }).then(function () { drops = drops.filter(function (z) { return z.session_id !== d.session_id; }); renderDrops(); })
          .catch(function (e) { if (e && e.expired) { signOut("Your session expired. Please sign in again."); return; } er.disabled = false; er.textContent = "Could not erase"; });
      });
      box.appendChild(el("article", { class: "adm-drop" }, [
        el("div", { class: "row1" }, [el("strong", { text: x.buyer_name || "Name not entered yet" }), el("span", { class: "adm-badge notpaid", text: SCREEN_LABEL[d.last_screen] || ("Step " + d.last_step) })]),
        el("div", { class: "meta", text: "Last active " + fmtTime(d.updated_at) + " · started " + fmtTime(d.created_at) + (d.device ? " · " + d.device : "") + (d.referrer ? " · from " + d.referrer : "") }),
        el("div", { class: "meta", text: contact || "No contact details typed yet" }),
        el("div", { class: "adm-drop-actions" }, [wa ? el("a", { class: "btn btn-wa adm-wa", href: wa, target: "_blank", rel: "noopener noreferrer", text: "Follow up on WhatsApp" }) : null, er])]));
    });
  }
  function exportDrops() {
    var head = ["Last active (IST)", "Started (IST)", "Last step reached", "Name", "Phone", "Email", "Tier", "Quantity", "DPS parent", "Device", "Came from"];
    var lines = [head.map(function (h) { return csvCell(h); }).join(",")];
    drops.filter(function (d) { return d.followup_ok; }).forEach(function (d) { var x = d.data || {};
      lines.push([fmtTime(d.updated_at), fmtTime(d.created_at), SCREEN_LABEL[d.last_screen] || d.last_step, x.buyer_name, x.buyer_phone, x.buyer_email, x.tier ? TIER_NAME[x.tier] || "Earlier " + OLD_NAME[x.tier] : "", x.quantity, x.is_dps_parent === "true" ? "Yes" : x.is_dps_parent === "false" ? "No" : "", d.device, d.referrer]
        .map(function (v, i) { return csvCell(v, i === 4); }).join(",")); });
    download("annual-show-dropoffs-" + new Date().toISOString().slice(0, 10) + ".csv", lines);
  }
  $("#fun-range").addEventListener("change", loadFunnel); $("#fun-refresh").addEventListener("click", loadFunnel); $("#drop-csv").addEventListener("click", exportDrops);

  /* ---------- start ---------- */
  var s0 = session();
  if (s0 && s0.exp > Date.now() && s0.token) showApp(s0.email); else { sessionStorage.removeItem(SESSION_KEY); showLogin(); }
})();
