/* Countdown to the start of the programme for the public show page. No libraries; reads the target time from data-target. */
(function () {
  "use strict";
  var el = document.querySelector(".countdown");
  if (!el) return;
  var target = Date.parse(el.getAttribute("data-target") || "");
  if (isNaN(target)) return;
  var parts = {};
  ["d", "h", "m", "s"].forEach(function (k) { parts[k] = el.querySelector('[data-cd="' + k + '"]'); });
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function tick() {
    var left = Math.max(0, target - Date.now());
    var s = Math.floor(left / 1000);
    var d = Math.floor(s / 86400); s -= d * 86400;
    var h = Math.floor(s / 3600); s -= h * 3600;
    var m = Math.floor(s / 60); s -= m * 60;
    parts.d.textContent = d > 99 ? String(d) : pad(d);
    parts.h.textContent = pad(h);
    parts.m.textContent = pad(m);
    parts.s.textContent = pad(s);
    el.setAttribute("aria-label", "Countdown to the start of the programme: " + d + " days, " + h + " hours, " + m + " minutes");
    if (left > 0) setTimeout(tick, 1000 - (Date.now() % 1000));
  }
  tick();
})();
