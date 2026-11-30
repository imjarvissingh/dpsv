(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  document.getElementById("year").textContent = new Date().getFullYear();

  // Already signed in: go straight to the dashboard.
  window.PortalReady.then(function () { return PortalAPI.init(); }).then(function (s) {
    if (s) location.replace("dashboard.html");
  }, function (e) { showError(e.message); });
  function showError(msg) { var el = document.getElementById("login-error"); el.textContent = msg; el.hidden = false; }
  if (window.PortalMode === "live") {
    var hint = document.querySelector(".demo-hint"); if (hint) hint.hidden = true;
    document.querySelectorAll(".demo-banner").forEach(function (b) { b.hidden = true; });
  }

  /* ----- Highlights slider ----- */
  var slides = Array.prototype.slice.call(document.querySelectorAll(".slide"));
  var dots = $("#dots");
  var current = 0, timer = null;
  slides.forEach(function (s, i) {
    var b = document.createElement("button");
    b.type = "button"; b.setAttribute("role", "tab");
    b.setAttribute("aria-label", "Highlight " + (i + 1));
    b.setAttribute("aria-selected", i === 0 ? "true" : "false");
    b.addEventListener("click", function () { show(i); restart(); });
    dots.appendChild(b);
  });
  function show(i) {
    current = (i + slides.length) % slides.length;
    slides.forEach(function (s, j) { s.classList.toggle("is-active", j === current); s.setAttribute("aria-hidden", j === current ? "false" : "true"); });
    Array.prototype.forEach.call(dots.children, function (d, j) { d.setAttribute("aria-selected", j === current ? "true" : "false"); });
  }
  function restart() {
    clearInterval(timer);
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) timer = setInterval(function () { show(current + 1); }, 6000);
  }
  show(0); restart();

  /* ----- Role tabs ----- */
  var role = "parent";
  var placeholders = { parent: "e.g. DPSV1001", student: "e.g. S-24017", staff: "e.g. T-0042" };
  document.querySelectorAll(".role-tabs button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      role = btn.getAttribute("data-role");
      document.querySelectorAll(".role-tabs button").forEach(function (b) { b.setAttribute("aria-selected", b === btn ? "true" : "false"); });
      $("#user-id").placeholder = placeholders[role];
      if ($("#demo-id")) $("#demo-id").textContent = placeholders[role].replace("e.g. ", "");
      $("#login-error").hidden = true;
    });
  });

  // Links like index.html#staff open the matching tab.
  function tabFromHash() {
    var wanted = location.hash.slice(1);
    if (Object.prototype.hasOwnProperty.call(placeholders, wanted)) document.querySelector('.role-tabs [data-role="' + wanted + '"]').click();
  }
  tabFromHash();
  window.addEventListener("hashchange", tabFromHash);

  /* ----- Show / hide password ----- */
  var toggle = $(".toggle-pass");
  toggle.addEventListener("click", function () {
    var input = $("#password");
    var showing = input.type === "text";
    input.type = showing ? "password" : "text";
    toggle.textContent = showing ? "Show" : "Hide";
    toggle.setAttribute("aria-pressed", String(!showing));
  });

  /* ----- Forgot password ----- */
  $("#forgot-link").addEventListener("click", function (e) { e.preventDefault(); $("#forgot-info").hidden = false; });

  /* ----- Sign in ----- */
  $("#login-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var err = $("#login-error");
    var id = $("#user-id").value.trim(), pw = $("#password").value;
    if (!id || !pw) { err.textContent = "Enter your User ID and password."; err.hidden = false; (!id ? $("#user-id") : $("#password")).focus(); return; }
    var btn = $("#login-btn");
    btn.disabled = true; btn.textContent = "Signing in…"; err.hidden = true;
    var remember = $("#login-form").elements.remember.checked;
    window.PortalReady.then(function () { return PortalAPI.login(id, pw, role, remember); }).catch(function (e) { return { ok: false, error: e.message }; }).then(function (res) {
      if (res.ok) { location.href = "dashboard.html"; return; }
      err.textContent = res.error; err.hidden = false;
      btn.disabled = false; btn.textContent = "Sign in";
      $("#password").select();
    });
  });

  /* ----- Install prompt (shows on phones, once per visit) ----- */
  var deferred = null;
  var dismissed = false;
  try { dismissed = localStorage.getItem("dpsv.install.dismissed") === "1"; } catch (e) {}
  // Only offer Install when the browser has an install prompt ready.
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); deferred = e;
    if (!dismissed && window.matchMedia("(max-width: 900px)").matches) $("#install-bar").hidden = false;
  });
  function hideInstall() {
    $("#install-bar").hidden = true;
    try { localStorage.setItem("dpsv.install.dismissed", "1"); } catch (e) {}
  }
  $("#install-later").addEventListener("click", hideInstall);
  $("#install-now").addEventListener("click", function () {
    if (deferred) { deferred.prompt(); deferred = null; }
    hideInstall();
  });
})();
