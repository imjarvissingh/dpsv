(function () {
  "use strict";

  window.PortalReady.then(function () { return PortalAPI.init(); }).then(start, function (e) {
    document.getElementById("view").innerHTML = '<div class="card"><div class="alert alert-error" role="alert"></div></div>';
    document.querySelector("#view .alert").textContent = e.message;
  });

  function start(session) {
  if (!session) { location.replace("index.html"); return; }
  var LIVE = PortalAPI.mode === "live";
  if (LIVE) document.querySelectorAll(".demo-banner").forEach(function (b) { b.hidden = true; });

  var $ = function (s, root) { return (root || document).querySelector(s); };
  var $$ = function (s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); };
  var view = $("#view");

  /* ---------- helpers ---------- */
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function fmtDate(iso) { if (!iso) return ""; var p = iso.split("-"); return +p[2] + " " + MONTHS[+p[1] - 1] + " " + p[0]; }
  function chip(iso) { var p = iso.split("-"); return '<div class="date-chip"><b>' + +p[2] + "</b>" + MONTHS[+p[1] - 1] + "</div>"; }
  function inr(n) { return "₹" + Number(n).toLocaleString("en-IN"); }
  function pct(a, b) { return b ? Math.round((a / b) * 1000) / 10 : 0; }
  function initials(name) { return name.replace(/^(Mr|Mrs|Ms|Dr)\.?\s+/i, "").split(/\s+/).map(function (w) { return w[0]; }).slice(0, 2).join("").toUpperCase(); }
  function badge(text, kind) { return '<span class="badge badge-' + kind + '">' + esc(text) + "</span>"; }
  function toast(msg) {
    var t = $("#toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toast.timer); toast.timer = setTimeout(function () { t.hidden = true; }, 2800);
  }
  // Each route() bumps routeGen. laterFor(gen) binds events only if that route is still current.
  // Capture gen at the start of a view, not when later() is called — a late response can otherwise
  // bind the previous page's handlers onto the page that is now on screen.
  var routeGen = 0;
  function laterFor(g) {
    return function (fn) { setTimeout(function () { if (g === routeGen) fn(); }); };
  }
  function loading() { view.innerHTML = '<div class="card"><p class="empty">Loading…</p></div>'; }
  function card(title, body, link) {
    return '<section class="card"><div class="card-head"><h2>' + title + "</h2>" + (link || "") + "</div>" + body + "</section>";
  }

  /* ---------- menus ---------- */
  var PARENT_NAV = [
    ["overview", "Overview", "home"], ["attendance", "Attendance", "calendar"], ["homework", "Homework", "book"],
    ["fees", "Fees", "wallet"], ["results", "Results", "award"], ["timetable", "Timetable", "clock"],
    ["notices", "Notice board", "bell"], ["profile", "Student profile", "user"]
  ];
  var STAFF_NAV = [
    ["overview", "Overview", "home"], ["students", "Students", "user"], ["attendance", "Mark attendance", "calendar"]
  ];
  if (session.canAdmin) STAFF_NAV.push(["fees", "Fee collection", "wallet"]);
  STAFF_NAV.push(["results", "Marks entry", "award"], ["notices", "Notices", "bell"], ["staff", "Staff & leave", "shield"]);
  var isStaff = session.role === "staff";
  var NAV = isStaff ? STAFF_NAV : PARENT_NAV;
  $("#role-label").textContent = isStaff ? "Staff ERP" : session.role === "student" ? "Student portal" : "Parent portal";
  $("#nav").innerHTML = NAV.map(function (n) { return '<a href="#' + n[0] + '">' + Icon(n[2]) + n[1] + "</a>"; }).join("");

  // Mobile menu
  var sidebar = $("#sidebar"), menuBtn = $("#menu-btn");
  var mobileMq = window.matchMedia("(max-width: 860px)");
  // On phones the closed sidebar sits off-screen, so take it out of the tab order.
  function syncNav() { sidebar.inert = mobileMq.matches && !sidebar.classList.contains("open"); }
  if (mobileMq.addEventListener) mobileMq.addEventListener("change", syncNav);
  syncNav();
  menuBtn.addEventListener("click", function () {
    var open = sidebar.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", String(open));
    syncNav();
  });
  $("#nav").addEventListener("click", function () {
    var hadFocus = sidebar.contains(document.activeElement);
    sidebar.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); syncNav();
    if (hadFocus && mobileMq.matches) menuBtn.focus();
  });

  $("#logout").addEventListener("click", function () { PortalAPI.logout().then(function () { location.replace("index.html"); }); });

  /* ---------- parent / student ---------- */
  var children = [], child = null;
  var pendingPays = {};
  function setTitle(t, sub) { $("#page-title").textContent = t; $("#page-sub").textContent = sub || ""; document.title = t + " · DPS Varanasi Portal"; }

  function renderSwitcher() {
    var sw = $("#switcher");
    if (isStaff) {
      sw.innerHTML = '<div class="avatar" aria-hidden="true">' + esc(initials(session.name)) + "</div><div><strong>" + esc(session.name) + '</strong><div class="sub">' + esc(session.userId) + "</div></div>";
      return;
    }
    if (children.length < 2) {
      sw.innerHTML = '<div class="avatar" aria-hidden="true">' + esc(initials(child.name)) + "</div><div><strong>" + esc(child.name) + '</strong><div class="sub">Class ' + esc(child.className + "-" + child.section) + "</div></div>";
      return;
    }
    sw.innerHTML = '<div class="avatar" aria-hidden="true">' + esc(initials(child.name)) + '</div><label class="visually-hidden" for="child-select">Choose child</label><select id="child-select">' +
      children.map(function (c) { return '<option value="' + c.id + '"' + (c.id === child.id ? " selected" : "") + ">" + esc(c.name) + " · " + esc(c.className + "-" + c.section) + "</option>"; }).join("") + "</select>";
    $("#child-select").addEventListener("change", function (e) {
      child = children.filter(function (c) { return c.id === e.target.value; })[0];
      renderSwitcher(); route();
    });
  }

  var parentViews = {
    overview: function () {
      setTitle("Welcome, " + session.name, "Here is today's summary for " + child.name + ".");
      return PortalAPI.notices().then(function (notices) {
        var a = child.attendance, p = pct(a.present, a.total);
        var pending = child.homework.filter(function (h) { return h.status === "pending"; });
        var due = child.fees.filter(function (f) { return !f.paid; });
        var nextDue = due[0];
        var latest = child.results[0];
        var avg = 0;
        if (latest && latest.subjects.length) {
          var tot = latest.subjects.reduce(function (s, x) { return s + x[1]; }, 0);
          avg = pct(tot, (latest.outOf || 100) * latest.subjects.length);
        }
        var stats =
          '<div class="grid grid-4">' +
          '<div class="card stat"><div class="label">Attendance</div><div class="value">' + p + '%</div><div class="meta">' + a.present + " of " + a.total + ' days</div><div class="bar"><span style="width:' + p + '%"></span></div></div>' +
          '<div class="card stat"><div class="label">Homework pending</div><div class="value">' + pending.length + '</div><div class="meta">' + (pending[0] ? "Next due " + fmtDate(pending[0].due) : "All caught up") + "</div></div>" +
          '<div class="card stat"><div class="label">Fees due</div><div class="value">' + (nextDue ? inr(nextDue.amount) : "Nil") + '</div><div class="meta">' + (nextDue ? nextDue.term : "No dues") + "</div></div>" +
          '<div class="card stat"><div class="label">' + (latest ? esc(latest.exam) : "Results") + '</div><div class="value">' + avg + '%</div><div class="meta">Average across subjects</div></div>' +
          "</div>";
        var hw = pending.length ? '<ul class="list">' + pending.map(function (h) {
          return "<li>" + chip(h.due) + '<div class="grow"><div class="title">' + esc(h.subject) + '</div><div class="muted">' + esc(h.title) + "</div></div></li>";
        }).join("") + "</ul>" : '<p class="empty">No pending homework.</p>';
        var nb = '<ul class="list">' + notices.slice(0, 3).map(function (n) {
          return "<li>" + chip(n.date) + '<div class="grow"><div class="title">' + esc(n.title) + '</div><div class="muted">' + esc(n.body) + "</div></div>" + badge(n.tag, "info") + "</li>";
        }).join("") + "</ul>";
        return stats + '<div class="grid grid-2" style="margin-top:16px">' +
          card("Homework due", hw, '<a href="#homework">View all</a>') +
          card("Latest notices", nb, '<a href="#notices">Notice board</a>') + "</div>";
      });
    },
    attendance: function () {
      setTitle("Attendance", child.name + " · " + child.month.label);
      var a = child.attendance, m = child.month;
      var counts = { P: 0, A: 0, L: 0, H: 0 };
      var cells = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(function (d) { return '<div class="dow">' + d + "</div>"; }).join("");
      for (var i = 0; i < m.startDow; i++) cells += "<div></div>";
      m.days.split("").forEach(function (s, i) {
        counts[s]++;
        var label = { P: "Present", A: "Absent", L: "Late", H: "Holiday", N: "Not marked" }[s];
        cells += '<div class="day ' + s + '" title="' + label + '" aria-label="' + (i + 1) + ": " + label + '">' + (i + 1) + "</div>";
      });
      var legend = '<div class="legend"><span><i style="background:var(--success-soft)"></i>Present ' + counts.P + '</span><span><i style="background:var(--danger-soft)"></i>Absent ' + counts.A + '</span><span><i style="background:var(--warning-soft)"></i>Late ' + counts.L + '</span><span><i style="background:var(--surface-alt)"></i>Holiday / Sunday ' + counts.H + "</span></div>";
      return Promise.resolve('<div class="grid grid-2">' +
        card(esc(m.label), '<div class="calendar">' + cells + "</div>" + legend) +
        card("This session", '<div class="stat"><div class="value">' + pct(a.present, a.total) + '%</div><div class="meta">' + a.present + " days present out of " + a.total + ' working days</div><div class="bar"><span style="width:' + pct(a.present, a.total) + '%"></span></div></div><p class="muted" style="margin-top:16px">CBSE requires at least 75% attendance to sit the board exams. Leave applications go to the class teacher, ' + esc(child.classTeacher) + ".</p>") +
        "</div>");
    },
    homework: function () {
      setTitle("Homework", child.name + " · Class " + child.className + "-" + child.section);
      var kinds = { pending: "warning", submitted: "info", checked: "success" };
      var rows = child.homework.map(function (h) {
        return "<tr><td>" + esc(h.subject) + "</td><td style=\"white-space:normal\">" + esc(h.title) + "</td><td>" + fmtDate(h.due) + "</td><td>" + badge(h.status[0].toUpperCase() + h.status.slice(1), kinds[h.status]) + "</td></tr>";
      }).join("");
      return Promise.resolve(card("Assignments", '<div class="table-wrap"><table><thead><tr><th>Subject</th><th>Work</th><th>Due</th><th>Status</th></tr></thead><tbody>' + rows + "</tbody></table></div>"));
    },
    fees: function () {
      setTitle("Fees", child.name + " · Session 2026–27");
      var now = PortalAPI.today();
      var total = child.fees.reduce(function (s, f) { return s + f.amount; }, 0);
      var paid = child.fees.filter(function (f) { return f.paid; }).reduce(function (s, f) { return s + f.amount; }, 0);
      var rows = child.fees.map(function (f) {
        var st = f.paid ? badge("Paid " + fmtDate(f.paid), "success") : f.due < now ? badge("Overdue", "danger") : badge("Upcoming", "warning");
        var paymentsOn = LIVE && window.DPSV_CONFIG && DPSV_CONFIG.payments && DPSV_CONFIG.payments.enabled;
        var act;
        if (f.paid) act = '<span class="muted">' + esc(f.receipt || "") + "</span>";
        else if (!LIVE) act = '<button class="btn btn-primary" style="min-height:34px;padding:0 12px;font-size:14px" data-pay="' + esc(f.term) + '">Pay now</button>';
        else if (paymentsOn && f.id && pendingPays[f.id]) act = '<span class="muted">Confirming payment…</span>';
        else if (paymentsOn && f.id) act = '<button class="btn btn-primary" style="min-height:34px;padding:0 12px;font-size:14px" data-pay-id="' + esc(f.id) + '">Pay online</button>';
        else act = '<span class="muted">Pay at the school office</span>';
        return "<tr><td>" + esc(f.term) + '</td><td class="num">' + inr(f.amount) + "</td><td>" + fmtDate(f.due) + "</td><td>" + st + "</td><td>" + act + "</td></tr>";
      }).join("");
      var note = !LIVE
        ? "Demo only: \"Pay now\" marks the instalment paid in this browser."
        : (window.DPSV_CONFIG && DPSV_CONFIG.payments && DPSV_CONFIG.payments.enabled)
          ? "Pay online here. The receipt appears once the payment is confirmed. You can also pay at the school office."
          : "Online payments are not configured yet. Please pay this instalment at the school office. Receipts for counter payments appear here once the accounts office records them.";
      return Promise.resolve('<div class="grid grid-4" style="margin-bottom:16px">' +
        '<div class="card stat"><div class="label">Annual fee</div><div class="value">' + inr(total) + "</div></div>" +
        '<div class="card stat"><div class="label">Paid</div><div class="value">' + inr(paid) + "</div></div>" +
        '<div class="card stat"><div class="label">Balance</div><div class="value">' + inr(total - paid) + "</div></div>" +
        '<div class="card stat"><div class="label">Transport</div><div class="value" style="font-size:16px">' + esc(child.transport) + "</div></div></div>" +
        card("Instalments", '<div class="table-wrap"><table><thead><tr><th>Term</th><th class="num">Amount</th><th>Due date</th><th>Status</th><th>Receipt</th></tr></thead><tbody>' + rows + '</tbody></table></div><p class="muted" style="margin-top:12px;font-size:14px">' + note + "</p>"));
    },
    results: function () {
      setTitle("Results", child.name);
      return Promise.resolve(child.results.map(function (r) {
        var out = r.outOf || 100;
        var rows = r.subjects.map(function (s) {
          var p = pct(s[1], out);
          var g = p >= 91 ? "A1" : p >= 81 ? "A2" : p >= 71 ? "B1" : p >= 61 ? "B2" : p >= 51 ? "C1" : p >= 41 ? "C2" : p >= 33 ? "D" : "E";
          return "<tr><td>" + esc(s[0]) + '</td><td class="num">' + s[1] + " / " + out + "</td><td>" + g + '</td><td style="min-width:120px"><div class="bar"><span style="width:' + p + '%"></span></div></td></tr>';
        }).join("");
        var tot = r.subjects.reduce(function (a, s) { return a + s[1]; }, 0);
        return card(esc(r.exam), '<div class="table-wrap"><table><thead><tr><th>Subject</th><th class="num">Marks</th><th>Grade</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div><p style="margin-top:12px"><strong>Total ' + tot + " / " + out * r.subjects.length + "</strong> · " + pct(tot, out * r.subjects.length) + "%</p>");
      }).join('<div style="height:16px"></div>'));
    },
    timetable: function () {
      setTitle("Timetable", "Class " + child.className + "-" + child.section);
      var head = "<tr><th>Day</th>" + [1, 2, 3, 4, 5, 6].map(function (p) { return "<th>Period " + p + "</th>"; }).join("") + "</tr>";
      var rows = child.timetable.map(function (r) { return "<tr><th>" + r[0] + "</th>" + r.slice(1).map(function (c) { return "<td>" + (esc(c) || "—") + "</td>"; }).join("") + "</tr>"; }).join("");
      return Promise.resolve(card("Weekly timetable", '<div class="table-wrap"><table><thead>' + head + "</thead><tbody>" + rows + "</tbody></table></div>"));
    },
    notices: noticeBoard,
    profile: function () {
      setTitle("Student profile", child.name);
      var f = [["Name", child.name], ["Admission no.", child.admissionNo], ["Class", child.className + "-" + child.section], ["Roll no.", child.roll], ["Date of birth", child.dob], ["House", child.house], ["Class teacher", child.classTeacher], ["Blood group", child.bloodGroup], ["Transport", child.transport]];
      return Promise.resolve(card("Details", '<dl class="profile">' + f.map(function (x) { return "<div><dt>" + x[0] + "</dt><dd>" + esc(x[1]) + "</dd></div>"; }).join("") + '</dl><p class="muted" style="margin-top:16px;font-size:14px">To correct any detail, contact the school office.</p>'));
    }
  };

  function noticeBoard() {
    setTitle("Notice board", "Circulars and announcements");
    return PortalAPI.notices().then(function (notices) {
      return card("All notices", '<ul class="list">' + notices.map(function (n) {
        return "<li>" + chip(n.date) + '<div class="grow"><div class="title">' + esc(n.title) + '</div><div class="muted">' + esc(n.body) + "</div></div>" + badge(n.tag, "info") +
          (isStaff && LIVE && n.isPublic === false ? " " + badge("Portal only", "warning") : "") +
          (isStaff && LIVE && session.canAdmin && n.id != null ? ' <button class="btn btn-ghost" style="min-height:32px;padding:0 10px;font-size:13px" type="button" data-del-notice="' + esc(n.id) + '">Delete</button>' : "") + "</li>";
      }).join("") + "</ul>");
    });
  }

  /* ---------- staff ---------- */
  var CLASSES = PortalAPI.classes();
  function classOptions(sel) { return CLASSES.map(function (c) { return '<option value="' + c.key + '"' + (c.key === sel ? " selected" : "") + ">Class " + c.key + "</option>"; }).join(""); }
  var defaultClass = CLASSES.filter(function (c) { return c.key === "IX-B"; })[0] || CLASSES[0];
  var staffState = { classKey: defaultClass ? defaultClass.key : "", date: PortalAPI.today(), exam: "Unit Test 2" };
  function noClasses() { return Promise.resolve('<div class="card"><p class="empty">No classes have been set up yet. An administrator adds them in the database (see supabase/README.md).</p></div>'); }

  var staffViews = {
    overview: function () {
      setTitle("Good day, " + session.name, "Staff ERP overview");
      var jobs = [PortalAPI.roster(), PortalAPI.leaves(), PortalAPI.attendanceFor(staffState.date, staffState.classKey), PortalAPI.notices(), PortalAPI.staffMe()];
      if (session.canAdmin) jobs.splice(1, 0, PortalAPI.feeReport());
      return Promise.all(jobs).then(function (r) {
        var roster = r[0];
        var fees = session.canAdmin ? r[1] : null;
        var rest = session.canAdmin ? r.slice(2) : r.slice(1);
        var leaves = rest[0], att = rest[1], notices = rest[2], me = rest[3];
        var outstanding = fees ? fees.reduce(function (s, f) { return s + f.outstanding; }, 0) : 0;
        var defaulters = fees ? fees.filter(function (f) { return f.outstanding > 0; }).length : 0;
        var pendingLeaves = leaves.filter(function (l) { return l.status === "pending"; }).length;
        var marked = att ? Object.keys(att).length : 0;
        var feeStat = session.canAdmin
          ? '<div class="card stat"><div class="label">Fees outstanding</div><div class="value">' + inr(outstanding) + '</div><div class="meta">' + defaulters + " students overdue</div></div>"
          : '<div class="card stat"><div class="label">Classes</div><div class="value">' + CLASSES.length + '</div><div class="meta">Fee totals are shown only to the office</div></div>';
        return '<div class="grid grid-4">' +
          '<div class="card stat"><div class="label">Students</div><div class="value">' + roster.length + '</div><div class="meta">' + CLASSES.length + " sections</div></div>" +
          feeStat +
          '<div class="card stat"><div class="label">Today, ' + esc(staffState.classKey) + '</div><div class="value">' + (marked ? "Marked" : "Not marked") + '</div><div class="meta">' + (marked ? marked + " students recorded" : "Attendance pending") + "</div></div>" +
          '<div class="card stat"><div class="label">Leave requests</div><div class="value">' + pendingLeaves + '</div><div class="meta">Waiting for approval</div></div></div>' +
          '<div class="grid grid-2" style="margin-top:16px">' +
          card("Quick actions", '<div class="grid" style="grid-template-columns:1fr 1fr">' +
            '<a class="btn btn-ghost" href="#attendance">' + Icon("calendar") + "Mark attendance</a>" +
            '<a class="btn btn-ghost" href="#results">' + Icon("award") + "Enter marks</a>" +
            '<a class="btn btn-ghost" href="#notices">' + Icon("bell") + "Post a notice</a>" +
            '<a class="btn btn-ghost" href="#staff">' + Icon("shield") + "Apply for leave</a></div>" +
            (me ? '<p class="muted" style="margin-top:16px;font-size:14px">' + esc(me.designation) + " · " + esc(me.department) + (me.classTeacherOf ? " · Class teacher of " + esc(me.classTeacherOf) : "") + "</p>" : "")) +
          card("Latest notices", '<ul class="list">' + notices.slice(0, 3).map(function (n) {
            return "<li>" + chip(n.date) + '<div class="grow"><div class="title">' + esc(n.title) + '</div><div class="muted">' + esc(n.body) + "</div></div></li>";
          }).join("") + "</ul>", '<a href="#notices">Manage</a>') + "</div>";
      });
    },
    students: function () {
      var later = laterFor(routeGen);
      setTitle("Students", "Search and filter the student register");
      return PortalAPI.roster().then(function (roster) {
        var html = card("Student register",
          '<div class="row-between" style="margin-bottom:12px"><div class="field" style="margin:0;flex:1;min-width:200px"><label for="q">Search by name or ID</label><input id="q" placeholder="e.g. Aarav or S-24017"></div>' +
          '<div class="field" style="margin:0;min-width:160px"><label for="cls">Class</label><select id="cls"><option value="">All classes</option>' + classOptions("") + "</select></div></div>" +
          '<div class="table-wrap"><table><thead><tr><th>ID</th><th>Name</th><th>Class</th><th class="num">Roll</th><th>Guardian</th><th>Phone</th></tr></thead><tbody id="srows"></tbody></table></div><p class="muted" id="scount" style="font-size:14px;margin-top:8px"></p>');
        later(function () {
          function draw() {
            var q = $("#q").value.trim().toLowerCase(), c = $("#cls").value;
            var list = roster.filter(function (s) { return (!c || s.classKey === c) && (!q || s.name.toLowerCase().indexOf(q) > -1 || s.id.toLowerCase().indexOf(q) > -1); });
            $("#srows").innerHTML = list.length ? list.map(function (s) {
              return "<tr><td>" + esc(s.id) + "</td><td>" + esc(s.name) + "</td><td>" + esc(s.classKey) + '</td><td class="num">' + s.roll + "</td><td>" + esc(s.guardian) + "</td><td>" + esc(s.phone) + "</td></tr>";
            }).join("") : '<tr><td colspan="6" class="empty">No students match.</td></tr>';
            $("#scount").textContent = list.length + " of " + roster.length + " students";
          }
          $("#q").addEventListener("input", draw); $("#cls").addEventListener("change", draw); draw();
        });
        return html;
      });
    },
    attendance: function () {
      var later = laterFor(routeGen);
      setTitle("Mark attendance", "Choose a class and date, then save");
      return Promise.all([PortalAPI.roster(staffState.classKey), PortalAPI.attendanceFor(staffState.date, staffState.classKey)]).then(function (r) {
        var roster = r[0], saved = r[1] || {};
        var rows = roster.map(function (s) {
          var v = saved[s.id] || "P";
          return '<tr><td class="num">' + s.roll + "</td><td>" + esc(s.name) + "</td><td>" +
            ["P", "A", "L"].map(function (k) {
              var lbl = { P: "Present", A: "Absent", L: "Late" }[k];
              return '<label class="check" style="margin-right:12px"><input type="radio" name="att-' + s.id + '" value="' + k + '"' + (v === k ? " checked" : "") + "> " + lbl + "</label>";
            }).join("") + "</td></tr>";
        }).join("");
        var html = card("Register",
          '<div class="row-between" style="margin-bottom:12px;align-items:flex-end"><div class="row-between" style="gap:12px">' +
          '<div class="field" style="margin:0"><label for="att-class">Class</label><select id="att-class">' + classOptions(staffState.classKey) + "</select></div>" +
          '<div class="field" style="margin:0"><label for="att-date">Date</label><input type="date" id="att-date" value="' + staffState.date + '"></div></div>' +
          '<div class="row-between" style="gap:8px"><button class="btn btn-ghost" type="button" id="all-present">Mark all present</button><button class="btn btn-primary" type="button" id="att-save">Save attendance</button></div></div>' +
          (r[1] ? '<div class="alert alert-info">Attendance for this class and date was already saved. Changes will overwrite it.</div>' : "") +
          '<div class="table-wrap"><table><thead><tr><th class="num">Roll</th><th>Student</th><th>Status</th></tr></thead><tbody>' + rows + "</tbody></table></div>");
        later(function () {
          $("#att-class").addEventListener("change", function (e) { staffState.classKey = e.target.value; route(); });
          $("#att-date").addEventListener("change", function (e) {
            if (e.target.value) { staffState.date = e.target.value; route(); }
            else e.target.value = staffState.date; // a cleared date goes back to the register being shown
          });
          $("#all-present").addEventListener("click", function () { $$('input[type=radio][value="P"]', view).forEach(function (i) { i.checked = true; }); });
          $("#att-save").addEventListener("click", function () {
            if ($("#att-date").value !== staffState.date) { toast("Choose a date before saving."); return; }
            var marks = {};
            roster.forEach(function (s) { var c = $('input[name="att-' + s.id + '"]:checked', view); marks[s.id] = c ? c.value : "P"; });
            var absent = Object.keys(marks).filter(function (k) { return marks[k] === "A"; }).length;
            var btn = $("#att-save"); btn.disabled = true; btn.textContent = "Saving…";
            PortalAPI.saveAttendance(staffState.date, staffState.classKey, marks).then(function () {
              toast("Saved: " + (roster.length - absent) + " present, " + absent + " absent in " + staffState.classKey + ".");
              route();
            }, function (err) { btn.disabled = false; btn.textContent = "Save attendance"; toast(err.message); });
          });
        });
        return html;
      });
    },
    fees: function () {
      var later = laterFor(routeGen);
      setTitle("Fee collection", "Outstanding dues and counter payments");
      return PortalAPI.feeReport().then(function (rep) {
        var collected = rep.reduce(function (s, f) { return s + f.paid; }, 0);
        var out = rep.reduce(function (s, f) { return s + f.outstanding; }, 0);
        var due = rep.filter(function (f) { return f.outstanding > 0; });
        var rows = due.length ? due.map(function (f) {
          return "<tr><td>" + esc(f.id) + "</td><td>" + esc(f.name) + "</td><td>" + esc(f.classKey) + '</td><td style="white-space:normal">' + esc(f.overdueTerms.join(", ")) + '</td><td class="num">' + inr(f.outstanding) + '</td><td>' + (session.canAdmin ? '<button class="btn btn-primary" style="min-height:34px;padding:0 12px;font-size:14px" data-collect="' + esc(f.id) + '">Record payment</button>' : '<span class="muted" style="font-size:13px">Accounts office</span>') + '</td></tr>';
        }).join("") : '<tr><td colspan="6" class="empty">No outstanding dues. Every student is up to date.</td></tr>';
        var html = '<div class="grid grid-4" style="margin-bottom:16px">' +
          '<div class="card stat"><div class="label">Collected this session</div><div class="value">' + inr(collected) + "</div></div>" +
          '<div class="card stat"><div class="label">Outstanding</div><div class="value">' + inr(out) + "</div></div>" +
          '<div class="card stat"><div class="label">Students overdue</div><div class="value">' + due.length + "</div></div>" +
          '<div class="card stat"><div class="label">Collection rate</div><div class="value">' + pct(collected, collected + out) + "%</div></div></div>" +
          card("Overdue instalments", '<div class="table-wrap"><table><thead><tr><th>ID</th><th>Student</th><th>Class</th><th>Terms</th><th class="num">Amount</th><th></th></tr></thead><tbody>' + rows + "</tbody></table></div>");
        later(function () {
          $$("[data-collect]", view).forEach(function (b) {
            b.addEventListener("click", function () {
              b.disabled = true;
              PortalAPI.recordPayment(b.getAttribute("data-collect")).then(function () { toast("Payment recorded and receipt issued."); route(); }, function (err) { b.disabled = false; toast(err.message); });
            });
          });
        });
        return html;
      });
    },
    results: function () {
      var later = laterFor(routeGen);
      var cls = CLASSES.filter(function (c) { return c.key === staffState.classKey; })[0];
      if (!cls) return noClasses();
      return Promise.all([PortalAPI.roster(cls.key), PortalAPI.marksFor(staffState.exam, cls.key), PortalAPI.exams ? PortalAPI.exams() : Promise.resolve([])]).then(function (r) {
        var roster = r[0], saved = r[1], exams = r[2];
        var known = exams.filter(function (e) { return e.name === staffState.exam; })[0];
        if (known) staffState.outOf = known.outOf;
        var outOf = staffState.outOf || 20;
        setTitle("Marks entry", "Enter marks out of " + outOf + " for " + staffState.exam);
        var head = "<tr><th class=\"num\">Roll</th><th>Student</th>" + cls.subjects.map(function (s) { return "<th>" + esc(s) + "</th>"; }).join("") + "</tr>";
        var rows = roster.map(function (s) {
          return '<tr><td class="num">' + s.roll + "</td><td>" + esc(s.name) + "</td>" + cls.subjects.map(function (sub) {
            var v = saved[s.id] && saved[s.id][sub] != null ? saved[s.id][sub] : "";
            return '<td><input type="number" min="0" max="' + outOf + '" step="0.5" value="' + v + '" data-s="' + s.id + '" data-sub="' + esc(sub) + '" aria-label="' + esc(s.name + " " + sub) + '" style="width:64px;min-height:34px;border:1px solid var(--border);border-radius:6px;padding:0 6px"></td>';
          }).join("") + "</tr>";
        }).join("");
        var html = card("Marks register",
          '<div class="row-between" style="margin-bottom:12px;align-items:flex-end"><div class="row-between" style="gap:12px">' +
          '<div class="field" style="margin:0"><label for="m-class">Class</label><select id="m-class">' + classOptions(cls.key) + "</select></div>" +
          (LIVE ? '<div class="field" style="margin:0"><label for="m-exam">Exam</label><input id="m-exam" list="m-exams" maxlength="60" value="' + esc(staffState.exam) + '"><datalist id="m-exams">' + exams.map(function (e) { return '<option value="' + esc(e.name) + '">'; }).join("") + "</datalist></div>" +
                  '<div class="field" style="margin:0"><label for="m-out">Out of</label><input id="m-out" type="number" min="1" max="999" step="1" value="' + outOf + '" style="width:90px"' + (known ? " disabled" : "") + "></div></div>"
                : '<div class="field" style="margin:0"><label for="m-exam">Exam</label><select id="m-exam">' + ["Unit Test 2", "Unit Test 3", "Pre-Board"].map(function (e) { return "<option" + (e === staffState.exam ? " selected" : "") + ">" + e + "</option>"; }).join("") + "</select></div></div>") +
          '<button class="btn btn-primary" type="button" id="m-save">Save marks</button></div>' +
          '<div class="alert alert-error" id="m-err" hidden></div>' +
          '<div class="table-wrap"><table><thead>' + head + "</thead><tbody>" + rows + "</tbody></table></div>");
        later(function () {
          $("#m-class").addEventListener("change", function (e) { staffState.classKey = e.target.value; route(); });
          $("#m-exam").addEventListener("change", function (e) { var v = e.target.value.trim(); if (!v) { e.target.value = staffState.exam; return; } staffState.exam = v; staffState.outOf = null; route(); });
          if ($("#m-out")) $("#m-out").addEventListener("change", function (e) {
            var n = Math.round(Number(e.target.value));
            if (n >= 1 && n <= 999) {
              staffState.outOf = n;
              $$("input[data-s]", view).forEach(function (i) { i.max = n; });
              setTitle("Marks entry", "Enter marks out of " + n + " for " + staffState.exam);
            } else e.target.value = staffState.outOf || outOf;
          });
          $("#m-save").addEventListener("click", function () {
            var max = staffState.outOf || outOf;
            var marks = {}, bad = 0;
            $$("input[data-s]", view).forEach(function (i) {
              if (i.value === "") return;
              var n = Number(i.value);
              if (isNaN(n) || n < 0 || n > max) { bad++; i.style.borderColor = "var(--danger)"; i.setAttribute("aria-invalid", "true"); i.setAttribute("aria-describedby", "m-err"); return; }
              i.style.borderColor = ""; i.removeAttribute("aria-invalid"); i.removeAttribute("aria-describedby");
              marks[i.dataset.s] = marks[i.dataset.s] || {};
              marks[i.dataset.s][i.dataset.sub] = n;
            });
            if (bad) { $("#m-err").textContent = bad + " mark" + (bad > 1 ? "s are" : " is") + " outside 0 to " + max + ". Fix the highlighted boxes."; $("#m-err").hidden = false; return; }
            $("#m-err").hidden = true;
            var btn = $("#m-save"); btn.disabled = true;
            PortalAPI.saveMarks(staffState.exam, cls.key, marks, max).then(function () { toast(staffState.exam + " marks saved for " + cls.key + "."); route(); }, function (err) { btn.disabled = false; $("#m-err").textContent = err.message; $("#m-err").hidden = false; });
          });
        });
        return html;
      });
    },
    notices: function () {
      var later = laterFor(routeGen);
      return noticeBoard().then(function (board) {
        setTitle("Notices", "Post a circular to every parent and student");
        var form = card("New notice",
          '<form id="n-form"><div class="field"><label for="n-title">Title</label><input id="n-title" required maxlength="120"></div>' +
          '<div class="field"><label for="n-tag">Type</label><select id="n-tag"><option>Circular</option><option>Event</option><option>PTM</option><option>Fees</option><option>Holiday</option><option>Exam</option></select></div>' +
          '<div class="field"><label for="n-body">Message</label><textarea id="n-body" required rows="4" maxlength="600" style="width:100%;border:1px solid var(--border);border-radius:6px;padding:8px 12px;font:inherit"></textarea></div>' +
          (LIVE ? '<label class="check" style="margin-bottom:12px"><input type="checkbox" id="n-public" checked> Also show on the public website (untick for parents and staff only)</label>' : "") +
          '<button class="btn btn-primary" type="submit">Publish notice</button></form>');
        later(function () {
          $("#n-form").addEventListener("submit", function (e) {
            e.preventDefault();
            var t = $("#n-title").value.trim(), b = $("#n-body").value.trim();
            if (!t || !b) { toast("Add a title and a message first."); return; }
            var sub = $("#n-form button[type=submit]"); sub.disabled = true;
            PortalAPI.postNotice({ title: t, body: b, tag: $("#n-tag").value, isPublic: $("#n-public") ? $("#n-public").checked : true })
              .then(function () { toast("Notice published."); route(); }, function (err) { sub.disabled = false; toast(err.message); });
          });
          $$("[data-del-notice]", view).forEach(function (b) {
            b.addEventListener("click", function () {
              if (!confirm("Delete this notice for everyone? This cannot be undone.")) return;
              b.disabled = true;
              PortalAPI.deleteNotice(b.getAttribute("data-del-notice")).then(function () { toast("Notice deleted."); route(); }, function (err) { b.disabled = false; toast(err.message); });
            });
          });
        });
        return '<div class="grid grid-2">' + form + board + "</div>";
      });
    },
    staff: function () {
      var later = laterFor(routeGen);
      setTitle("Staff & leave", "Directory, leave balance and approvals");
      return Promise.all([PortalAPI.staffList(), PortalAPI.leaves(), PortalAPI.staffMe()]).then(function (r) {
        var staff = r[0], leaves = r[1], me = r[2];
        var byId = {}; staff.forEach(function (s) { byId[s.id] = s; });
        var dir = '<div class="table-wrap"><table><thead><tr><th>ID</th><th>Name</th><th>Designation</th><th>Department</th><th>Class teacher</th><th>Phone</th></tr></thead><tbody>' +
          staff.map(function (s) { return "<tr><td>" + esc(s.id) + "</td><td>" + esc(s.name) + "</td><td>" + esc(s.designation) + "</td><td>" + esc(s.department) + "</td><td>" + esc(s.classTeacherOf || "—") + "</td><td>" + esc(s.phone) + "</td></tr>"; }).join("") + "</tbody></table></div>";
        var kinds = { pending: "warning", approved: "success", rejected: "danger" };
        var lv = '<div class="table-wrap"><table><thead><tr><th>Staff</th><th>Type</th><th>From</th><th>To</th><th>Reason</th><th>Status</th><th></th></tr></thead><tbody>' +
          leaves.slice().reverse().map(function (l) {
            var who = byId[l.staffId] ? byId[l.staffId].name : l.staffId;
            var act = l.status === "pending" && session.canAdmin ? '<button class="btn btn-ghost" style="min-height:32px;padding:0 10px;font-size:13px" data-leave="' + l.id + '" data-to="approved">Approve</button> <button class="btn btn-ghost" style="min-height:32px;padding:0 10px;font-size:13px" data-leave="' + l.id + '" data-to="rejected">Reject</button>' : "";
            return "<tr><td>" + esc(who) + "</td><td>" + esc(l.type) + "</td><td>" + fmtDate(l.from) + "</td><td>" + fmtDate(l.to) + '</td><td style="white-space:normal">' + esc(l.reason) + "</td><td>" + badge(l.status, kinds[l.status]) + "</td><td>" + act + "</td></tr>";
          }).join("") + "</tbody></table></div>";
        var bal = me ? '<div class="grid grid-4" style="grid-template-columns:repeat(3,1fr);margin-bottom:16px">' +
          ["casual", "sick", "earned"].map(function (k) { return '<div class="stat"><div class="label">' + k[0].toUpperCase() + k.slice(1) + ' leave</div><div class="value">' + me.leaveBalance[k] + "</div></div>"; }).join("") + "</div>" : "";
        var apply = card("Apply for leave", bal +
          '<form id="l-form"><div class="grid grid-2"><div class="field"><label for="l-from">From</label><input type="date" id="l-from" required></div><div class="field"><label for="l-to">To</label><input type="date" id="l-to" required></div></div>' +
          '<div class="field"><label for="l-type">Type</label><select id="l-type"><option value="casual">Casual</option><option value="sick">Sick</option><option value="earned">Earned</option></select></div>' +
          '<div class="field"><label for="l-reason">Reason</label><input id="l-reason" required maxlength="160"></div>' +
          '<div class="alert alert-error" id="l-err" hidden></div><button class="btn btn-primary" type="submit">Submit request</button></form>');
        var html = card("Leave requests", lv) + '<div style="height:16px"></div><div class="grid grid-2">' + apply + card("Staff directory", dir) + "</div>";
        later(function () {
          $("#l-form").addEventListener("submit", function (e) {
            e.preventDefault();
            var f = $("#l-from").value, t = $("#l-to").value, why = $("#l-reason").value.trim();
            var err = $("#l-err");
            if (!f || !t || !why) { err.textContent = "Fill in the dates and a reason."; err.hidden = false; return; }
            if (t < f) { err.textContent = "The end date is before the start date."; err.hidden = false; return; }
            err.hidden = true;
            PortalAPI.applyLeave({ from: f, to: t, type: $("#l-type").value, reason: why }).then(function () { toast("Leave request submitted."); route(); }, function (er) { err.textContent = er.message; err.hidden = false; });
          });
          $$("[data-leave]", view).forEach(function (b) {
            b.addEventListener("click", function () {
              b.disabled = true;
              PortalAPI.setLeaveStatus(b.dataset.leave, b.dataset.to).then(function () { toast("Leave " + b.dataset.to + "."); route(); }, function (er) { b.disabled = false; toast(er.message); });
            });
          });
        });
        return html;
      });
    }
  };

  /* ---------- office screens (js/admin.js, live mode only) ---------- */
  if (isStaff && LIVE && typeof window.PortalAdmin === "function") {
    var extra = window.PortalAdmin({ session: session, esc: esc, card: card, toast: toast, setTitle: setTitle, laterFor: function () { return laterFor(routeGen); },
      route: function () { route(); }, $: $, $$: $$, fmtDate: fmtDate, inr: inr, badge: badge, view: view,
      classes: function () { return CLASSES; }, classOptions: classOptions,
      refreshClasses: function () { return PortalAPI.reloadClasses().then(function (c) { CLASSES = c; return c; }); } });
    extra.nav.forEach(function (n) { NAV.push(n); });
    Object.keys(extra.views).forEach(function (k) { staffViews[k] = extra.views[k]; });
    $("#nav").innerHTML = NAV.map(function (n) { return '<a href="#' + n[0] + '">' + Icon(n[2]) + n[1] + "</a>"; }).join("");
  }

  /* ---------- router ---------- */
  var VIEWS = isStaff ? staffViews : parentViews;
  function route() {
    if (!isStaff && !child) return; // children still loading; route() runs again once they arrive
    var gen = ++routeGen;
    var key = (location.hash || "#overview").slice(1);
    if (!VIEWS[key]) key = "overview";
    $$("#nav a").forEach(function (a) { if (a.getAttribute("href") === "#" + key) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    loading();
    VIEWS[key]().then(function (html) {
      if (gen !== routeGen) return; // a newer page was opened while this one loaded
      view.innerHTML = html;
      if (!isStaff) bindParentActions();
    }).catch(function (e) {
      if (gen !== routeGen) return;
      view.innerHTML = '<div class="card"><div class="alert alert-error" role="alert">Something went wrong loading this page. ' + esc(e.message) + '</div><button class="btn btn-ghost" type="button" id="retry">Try again</button></div>';
      $("#retry").addEventListener("click", function () { route(); });
    });
  }
  function loadRazorpay() {
    if (window.Razorpay) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = "https://checkout.razorpay.com/v1/checkout.js";
      s.onload = resolve;
      s.onerror = function () { reject(new Error("Could not load the payment form. Please pay at the school office.")); };
      document.head.appendChild(s);
    });
  }
  function bindParentActions() {
    $$("[data-pay]", view).forEach(function (b) {
      b.addEventListener("click", function () {
        b.disabled = true; b.textContent = "Processing…";
        var payingChild = child;
        PortalAPI.payFee(payingChild.id, b.getAttribute("data-pay")).then(function (res) {
          if (!res.ok) { toast(res.error || "That instalment is already paid."); b.disabled = false; b.textContent = "Pay now"; return; }
          return PortalAPI.student(payingChild.id).then(function (fresh) {
            payingChild.fees = fresh.fees;
            toast("Payment received. Receipt " + res.fee.receipt + ".");
            route();
          });
        });
      });
    });
    $$("[data-pay-id]", view).forEach(function (b) {
      b.addEventListener("click", function () {
        b.disabled = true; b.textContent = "Starting…";
        var payingChild = child;
        var instId = b.getAttribute("data-pay-id");
        PortalAPI.payFee(payingChild.id, instId).then(function (res) {
          if (!res.ok) { toast(res.error || "Could not start the payment."); b.disabled = false; b.textContent = "Pay online"; return; }
          var order = res.order;
          return loadRazorpay().then(function () {
            return new Promise(function (resolve) {
              var rzp = new window.Razorpay({
                key: order.key_id,
                amount: order.amount,
                currency: order.currency || "INR",
                order_id: order.order_id,
                name: "DPS Varanasi",
                description: order.term || "School fee",
                handler: function () { resolve({ ok: true }); },
                modal: { ondismiss: function () { resolve({ ok: false, cancelled: true }); } }
              });
              rzp.on("payment.failed", function () { resolve({ ok: false }); });
              rzp.open();
            });
          }).then(function (pay) {
            if (!pay.ok) { toast(pay.cancelled ? "Payment cancelled." : "Payment was not completed."); b.disabled = false; b.textContent = "Pay online"; return; }
            pendingPays[instId] = true;
            toast("Payment submitted. Waiting for confirmation…");
            function poll(left) {
              return PortalAPI.student(payingChild.id).then(function (fresh) {
                payingChild.fees = fresh.fees;
                var fee = fresh.fees.filter(function (f) { return String(f.id) === String(instId); })[0];
                if (fee && fee.paid) {
                  delete pendingPays[instId];
                  toast("Payment received. Receipt " + (fee.receipt || "") + ".");
                  route();
                  return;
                }
                if (left <= 0) {
                  toast("Payment was submitted. The receipt will appear on Fees once the school confirms it.");
                  route();
                  return;
                }
                return new Promise(function (r) { setTimeout(r, 2000); }).then(function () { return poll(left - 1); });
              });
            }
            return poll(8);
          });
        }).catch(function (e) {
          toast(e.message || "Could not start the payment.");
          b.disabled = false; b.textContent = "Pay online";
        });
      });
    });
  }
  window.addEventListener("hashchange", route);
  // Any failed save or load (for example a rule the server refused) is shown, not swallowed.
  window.addEventListener("unhandledrejection", function (e) {
    toast((e.reason && e.reason.message) || "Something went wrong. Please try again.");
  });

  if (isStaff) { renderSwitcher(); route(); }
  else {
    PortalAPI.students(session.students).then(function (list) {
      if (!list.length) {
        view.innerHTML = '<div class="card"><p class="empty">No student is linked to this account yet. Please contact the school office.</p></div>';
        return;
      }
      children = list; child = list[0];
      renderSwitcher(); route();
    });
  }
  }
})();
