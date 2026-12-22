/* PREVIEW ONLY. Never on the live site: this branch commit is not merged.
   Stands in for the show database with an empty made-up hall, kept in this browser. Applies the same rows, prices and seat rules. */
(function () {
  "use strict";
  var URL0 = "https://preview.invalid", KEY = "show_preview_bookings_v1", PRICE = { diamond: 999, gold: 599 };
  window.SHOW_BACKEND = { supabaseUrl: URL0, supabaseAnonKey: "preview", seats: true };
  var cfg = window.SHOW_CONFIG; if (cfg) cfg.PAYMENT_URL = "";   // nobody can pay from a preview
  function all() { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; } }
  function put(a) { localStorage.setItem(KEY, JSON.stringify(a)); }
  function hall() {
    var lo = { 1: 7, 2: 4, 3: 3, 4: 2, 11: 8, 12: 8 }, hi = { 1: 34, 2: 37, 3: 38, 4: 39, 11: 33, 12: 33 }, out = [], held = {};
    all().forEach(function (b) { if (b.payment_status !== "rejected") b.seat_codes.forEach(function (c) { held[c] = b.payment_status === "verified" ? "booked" : "held"; }); });
    for (var n = 1; n <= 31; n++) {
      var label = n <= 26 ? String.fromCharCode(64 + n) : "A" + String.fromCharCode(64 + n - 26);
      for (var s = hi[n] || 40; s >= (lo[n] || 1); s--) out.push({ code: label + s, row_label: label, row_order: n, seat_number: s, tier: n === 1 ? "guest" : n <= 10 ? "diamond" : "gold",
        block_no: n <= 10 ? (s >= 28 ? 1 : s >= 14 ? 2 : 3) : (s >= 34 ? 1 : s >= 21 ? 2 : s >= 8 ? 3 : 4), state: n === 1 ? "reserved" : held[label + s] || "available" });
    }
    return out;
  }
  function reply(body, status) { return Promise.resolve(new Response(status === 201 ? null : JSON.stringify(body), { status: status || 200, headers: { "Content-Type": "application/json" } })); }
  function fail(m) { return reply({ message: m }, 400); }
  var real = window.fetch.bind(window);
  window.fetch = function (u, o) {
    u = String(u && u.url || u); if (u.indexOf(URL0) !== 0) return real(u, o);
    var p = u.slice(URL0.length), q = new URLSearchParams(p.split("?")[1] || ""), b = o && o.body ? JSON.parse(o.body) : {}, list = all(), me;
    p = p.split("?")[0];
    if (p === "/rest/v1/rpc/show_availability") return reply(hall().slice(+q.get("offset"), +q.get("offset") + (+q.get("limit") || 500)));
    if (p === "/rest/v1/show_events" || p === "/rest/v1/rpc/show_save_draft" || p === "/rest/v1/rpc/show_forget_draft") return reply(null);
    if (p === "/rest/v1/show_bookings" && o && o.method === "POST") {
      var seats = {}; hall().forEach(function (s) { seats[s.code] = s; });
      if (!PRICE[b.tier] || b.amount !== PRICE[b.tier] * b.quantity) return fail("new row violates check constraint show_amount_matches");
      if (b.seat_codes.length !== b.quantity || b.seat_codes.some(function (c) { return !seats[c] || seats[c].tier !== b.tier || seats[c].state !== "available"; })) return fail("seats_unavailable");
      list.push(Object.assign({}, b, { payment_status: "pending", price_tier: null, created_at: new Date().toISOString() })); put(list); return reply(null, 201);
    }
    me = list.filter(function (x) { return x.ref === b.p_ref; })[0];
    if (p === "/rest/v1/rpc/show_open_checkout") return me ? reply(true) : fail("booking_not_found");
    if (p === "/rest/v1/rpc/show_booking_state") return reply(me ? { payment_submitted: !!me.payment_utr, payment_status: me.payment_status } : null);
    if (p === "/rest/v1/rpc/show_submit_payment") { if (!me) return fail("booking not found"); me.payment_utr = b.p_utr; me.payment_date = b.p_date; me.payment_screenshot_url = b.p_url; me.payment_submitted_at = new Date().toISOString(); put(list); return reply("submitted"); }
    if (p === "/rest/v1/show_bookings") return reply([
      { ref: "SHW-SAMPL2", tier: "gold", price_tier: "silver", quantity: 3, amount: 1197, seat_codes: ["L14", "U20", "U19"], buyer_name: "Sample, booked before the change", buyer_phone: "9000000001", payment_status: "pending", created_at: "2026-12-11T13:03:52Z" },
      { ref: "SHW-SAMPL3", tier: "diamond", price_tier: null, quantity: 2, amount: 1998, seat_codes: ["G20", "G21"], buyer_name: "Sample, Diamond", buyer_phone: "9000000002", payment_status: "verified", payment_utr: "SAMPLE000001", payment_date: "2026-12-22", payment_submitted_at: "2026-12-22T10:00:00Z", reviewed_at: "2026-12-22T11:00:00Z", created_at: "2026-12-22T09:55:00Z" },
      { ref: "SHW-SAMPL4", tier: "gold", price_tier: null, quantity: 1, amount: 599, seat_codes: ["M20"], buyer_name: "Sample, Gold", buyer_phone: "9000000003", payment_status: "pending", payment_utr: "SAMPLE000002", payment_date: "2026-12-22", payment_submitted_at: "2026-12-22T10:00:00Z", created_at: "2026-12-22T09:58:00Z" }].concat(list));
    if (p === "/rest/v1/show_drafts") return reply([{ session_id: "s", last_step: 2, last_screen: "details", data: { tier: "diamond", quantity: "2", buyer_name: "Sample draft" }, updated_at: new Date().toISOString(), created_at: new Date().toISOString() }]);
    return reply([]);
  };
  if (/\/admin\//.test(location.pathname)) sessionStorage.setItem("show_admin_session", JSON.stringify({ token: "preview", email: "preview (made-up bookings)", exp: Date.now() + 36e5 }));
  document.addEventListener("DOMContentLoaded", function () {
    var d = document.createElement("p"); d.textContent = "Preview with a made-up empty hall. Nothing is booked, saved or paid here.";
    d.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:99;margin:0;max-width:70vw;padding:6px 10px;border-radius:8px;background:#b00020;color:#fff;font:600 12px/1.35 system-ui;pointer-events:none"; document.body.appendChild(d);
  });
})();
