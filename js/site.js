(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  $("#y").textContent = new Date().getFullYear();

  function esc(v) {
    return String(v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }
  var M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  /* Mobile menu */
  var toggle = $(".nav-toggle"), nav = $("#site-nav");
  toggle.addEventListener("click", function () {
    var open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  nav.addEventListener("click", function (e) { if (e.target.tagName === "A") { nav.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); } });

  /* News comes from js/site-content.js (kept separate from the portal). */
  Promise.resolve(window.SITE_NEWS || []).then(function (list) {
    $("#news-list").innerHTML = list.slice(0, 4).map(function (n) {
      var p = n.date.split("-");
      return '<article><span class="badge badge-info" style="align-self:flex-start">' + esc(n.tag) + '</span><time datetime="' + n.date + '">' + +p[2] + " " + M[+p[1] - 1] + " " + p[0] + "</time><h3>" + esc(n.title) + "</h3><p>" + esc(n.body) + "</p></article>";
    }).join("");
    $("#hero-events").innerHTML = list.slice(0, 3).map(function (n) {
      var p = n.date.split("-");
      return '<li><div class="date-chip"><b>' + +p[2] + "</b>" + M[+p[1] - 1] + "</div><div><b>" + esc(n.title) + "</b>" + esc(n.tag) + "</div></li>";
    }).join("");
  });

  /* Admission enquiry (client-side check; send to the school's backend or email service when live). */
  var form = $("#enquiry");
  function setErr(id, msg) {
    var input = document.getElementById(id);
    var f = input.closest(".field");
    var e = f.querySelector(".err");
    if (!msg) {
      f.classList.remove("invalid"); if (e) e.remove();
      input.removeAttribute("aria-invalid"); input.removeAttribute("aria-describedby");
      return true;
    }
    f.classList.add("invalid");
    if (!e) { e = document.createElement("div"); e.className = "err"; e.id = id + "-err"; f.appendChild(e); }
    input.setAttribute("aria-invalid", "true"); input.setAttribute("aria-describedby", e.id);
    e.textContent = msg;
    return false;
  }
  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var ok = true;
    ok = setErr("e-child", $("#e-child").value.trim() ? "" : "Enter your child's name.") && ok;
    ok = setErr("e-class", $("#e-class").value ? "" : "Choose a class.") && ok;
    ok = setErr("e-parent", $("#e-parent").value.trim() ? "" : "Enter your name.") && ok;
    var phone = $("#e-phone").value.replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
    ok = setErr("e-phone", /^[6-9]\d{9}$/.test(phone) ? "" : "Enter a 10-digit Indian mobile number.") && ok;
    var email = $("#e-email").value.trim();
    ok = setErr("e-email", !email || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? "" : "That email doesn't look right.") && ok;
    if (!ok) { var first = form.querySelector(".invalid input, .invalid select"); if (first) first.focus(); return; }
    if ($("#e-company") && $("#e-company").value) { return; } // honeypot
    var done = $("#e-done");
    var btn = form.querySelector('[type="submit"]');
    var payload = {
      child_name: $("#e-child").value.trim(),
      class_applying: $("#e-class").value,
      parent_name: $("#e-parent").value.trim(),
      phone: phone,
      email: email || null,
      message: ($("#e-msg").value.trim() || null)
    };
    function finish(msg, okSend) {
      done.className = "alert " + (okSend ? "alert-info" : "alert-error");
      done.textContent = msg;
      done.hidden = false;
      if (btn) { btn.disabled = false; btn.textContent = "Send enquiry"; }
      if (okSend) form.reset();
    }
    if (btn) { btn.disabled = true; btn.textContent = "Sending…"; }
    done.hidden = true;
    var cfg = window.DPSV_CONFIG || {};
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) {
      finish("Thank you. This preview is not connected to the school office, so the enquiry was not stored. Please call +91 89295 91954, or try again once the site is live.", false);
      done.className = "alert alert-info";
      done.hidden = false;
      if (btn) { btn.disabled = false; btn.textContent = "Send enquiry"; }
      return;
    }
    fetch(cfg.supabaseUrl.replace(/\/$/, "") + "/rest/v1/enquiries", {
      method: "POST",
      headers: {
        apikey: cfg.supabaseAnonKey,
        Authorization: "Bearer " + cfg.supabaseAnonKey,
        "Content-Type": "application/json",
        Prefer: "return=minimal"
      },
      body: JSON.stringify(payload)
    }).then(function (r) {
      if (!r.ok) return r.text().then(function (b) { throw new Error(b || r.statusText); });
      finish("Thank you. We have received your enquiry for " + payload.child_name + " (Class " + payload.class_applying + "). The school office will be in touch.", true);
    }).catch(function () {
      finish("We could not send the enquiry just now. Please call +91 89295 91954 and try again later.", false);
    });
  });
})();
