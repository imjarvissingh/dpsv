(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var AC = window.T20_ADMIN_CONFIG || {};
  var TC = window.T20_CONFIG || {};
  var DC = window.DPSV_CONFIG || {};
  var MAX = +TC.MAX_TEAMS || 8;
  var MODE = AC.MODE === "live" ? "live" : "demo";
  var SESSION_KEY = "t20_admin_session";
  var LOCAL_REGS = "dpsv_t20_demo_registrations";   // written by the landing page in demo mode
  var LOCAL_REVIEWS = "dpsv_t20_admin_demo_reviews"; // demo review decisions, this browser only
  var base = (DC.supabaseUrl || "").replace(/\/$/, "");
  var anon = DC.supabaseAnonKey || "";

  /* ---------------- sample data (fictional; demo mode only) ---------------- */
  function sample(n, o) {
    var d = {
      ref: "T20-SMPL0" + n, sample: true,
      email: "office" + n + "@example.test",
      school_name: o.school, school_address: n + " Sample Road, Demo Nagar, Exampleville",
      principal_name: o.principal, coach_name: o.coach,
      coach_whatsapp: "9000000" + ("00" + (n * 10 + 1)).slice(-3), coach_email: "coach" + n + "@example.test",
      alternate_phone: n % 2 ? "9000000" + ("00" + (n * 10 + 2)).slice(-3) : null,
      manager_name: o.manager, manager_phone: "9000000" + ("00" + (n * 10 + 3)).slice(-3),
      age_category: "Under 14", squad_size: o.squad,
      payment_txn_id: o.utr || null, payment_date: o.paydate || null,
      payment_screenshot_url: o.utr ? "https://example.com/sample-payment-screenshot-" + n : null,
      deposit_ack: true, declarations: true,
      payment_status: o.status || "pending", office_note: o.note || null, reviewed_at: o.reviewed || null,
      created_at: o.at
    };
    return d;
  }
  var SAMPLES = [
    sample(1, { school: "Sample Vidya Mandir", principal: "Dr. Sample Sharma", coach: "Coach Aarav Demo", manager: "Mr. Demo Verma", squad: 13, utr: "SAMPLEUTR000001", paydate: "2026-12-04", at: "2026-12-04T09:12:00+05:30", status: "verified", note: "Sample: UTR matches bank statement", reviewed: "2026-12-05T11:00:00+05:30" }),
    sample(2, { school: "Demo Heritage Academy", principal: "Mrs. Example Singh", coach: "Coach Rohan Example", manager: "Ms. Demo Gupta", squad: 12, utr: "SAMPLEUTR000002", paydate: "2026-12-05", at: "2026-12-05T10:41:00+05:30" }),
    sample(3, { school: "Example Greenfield School", principal: "Mr. Test Mishra", coach: "Coach Kabir Sample", manager: "Mr. Sample Yadav", squad: 15, utr: "SAMPLEUTR000003", paydate: "2026-12-06", at: "2026-12-06T14:05:00+05:30" }),
    sample(4, { school: "Test Riverside Public School", principal: "Dr. Demo Tiwari", coach: "Coach Vihaan Test", manager: "Ms. Example Rai", squad: 11, at: "2026-12-06T16:30:00+05:30" }),
    sample(5, { school: "Sample Sunrise International", principal: "Mrs. Sample Kapoor", coach: "Coach Ishaan Demo", manager: "Mr. Test Pandey", squad: 14, utr: "SAMPLEUTR000005", paydate: "2026-12-07", at: "2026-12-07T08:20:00+05:30", status: "rejected", note: "Sample: screenshot link not accessible" }),
    sample(6, { school: "Demo Hilltop School", principal: "Mr. Example Dubey", coach: "Coach Arjun Sample", manager: "Ms. Sample Joshi", squad: 13, utr: "SAMPLEUTR000006", paydate: "2026-12-07", at: "2026-12-07T19:45:00+05:30", status: "verified", note: "Sample: verified", reviewed: "2026-12-08T10:15:00+05:30" })
  ];

  /* ---------------- helpers ---------------- */
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { if (k === "text") n.textContent = attrs[k]; else if (attrs[k] !== null && attrs[k] !== undefined) n.setAttribute(k, attrs[k]); });
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }
  var STATUS_LABEL = { notpaid: "Not paid", submitted: "Submitted", verified: "Verified", rejected: "Rejected" };
  function derived(r) {
    if (r.payment_status === "verified") return "verified";
    if (r.payment_status === "rejected") return "rejected";
    return r.payment_txn_id ? "submitted" : "notpaid";
  }
  function fmtTime(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d)) return String(iso);
    return d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true }) + " IST";
  }
  function fmtDate(iso) {
    if (!iso) return "";
    var p = String(iso).split("-");
    return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : iso;
  }
  function fmtPhone(v) { var s = String(v || ""); return /^\d{10}$/.test(s) ? s.slice(0, 5) + " " + s.slice(5) : s; }
  function safeUrl(u) {
    try { var x = new URL(String(u)); return (x.protocol === "https:" || x.protocol === "http:") ? x.href : ""; } catch (e) { return ""; }
  }
  function linkEl(url, label) {
    var h = safeUrl(url);
    if (!h) return document.createTextNode(url ? String(url) : "");
    return el("a", { href: h, target: "_blank", rel: "noopener noreferrer", text: label || "Open screenshot" });
  }
  function yn(v) { return v ? "Yes" : "No"; }

  /* ---------------- state ---------------- */
  var rows = [];          // all registrations, normalised, FCFS order (asc) with .queue
  var current = null;     // ref of the row open in the drawer
  var lastFocus = null;

  function readLocal(key, fallback) { try { return JSON.parse(localStorage.getItem(key) || fallback); } catch (e) { return JSON.parse(fallback); } }

  function loadDemo() {
    var reviews = readLocal(LOCAL_REVIEWS, "{}");
    var out = SAMPLES.map(function (s) { return Object.assign({}, s); });
    readLocal(LOCAL_REGS, "[]").forEach(function (e) {
      var d = e && e.data; if (!d || !d.ref) return;
      out.push({
        ref: d.ref, sample: false, email: d.email, school_name: d.school_name, school_address: d.school_address, principal_name: d.principal_name,
        coach_name: d.coach_name, coach_whatsapp: d.coach_whatsapp, coach_email: d.coach_email, alternate_phone: d.alternate_phone,
        manager_name: d.manager_name, manager_phone: d.manager_phone, age_category: d.age_category, squad_size: d.squad_size,
        payment_txn_id: d.payment_txn_id, payment_date: d.payment_date, payment_screenshot_url: d.payment_screenshot_url,
        deposit_ack: d.deposit_ack, declarations: d.declarations, payment_status: "pending", office_note: null, reviewed_at: null,
        created_at: e.saved_at
      });
    });
    out.forEach(function (r) { var v = reviews[r.ref]; if (v) { r.payment_status = v.payment_status; r.office_note = v.office_note; r.reviewed_at = v.reviewed_at; } });
    return Promise.resolve(out);
  }

  /* ---------------- live (Supabase) ---------------- */
  function session() { try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null"); } catch (e) { return null; } }
  function authHeaders(tok) { return { apikey: anon, Authorization: "Bearer " + tok, "Content-Type": "application/json" }; }
  function loadLive() {
    var s = session();
    return fetch(base + "/rest/v1/t20_registrations?select=*&order=created_at.asc", { headers: authHeaders(s.token) }).then(function (r) {
      if (r.status === 401 || r.status === 403) { var e = new Error("expired"); e.expired = true; throw e; }
      if (!r.ok) throw new Error("load failed");
      return r.json();
    });
  }
  function saveLive(ref, patch) {
    var s = session();
    var h = authHeaders(s.token); h.Prefer = "return=representation";
    return fetch(base + "/rest/v1/t20_registrations?ref=eq." + encodeURIComponent(ref), { method: "PATCH", headers: h, body: JSON.stringify(patch) }).then(function (r) {
      if (r.status === 401) { var e = new Error("expired"); e.expired = true; throw e; }
      if (!r.ok) throw new Error("save failed");
      return r.json();
    }).then(function (a) { if (!a.length) throw new Error("not allowed"); });
  }

  /* ---------------- data load + render ---------------- */
  function normalise(list) {
    list.sort(function (a, b) { return new Date(a.created_at) - new Date(b.created_at); });
    list.forEach(function (r, i) { r.queue = i + 1; });
    return list;
  }
  function load() {
    var p = MODE === "live" ? loadLive() : loadDemo();
    return p.then(function (list) { rows = normalise(list); render(); }).catch(function (e) {
      if (e && e.expired) { signOut("Your session expired. Please sign in again."); return; }
      $("#result-count").textContent = "Could not load registrations. Check the connection and press Refresh.";
    });
  }

  function view() {
    var q = $("#q").value.trim().toLowerCase(), f = $("#f-status").value, dir = $("#f-sort").value;
    var out = rows.filter(function (r) {
      if (f !== "all" && derived(r) !== f) return false;
      if (!q) return true;
      var hay = [r.ref, r.school_name, r.coach_name, r.principal_name, r.manager_name, r.email, r.coach_email, r.coach_whatsapp, r.manager_phone, r.alternate_phone, r.payment_txn_id, r.school_address].join(" ").toLowerCase();
      return hay.indexOf(q) !== -1 || hay.replace(/\s+/g, "").indexOf(q.replace(/\s+/g, "")) !== -1;
    });
    out.sort(function (a, b) { return dir === "desc" ? b.queue - a.queue : a.queue - b.queue; });
    return out;
  }

  function badge(r) { var d = derived(r); return el("span", { class: "adm-badge " + d, text: STATUS_LABEL[d] }); }
  function tags(r) {
    var f = [];
    if (r.queue > MAX) f.push(el("span", { class: "adm-over", text: "Over " + MAX }));
    if (r.sample) f.push(el("span", { class: "adm-sample", text: "Sample" }));
    return f;
  }

  function render() {
    var counts = { notpaid: 0, submitted: 0, verified: 0, rejected: 0 };
    rows.forEach(function (r) { counts[derived(r)]++; });
    var total = rows.length;
    $("#t-reg").textContent = total; $("#t-max").textContent = MAX; $("#foot-max").textContent = MAX;
    $("#t-left").textContent = Math.max(0, MAX - total);
    $("#t-sub").textContent = counts.submitted + counts.verified + counts.rejected;
    $("#t-notpaid").textContent = counts.notpaid + " not paid yet";
    $("#t-ver").textContent = counts.verified;
    $("#t-pend").textContent = counts.submitted;
    $("#t-rej").textContent = counts.rejected + " rejected";

    var list = view();
    $("#result-count").textContent = list.length + " of " + total + " registrations";
    $("#empty-msg").hidden = list.length > 0;

    var body = $("#reg-body"); body.textContent = "";
    var cards = $("#reg-cards"); cards.textContent = "";
    list.forEach(function (r) {
      var school = el("td", {}, [r.school_name].concat(tags(r)));
      var tr = el("tr", { tabindex: "0", "data-ref": r.ref, "aria-label": "Open details for " + r.school_name }, [
        el("td", { class: "q", text: "#" + r.queue }),
        el("td", { text: fmtTime(r.created_at) }),
        school,
        el("td", {}, [badge(r)]),
        el("td", { text: r.coach_name }),
        el("td", { text: fmtPhone(r.coach_whatsapp) }),
        el("td", { text: r.squad_size }),
        el("td", { text: r.payment_txn_id || "" }),
        el("td", { text: fmtDate(r.payment_date) }),
        el("td", {}, [r.payment_screenshot_url ? linkEl(r.payment_screenshot_url, "Open") : null]),
        el("td", { text: r.email }),
        el("td", { text: r.school_address, title: r.school_address }),
        el("td", { text: r.principal_name }),
        el("td", { text: r.coach_email }),
        el("td", { text: fmtPhone(r.alternate_phone) }),
        el("td", { text: r.manager_name }),
        el("td", { text: fmtPhone(r.manager_phone) }),
        el("td", { text: r.age_category }),
        el("td", { text: yn(r.deposit_ack) }),
        el("td", { text: yn(r.declarations) }),
        el("td", { text: r.ref })
      ]);
      body.appendChild(tr);

      var card = el("button", { type: "button", class: "adm-card", "data-ref": r.ref, style: "border-left-color:" + ({ notpaid: "#9aa7b5", submitted: "#d4a72c", verified: "#1f7a4d", rejected: "#b42318" })[derived(r)] }, [
        el("span", { class: "row1" }, [el("strong", { text: r.school_name }), badge(r)]),
        el("span", { class: "meta" }, [el("span", { class: "q", text: "#" + r.queue }), " · " + fmtTime(r.created_at)].concat(tags(r))),
        el("span", { class: "meta", text: r.coach_name + " · " + fmtPhone(r.coach_whatsapp) }),
        el("span", { class: "meta", text: "Squad " + r.squad_size + (r.payment_txn_id ? " · UTR " + r.payment_txn_id : " · no payment details") })
      ]);
      cards.appendChild(card);
    });
    if (current) fillDrawer(current, true);
  }

  /* ---------------- drawer ---------------- */
  function find(ref) { for (var i = 0; i < rows.length; i++) if (rows[i].ref === ref) return rows[i]; return null; }
  var FIELDS = [
    ["Submitted at", function (r) { return fmtTime(r.created_at); }],
    ["Reference", function (r) { return r.ref; }],
    ["Email", function (r) { return r.email; }],
    ["Name of school", function (r) { return r.school_name; }],
    ["Complete school address", function (r) { return r.school_address; }],
    ["Name of principal", function (r) { return r.principal_name; }],
    ["Name of team coach", function (r) { return r.coach_name; }],
    ["Coach's WhatsApp number", function (r) { return fmtPhone(r.coach_whatsapp); }],
    ["Coach email ID", function (r) { return r.coach_email; }],
    ["Alternate contact number", function (r) { return fmtPhone(r.alternate_phone) || "None"; }],
    ["Team manager name", function (r) { return r.manager_name; }],
    ["Team manager contact number", function (r) { return fmtPhone(r.manager_phone); }],
    ["Age category", function (r) { return r.age_category; }],
    ["Total players in squad", function (r) { return r.squad_size; }],
    ["Payment transaction ID / UTR", function (r) { return r.payment_txn_id || "Not provided"; }],
    ["Date of payment", function (r) { return fmtDate(r.payment_date) || "Not provided"; }],
    ["Payment screenshot (Google Drive link)", function (r) { return r.payment_screenshot_url ? linkEl(r.payment_screenshot_url, "Open screenshot in a new tab") : "Not provided"; }],
    ["Security deposit confirmation (₹5,000 cash)", function (r) { return yn(r.deposit_ack); }],
    ["Mandatory declaration (all 7 agreed)", function (r) { return yn(r.declarations); }],
    ["Review note", function (r) { return r.office_note || "None"; }],
    ["Reviewed at", function (r) { return r.reviewed_at ? fmtTime(r.reviewed_at) : "Not reviewed"; }]
  ];
  function fillDrawer(ref, keepNote) {
    var r = find(ref); if (!r) return;
    $("#drawer-title").textContent = r.school_name;
    $("#drawer-sub").textContent = r.ref + (r.sample ? " · sample data" : "");
    var b = $("#drawer-badge"); b.className = "adm-badge " + derived(r); b.textContent = STATUS_LABEL[derived(r)];
    $("#drawer-queue").textContent = "First-come queue #" + r.queue + (r.queue > MAX ? " (over the " + MAX + "-team limit)" : "");
    var dl = $("#drawer-dl"); dl.textContent = "";
    FIELDS.forEach(function (f) {
      var v = f[1](r);
      dl.appendChild(el("div", {}, [el("dt", { text: f[0] }), el("dd", {}, [typeof v === "object" ? v : document.createTextNode(String(v))])]));
    });
    if (!keepNote) $("#review-note").value = r.office_note || "";
    var hasPay = !!r.payment_txn_id;
    $("#verify-btn").disabled = !hasPay || r.payment_status === "verified";
    $("#reject-btn").disabled = !hasPay || r.payment_status === "rejected";
    $("#reset-btn").disabled = r.payment_status === "pending";
    $("#review-hint").textContent = hasPay ? "Check the UTR and screenshot against the bank statement before verifying." : "No payment details yet: nothing to verify.";
  }
  function openDrawer(ref, trigger) {
    current = ref; lastFocus = trigger || document.activeElement;
    $("#review-saved").textContent = "";
    fillDrawer(ref, false);
    $("#scrim").hidden = false; $("#drawer").hidden = false;
    document.body.classList.add("adm-lock");
    $("#drawer").focus();
  }
  function closeDrawer() {
    current = null;
    $("#scrim").hidden = true; $("#drawer").hidden = true;
    document.body.classList.remove("adm-lock");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function review(status) {
    var r = find(current); if (!r) return;
    var note = $("#review-note").value.trim().slice(0, 500) || null;
    var patch = { payment_status: status, office_note: note, reviewed_at: status === "pending" ? null : new Date().toISOString() };
    var done = function () {
      r.payment_status = patch.payment_status; r.office_note = patch.office_note; r.reviewed_at = patch.reviewed_at;
      render();
      $("#review-saved").textContent = status === "verified" ? "Marked as verified." : status === "rejected" ? "Rejected." : "Reset to pending.";
    };
    if (MODE === "live") {
      saveLive(r.ref, patch).then(done).catch(function (e) {
        if (e && e.expired) { signOut("Your session expired. Please sign in again."); return; }
        $("#review-saved").textContent = "";
        $("#review-hint").textContent = "Could not save. You may not have permission, or the connection failed.";
      });
    } else {
      var rv = readLocal(LOCAL_REVIEWS, "{}");
      rv[r.ref] = { payment_status: patch.payment_status, office_note: patch.office_note, reviewed_at: patch.reviewed_at };
      try { localStorage.setItem(LOCAL_REVIEWS, JSON.stringify(rv)); } catch (e) { /* storage full or blocked */ }
      done();
    }
  }

  /* ---------------- CSV (UTF-8 with BOM, opens in Excel) ---------------- */
  function csvCell(v, forceText) {
    var s = v === null || v === undefined ? "" : String(v);
    if (forceText && /^\d+$/.test(s)) return '="' + s + '"';          // keep long numbers / leading zeros in Excel
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;                           // block spreadsheet formula injection
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function exportCsv() {
    var head = ["Queue #", "Reference", "Submitted at (IST)", "Email", "Name of school", "Complete school address", "Name of principal", "Name of team coach", "Coach WhatsApp", "Coach email", "Alternate contact", "Team manager", "Manager contact", "Age category", "Squad size", "Payment UTR", "Date of payment", "Payment screenshot link", "Security deposit confirmed", "Declarations accepted", "Payment status", "Review note", "Reviewed at (IST)", "Sample data"];
    var lines = [head.map(function (h) { return csvCell(h); }).join(",")];
    view().forEach(function (r) {
      lines.push([r.queue, r.ref, fmtTime(r.created_at), r.email, r.school_name, r.school_address, r.principal_name, r.coach_name, r.coach_whatsapp, r.coach_email, r.alternate_phone, r.manager_name, r.manager_phone, r.age_category, r.squad_size, r.payment_txn_id, r.payment_date, r.payment_screenshot_url, yn(r.deposit_ack), yn(r.declarations), STATUS_LABEL[derived(r)], r.office_note, r.reviewed_at ? fmtTime(r.reviewed_at) : "", r.sample ? "Yes" : "No"]
        .map(function (v, i) { return csvCell(v, i === 15); }).join(","));
    });
    var blob = new Blob(["\uFEFF" + lines.join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" });
    var a = el("a", { href: URL.createObjectURL(blob), download: "t20-registrations-" + new Date().toISOString().slice(0, 10) + ".csv" });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }

  /* ---------------- login / logout ---------------- */
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); }
  function fromHex(h) { var a = new Uint8Array(h.length / 2); for (var i = 0; i < a.length; i++) a[i] = parseInt(h.substr(i * 2, 2), 16); return a; }
  function checkDemo(user, pass) {
    if (!(window.crypto && crypto.subtle)) return Promise.reject(new Error("crypto"));
    var userOk = user.trim().toLowerCase() === String(AC.DEMO_USER || "").toLowerCase();
    return crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveBits"]).then(function (k) {
      return crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: fromHex(AC.DEMO_SALT || ""), iterations: +AC.DEMO_ITERATIONS || 200000 }, k, 256);
    }).then(function (bits) {
      var h = hex(bits), want = String(AC.DEMO_HASH || ""), diff = h.length ^ want.length;
      for (var i = 0; i < h.length; i++) diff |= h.charCodeAt(i) ^ (want.charCodeAt(i) || 0);
      return userOk && diff === 0;
    });
  }
  function loginLive(email, pass) {
    if (!base || !anon) return Promise.reject(new Error("config"));
    return fetch(base + "/auth/v1/token?grant_type=password", { method: "POST", headers: { apikey: anon, "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim(), password: pass }) })
      .then(function (r) { if (!r.ok) throw new Error("bad"); return r.json(); })
      .then(function (a) {
        return fetch(base + "/rest/v1/rpc/is_t20_admin", { method: "POST", headers: authHeaders(a.access_token), body: "{}" })
          .then(function (r) { return r.ok ? r.json() : false; })
          .then(function (ok) {
            if (ok !== true) {
              fetch(base + "/auth/v1/logout", { method: "POST", headers: authHeaders(a.access_token) }).catch(function () {});
              var e = new Error("notadmin"); throw e;
            }
            return { token: a.access_token, exp: Date.now() + (a.expires_in || 3600) * 1000, email: email.trim() };
          });
      });
  }

  var fails = 0, lockUntil = 0;
  function showError(msg) { var e = $("#login-error"); e.textContent = msg; e.hidden = false; }
  function showLogin(msg) {
    $("#app-view").hidden = true; $("#login-view").hidden = false; $("#logout-btn").hidden = true;
    closeDrawerQuiet();
    if (msg) showError(msg);
    $("#login-pass").value = "";
    $("#login-user").focus();
  }
  function closeDrawerQuiet() { current = null; $("#scrim").hidden = true; $("#drawer").hidden = true; document.body.classList.remove("adm-lock"); }
  function showApp(who) {
    $("#login-view").hidden = true; $("#app-view").hidden = false; $("#logout-btn").hidden = false;
    var b = $("#mode-banner");
    if (MODE === "demo") { b.className = "adm-banner"; b.textContent = "Demo mode – sample data. Fictional teams only; decisions are saved in this browser only."; }
    else { b.className = "adm-banner live"; b.textContent = "Live registrations"; }
    $("#who").textContent = who ? "Signed in as " + who : "";
    document.title = "T20 Admin · DPS Varanasi T20 Championship";
    load();
    window.scrollTo(0, 0);
  }
  function signOut(msg) {
    var s = session();
    if (MODE === "live" && s && s.token) fetch(base + "/auth/v1/logout", { method: "POST", headers: authHeaders(s.token) }).catch(function () {});
    sessionStorage.removeItem(SESSION_KEY);
    rows = [];
    showLogin(msg);
  }

  $("#login-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    $("#login-error").hidden = true;
    var user = $("#login-user").value, pass = $("#login-pass").value;
    if (!user.trim() || !pass) { showError(MODE === "live" ? "Enter your email and password." : "Enter the username and password."); return; }
    if (Date.now() < lockUntil) { showError("Too many attempts. Wait a few seconds and try again."); return; }
    var btn = $("#login-btn"); btn.disabled = true; btn.textContent = "Signing in…";
    var p = MODE === "live" ? loginLive(user, pass) : checkDemo(user, pass);
    p.then(function (res) {
      if (!res) throw new Error("bad");
      fails = 0;
      if (MODE === "live") { sessionStorage.setItem(SESSION_KEY, JSON.stringify(res)); showApp(res.email); }
      else { sessionStorage.setItem(SESSION_KEY, JSON.stringify({ demo: true, exp: Date.now() + 8 * 3600 * 1000 })); showApp(AC.DEMO_USER + " (demo)"); }
    }).catch(function (e) {
      fails++; if (fails >= 5) { lockUntil = Date.now() + 15000; fails = 0; }
      if (e && e.message === "notadmin") showError("This account is not allowed to use the T20 admin dashboard.");
      else if (e && e.message === "config") showError("Live mode is not configured on this site yet.");
      else if (e && e.message === "crypto") showError("This browser cannot check the demo login here. Open the page over https.");
      else showError(MODE === "live" ? "Incorrect email or password." : "Incorrect username or password.");
    }).then(function () { btn.disabled = false; btn.textContent = "Sign in"; $("#login-pass").value = ""; });
  });
  $("#pass-toggle").addEventListener("click", function () {
    var i = $("#login-pass"), show = i.type === "password";
    i.type = show ? "text" : "password"; this.textContent = show ? "Hide" : "Show"; this.setAttribute("aria-pressed", String(show)); this.setAttribute("aria-label", show ? "Hide password" : "Show password");
  });
  $("#logout-btn").addEventListener("click", function () { signOut(); });

  /* ---------------- wiring ---------------- */
  var t; $("#q").addEventListener("input", function () { clearTimeout(t); t = setTimeout(render, 120); });
  $("#f-status").addEventListener("change", render);
  $("#f-sort").addEventListener("change", render);
  $("#refresh-btn").addEventListener("click", load);
  $("#csv-btn").addEventListener("click", exportCsv);
  $("#reg-body").addEventListener("click", function (e) { if (e.target.closest("a")) return; var tr = e.target.closest("tr"); if (tr) openDrawer(tr.getAttribute("data-ref"), tr); });
  $("#reg-body").addEventListener("keydown", function (e) { if ((e.key === "Enter" || e.key === " ") && e.target.tagName === "TR") { e.preventDefault(); openDrawer(e.target.getAttribute("data-ref"), e.target); } });
  $("#reg-cards").addEventListener("click", function (e) { var c = e.target.closest(".adm-card"); if (c) openDrawer(c.getAttribute("data-ref"), c); });
  $("#drawer-close").addEventListener("click", closeDrawer);
  $("#scrim").addEventListener("click", closeDrawer);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !$("#drawer").hidden) { closeDrawer(); return; }
    if (e.key === "Tab" && !$("#drawer").hidden) {   // keep focus inside the drawer
      var f = Array.prototype.slice.call($("#drawer").querySelectorAll("a[href], button:not([disabled]), textarea, input, select")).filter(function (n) { return n.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === $("#drawer"))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  $("#verify-btn").addEventListener("click", function () { review("verified"); });
  $("#reject-btn").addEventListener("click", function () { review("rejected"); });
  $("#reset-btn").addEventListener("click", function () { review("pending"); });

  /* ---------------- start ---------------- */
  if (MODE === "live") {
    $("#login-user-label").textContent = "Email";
    $("#login-user").setAttribute("type", "email");
    $("#login-mode-note").textContent = "Sign in with your T20 admin account.";
  } else {
    $("#login-mode-note").appendChild(el("span", { class: "adm-pill", text: "Demo mode – sample data" }));
    $("#login-mode-note").appendChild(document.createTextNode("Sample teams only. Use the demo login shared by the IT team."));
  }
  var s0 = session();
  if (s0 && s0.exp > Date.now() && ((MODE === "live" && s0.token) || (MODE === "demo" && s0.demo))) showApp(MODE === "live" ? s0.email : AC.DEMO_USER + " (demo)");
  else { sessionStorage.removeItem(SESSION_KEY); showLogin(); }
})();
