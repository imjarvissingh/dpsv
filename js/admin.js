/*
 * Office and teacher screens for the live portal: add and edit records, bulk import, accounts,
 * audit log and backups. Loaded by portal/dashboard.html; dashboard.js calls window.PortalAdmin
 * in live mode for staff. Everything here goes through the same Supabase client as the rest of the
 * portal, so the database's row level security decides what is allowed, not this file.
 */
(function () {
  "use strict";

  window.PortalAdmin = function (ui) {
    var sb = PortalAPI.raw.sb, check = PortalAPI.raw.check;
    var esc = ui.esc, card = ui.card, toast = ui.toast, $ = ui.$, $$ = ui.$$, view = ui.view;
    var isAdmin = !!ui.session.canAdmin;
    var nav = [["homework", "Homework", "book"]];
    var views = {};
    if (isAdmin) {
      nav.push(["enquiries", "Enquiries", "bell"], ["manage-students", "Manage students", "user"], ["classes", "Classes & timetable", "clock"],
        ["fee-setup", "Fee setup", "wallet"], ["accounts", "Accounts & sign-ins", "shield"],
        ["import", "Bulk import", "arrow"], ["audit", "Audit log & backup", "check"]);
    }

    /* ---------- small helpers ---------- */
    var SM = ' style="min-height:32px;padding:0 10px;font-size:13px"';
    function today() { return PortalAPI.today(); }
    function opt(v, label, sel) { return '<option value="' + esc(v) + '"' + (String(v) === String(sel) ? " selected" : "") + ">" + esc(label == null ? v : label) + "</option>"; }
    function fld(id, label, control, hint) {
      return '<div class="field"><label for="' + id + '">' + label + "</label>" + control + (hint ? '<div class="muted" style="font-size:13px;margin-top:4px">' + hint + "</div>" : "") + "</div>";
    }
    function inp(id, attrs, value) { return '<input id="' + id + '" ' + (attrs || "") + ' value="' + esc(value == null ? "" : value) + '">'; }
    function errBox(id) { return '<div class="alert alert-error" id="' + id + '" role="alert" hidden></div>'; }
    function showErr(id, msg) { var e = $("#" + id); if (!e) { toast(msg); return; } e.textContent = msg; e.hidden = !msg; if (msg) e.scrollIntoView({ block: "nearest" }); }
    function busy(btn, promise) {
      var label = btn.textContent; btn.disabled = true; btn.textContent = "Saving…";
      return promise.then(function (r) { btn.disabled = false; btn.textContent = label; return r; },
                          function (e) { btn.disabled = false; btn.textContent = label; throw e; });
    }
    function val(id) { var e = $("#" + id); return e ? e.value.trim() : ""; }
    function table(head, rows, empty) {
      return '<div class="table-wrap"><table><thead><tr>' + head.map(function (h) { return "<th>" + h + "</th>"; }).join("") + "</tr></thead><tbody>" +
        (rows.length ? rows.join("") : '<tr><td colspan="' + head.length + '" class="empty">' + (empty || "Nothing yet.") + "</td></tr>") + "</tbody></table></div>";
    }
    function download(name, text, type) {
      var blob = new Blob([text], { type: type || "text/csv;charset=utf-8" });
      var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }
    function csvCell(v) {
      var s = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;   // stop spreadsheet formula injection when opened in Excel
      return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }
    function toCSV(cols, rows) { return "﻿" + [cols.join(",")].concat(rows.map(function (r) { return cols.map(function (c) { return csvCell(r[c]); }).join(","); })).join("\r\n"); }
    // Pages through a whole table (PostgREST returns at most 1000 rows per request).
    var PAGE_ORDER = {
      profiles: ["id"], classes: ["id"], students: ["id"], guardians: ["parent_id", "student_id"],
      staff: ["profile_id"], staff_classes: ["staff_id", "class_id"], attendance: ["student_id", "day"],
      holidays: ["day"], homework: ["id"], homework_status: ["homework_id", "student_id"],
      timetable: ["class_id", "weekday"], fee_instalments: ["id"], payments: ["id"],
      marks: ["student_id", "exam", "subject"], notices: ["id"], leave_requests: ["id"],
      enquiries: ["id"], import_batches: ["id"], audit_log: ["id"]
    };
    function fetchAll(tbl, select, order) {
      var out = [], size = 1000;
      var cols = order ? (Array.isArray(order) ? order : [order]) : (PAGE_ORDER[tbl] || ["id"]);
      function page(from) {
        var q = sb.from(tbl).select(select || "*").range(from, from + size - 1);
        cols.forEach(function (c) { q = q.order(c); });
        return q.then(check).then(function (r) { out = out.concat(r); return r.length === size ? page(from + size) : out; });
      }
      return page(0);
    }
    function chunks(list, n) { var o = []; for (var i = 0; i < list.length; i += n) o.push(list.slice(i, i + n)); return o; }

    // Dates people actually type: 2026-07-01, 01-07-2026, 01/07/2026, 1.7.2026 (day first, Indian style).
    function normDate(v) {
      v = String(v == null ? "" : v).trim();
      if (!v) return "";
      var m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/), y, mo, d;
      if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
      else if ((m = v.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/))) { d = +m[1]; mo = +m[2]; y = +m[3]; }
      else return null;
      var dt = new Date(Date.UTC(y, mo - 1, d));
      if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d || y < 1990 || y > 2100) return null;
      return y + "-" + String(mo).padStart(2, "0") + "-" + String(d).padStart(2, "0");
    }
    var PHONE = /^[6-9][0-9]{9}$/, LOGIN = /^[A-Z0-9][A-Z0-9._-]{1,31}$/, SID = /^[A-Z0-9][A-Z0-9\/._-]{0,31}$/, CLASSID = /^[A-Z0-9]{1,6}-[A-Z0-9]{1,4}$/;
    function cleanPhone(v) { v = String(v || "").replace(/\D/g, ""); if (v.length === 12 && v.indexOf("91") === 0) v = v.slice(2); if (v.length === 11 && v[0] === "0") v = v.slice(1); return v; }

    function staffProfiles() {
      return sb.from("profiles").select("id, login_id, full_name").in("role", ["staff", "admin"]).order("full_name").then(check);
    }

    /* ======================================================================
       Homework (all staff)
       ====================================================================== */
    var hwState = { classKey: "" };
    views.homework = function () {
      var later = ui.laterFor();
      ui.setTitle("Homework", "Set work for a class; parents and students see it straight away");
      var classes = ui.classes();
      if (!classes.length) return Promise.resolve(card("Homework", '<p class="empty">No classes yet. An administrator adds them under Classes & timetable.</p>'));
      if (!hwState.classKey) hwState.classKey = classes[0].key;
      var cls = classes.filter(function (c) { return c.key === hwState.classKey; })[0] || classes[0];
      var since = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
      return sb.from("homework").select("id, subject, title, due_on, created_by, profiles:created_by(full_name)").eq("class_id", cls.key).gte("due_on", since).order("due_on", { ascending: false }).then(check).then(function (list) {
        var form = card("Set homework",
          '<form id="hw-form" novalidate>' +
          fld("hw-class", "Class", '<select id="hw-class">' + ui.classOptions(cls.key) + "</select>") +
          fld("hw-subject", "Subject", '<select id="hw-subject" required>' + cls.subjects.map(function (s) { return opt(s); }).join("") + '<option value="Other">Other</option></select>') +
          fld("hw-title", "What to do", '<input id="hw-title" required maxlength="300" placeholder="e.g. Exercise 4.2, questions 1 to 10">') +
          fld("hw-due", "Due on", '<input id="hw-due" type="date" required min="' + today() + '">') +
          errBox("hw-err") + '<button class="btn btn-primary" type="submit">Publish homework</button></form>');
        var rows = list.map(function (h) {
          return "<tr><td>" + ui.fmtDate(h.due_on) + "</td><td>" + esc(h.subject) + '</td><td style="white-space:normal">' + esc(h.title) + "</td><td>" + esc(h.profiles ? h.profiles.full_name : "") + "</td><td>" +
            '<button class="btn btn-ghost" type="button"' + SM + ' data-hw-del="' + h.id + '">Remove</button></td></tr>';
        });
        later(function () {
          $("#hw-class").addEventListener("change", function (e) { hwState.classKey = e.target.value; ui.route(); });
          $("#hw-form").addEventListener("submit", function (e) {
            e.preventDefault();
            var title = val("hw-title"), due = val("hw-due"), subject = val("hw-subject");
            if (!title) return showErr("hw-err", "Describe the homework.");
            if (!due) return showErr("hw-err", "Choose a due date.");
            if (due < today()) return showErr("hw-err", "The due date is in the past.");
            showErr("hw-err", "");
            busy(e.submitter || $("#hw-form button"), sb.from("homework").insert({ class_id: cls.key, subject: subject, title: title, due_on: due }).then(check))
              .then(function () { toast("Homework published for " + cls.key + "."); ui.route(); }, function (er) { showErr("hw-err", er.message); });
          });
          $$("[data-hw-del]", view).forEach(function (b) {
            b.addEventListener("click", function () {
              if (!confirm("Remove this homework for the whole class?")) return;
              busy(b, sb.from("homework").delete().eq("id", b.getAttribute("data-hw-del")).then(check)).then(function () { toast("Homework removed."); ui.route(); }, function (er) { toast(er.message); });
            });
          });
        });
        return '<div class="grid grid-2">' + form + card("Recent homework, " + esc(cls.key), table(["Due", "Subject", "Work", "Set by", ""], rows, "No homework in the last 60 days.")) + "</div>";
      });
    };

    if (!isAdmin) return { nav: nav, views: views };


    /* ---------- Enquiries (admin) ---------- */
    views.enquiries = function () {
      var later = ui.laterFor();
      ui.setTitle("Admission enquiries", "Enquiries sent from the public website");
      var filter = (ui.hash && 0) || "";
      return sb.from("enquiries").select("*").order("created_at", { ascending: false }).limit(200).then(check).then(function (rows) {
        rows = rows || [];
        var counts = { all: rows.length, new: 0, contacted: 0, closed: 0 };
        rows.forEach(function (r) { if (counts[r.status] != null) counts[r.status]++; });
        function chip(status, label) {
          return '<button class="btn btn-ghost" type="button" data-eq-filter="' + status + '"' + SM + ">" + label + " (" + counts[status === "all" ? "all" : status] + ")</button>";
        }
        var html = card("Inbox",
          '<div class="row-between" style="flex-wrap:wrap;gap:8px;margin-bottom:12px">' +
          chip("all", "All") + chip("new", "New") + chip("contacted", "Contacted") + chip("closed", "Closed") + "</div>" +
          (rows.length ? '<div class="table-wrap"><table><thead><tr><th>Received</th><th>Child</th><th>Class</th><th>Parent</th><th>Phone</th><th>Status</th></tr></thead><tbody id="eq-rows"></tbody></table></div>'
            : '<p class="empty">No enquiries yet.</p>'));
        function render(status) {
          var list = status && status !== "all" ? rows.filter(function (r) { return r.status === status; }) : rows;
          var body = document.getElementById("eq-rows");
          if (!body) return;
          body.innerHTML = list.map(function (r) {
            var when = (r.created_at || "").slice(0, 10);
            return "<tr><td>" + esc(when) + "</td><td>" + esc(r.child_name) + (r.message ? '<div class="muted" style="font-size:13px;white-space:normal">' + esc(r.message) + "</div>" : "") +
              "</td><td>" + esc(r.class_applying) + "</td><td>" + esc(r.parent_name) + (r.email ? '<div class="muted" style="font-size:13px">' + esc(r.email) + "</div>" : "") +
              '</td><td><a href="tel:+91' + esc(r.phone) + '">' + esc(r.phone) + '</a></td><td>' +
              '<label class="visually-hidden" for="eq-st-' + r.id + '">Status</label>' +
              '<select id="eq-st-' + r.id + '" data-eq-status="' + r.id + '"' + SM + ">" +
              ["new", "contacted", "closed"].map(function (s) { return opt(s, s[0].toUpperCase() + s.slice(1), r.status); }).join("") +
              "</select></td></tr>";
          }).join("");
          $$("[data-eq-status]", body).forEach(function (sel) {
            sel.addEventListener("change", function () {
              var id = Number(sel.getAttribute("data-eq-status"));
              var status = sel.value;
              sel.disabled = true;
              sb.from("enquiries").update({ status: status }).eq("id", id).then(check).then(function () {
                rows.forEach(function (r) { if (r.id === id) r.status = status; });
                toast("Enquiry updated.");
                sel.disabled = false;
              }, function (er) { toast(er.message); sel.disabled = false; });
            });
          });
        }
        later(function () {
          render("all");
          $$("[data-eq-filter]").forEach(function (b) {
            b.addEventListener("click", function () { render(b.getAttribute("data-eq-filter")); });
          });
        });
        return html;
      });
    };

    /*======================================================================
       Manage students (admin)
       ====================================================================== */
    var stState = { q: "", cls: "", inactive: false, edit: null };
    views["manage-students"] = function () {
      var later = ui.laterFor();
      ui.setTitle("Manage students", "Add, correct or deactivate student records and link parents");
      return fetchAll("students", "id, full_name, class_id, roll_no, admission_no, active", "id").then(function (all) {
        var classes = ui.classes();
        var editing = stState.edit ? all.filter(function (s) { return s.id === stState.edit; })[0] : null;
        var list = all.filter(function (s) {
          var q = stState.q.toLowerCase();
          return (stState.inactive || s.active) && (!stState.cls || s.class_id === stState.cls) &&
                 (!q || s.full_name.toLowerCase().indexOf(q) > -1 || s.id.toLowerCase().indexOf(q) > -1 || String(s.admission_no || "").toLowerCase().indexOf(q) > -1);
        });
        var shown = list.slice(0, 300);
        var rows = shown.map(function (s) {
          return "<tr><td>" + esc(s.id) + "</td><td>" + esc(s.full_name) + "</td><td>" + esc(s.class_id) + '</td><td class="num">' + s.roll_no + "</td><td>" + esc(s.admission_no || "") + "</td><td>" +
            (s.active ? ui.badge("Active", "success") : ui.badge("Left", "warning")) + '</td><td><button class="btn btn-ghost" type="button"' + SM + ' data-st-edit="' + esc(s.id) + '">Edit</button></td></tr>';
        });
        var register = card("Student records (" + all.length + ")",
          '<div class="row-between" style="margin-bottom:12px;align-items:flex-end">' +
          '<div class="field" style="margin:0;flex:1;min-width:180px"><label for="st-q">Search name, ID or admission no.</label>' + inp("st-q", 'type="search"', stState.q) + "</div>" +
          '<div class="field" style="margin:0"><label for="st-cls">Class</label><select id="st-cls"><option value="">All</option>' + ui.classOptions(stState.cls) + "</select></div>" +
          '<label class="check"><input type="checkbox" id="st-inactive"' + (stState.inactive ? " checked" : "") + "> Show students who left</label>" +
          '<button class="btn btn-primary" type="button" id="st-new">Add student</button></div>' +
          table(["ID", "Name", "Class", "Roll", "Admission no.", "Status", ""], rows, "No students match.") +
          (list.length > shown.length ? '<p class="muted" style="font-size:14px;margin-top:8px">Showing the first 300 of ' + list.length + ". Narrow the search to see others.</p>" : ""));

        var s = editing || {};
        var isNew = !editing;
        var formOpen = editing || stState.edit === "__new__";
        var form = !formOpen ? "" : card(isNew ? "New student" : "Edit " + esc(s.full_name),
          '<form id="st-form" novalidate><div class="grid grid-2">' +
          fld("st-id", "Student ID", inp("st-id", 'required maxlength="32" placeholder="e.g. S-24017"' + (isNew ? "" : " readonly"), s.id), isNew ? "Used as the student's sign-in ID. Cannot be changed later." : "") +
          fld("st-name", "Full name", inp("st-name", 'required maxlength="100"', s.full_name)) +
          fld("st-class", "Class", '<select id="st-class" required><option value="">Choose…</option>' + ui.classOptions(s.class_id) + "</select>") +
          fld("st-roll", "Roll no.", inp("st-roll", 'type="number" min="1" max="999" required', s.roll_no)) +
          fld("st-adm", "Admission no.", inp("st-adm", 'maxlength="40"', s.admission_no)) +
          fld("st-dob", "Date of birth", inp("st-dob", 'type="date" min="1990-01-01" max="' + today() + '"', "")) +
          fld("st-house", "House", inp("st-house", 'maxlength="40"', "")) +
          fld("st-blood", "Blood group", '<select id="st-blood"><option value="">Not recorded</option>' + ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map(function (b) { return opt(b); }).join("") + "</select>") +
          fld("st-transport", "Transport", inp("st-transport", 'maxlength="60" placeholder="e.g. Route 7, or Own"', "")) +
          '<div class="field"><label class="check"><input type="checkbox" id="st-active" checked> Currently studying here</label><div class="muted" style="font-size:13px;margin-top:4px">Untick when a student leaves. Their history is kept.</div></div>' +
          "</div>" + errBox("st-err") +
          '<div class="row-between"><div><button class="btn btn-primary" type="submit">' + (isNew ? "Add student" : "Save changes") + '</button> <button class="btn btn-ghost" type="button" id="st-cancel">Close</button></div>' +
          (isNew ? "" : '<button class="btn btn-ghost" type="button" id="st-login">Create student sign-in</button>') + "</div></form>" +
          (isNew ? "" : '<h3 style="margin:20px 0 8px;font-size:16px">Parents and guardians</h3><div id="st-guardians"><p class="muted">Loading…</p></div>' +
            '<form id="g-form" class="row-between" style="align-items:flex-end;margin-top:8px" novalidate>' +
            '<div class="field" style="margin:0;flex:1"><label for="g-login">Parent User ID</label><input id="g-login" maxlength="32" placeholder="e.g. DPSV1001"></div>' +
            '<div class="field" style="margin:0"><label for="g-rel">Relation</label><select id="g-rel"><option>Father</option><option>Mother</option><option>Guardian</option><option>Parent</option></select></div>' +
            '<button class="btn btn-ghost" type="submit">Link parent</button></form>' + errBox("g-err") +
            '<p class="muted" style="font-size:13px;margin-top:8px">The parent needs a sign-in first (Accounts & sign-ins). A parent sees every child linked here.</p>'));

        later(function () {
          var redraw = function () { ui.route(); };
          $("#st-q").addEventListener("change", function (e) { stState.q = e.target.value.trim(); redraw(); });
          $("#st-cls").addEventListener("change", function (e) { stState.cls = e.target.value; redraw(); });
          $("#st-inactive").addEventListener("change", function (e) { stState.inactive = e.target.checked; redraw(); });
          $("#st-new").addEventListener("click", function () { stState.edit = "__new__"; redraw(); });
          $$("[data-st-edit]", view).forEach(function (b) { b.addEventListener("click", function () { stState.edit = b.getAttribute("data-st-edit"); redraw(); }); });
          if (!formOpen) return;
          $("#st-cancel").addEventListener("click", function () { stState.edit = null; redraw(); });
          if (!isNew) {
            // fill the optional fields from the full record
            sb.from("students").select("*").eq("id", s.id).maybeSingle().then(check).then(function (full) {
              if (!full) return;
              $("#st-dob").value = full.dob || ""; $("#st-house").value = full.house || "";
              $("#st-blood").value = full.blood_group || ""; $("#st-transport").value = full.transport || "";
              $("#st-active").checked = !!full.active;
            });
            loadGuardians(s.id);
          }
          $("#st-form").addEventListener("submit", function (e) {
            e.preventDefault();
            var rec = {
              id: val("st-id").toUpperCase(), full_name: val("st-name"), class_id: val("st-class"), roll_no: Number(val("st-roll")),
              admission_no: val("st-adm") || null, dob: val("st-dob") || null, house: val("st-house") || null,
              blood_group: val("st-blood") || null, transport: val("st-transport") || null, active: $("#st-active").checked
            };
            if (!SID.test(rec.id)) return showErr("st-err", "Student ID can use letters, digits and . / - _ (up to 32).");
            if (!rec.full_name) return showErr("st-err", "Enter the student's full name.");
            if (!rec.class_id) return showErr("st-err", "Choose a class.");
            if (!(rec.roll_no >= 1 && rec.roll_no <= 999 && Math.floor(rec.roll_no) === rec.roll_no)) return showErr("st-err", "Roll number must be a whole number from 1 to 999.");
            if (rec.dob && (rec.dob < "1990-01-01" || rec.dob > today())) return showErr("st-err", "Check the date of birth.");
            showErr("st-err", "");
            var q = isNew ? sb.from("students").insert(rec) : sb.from("students").update(rec).eq("id", rec.id);
            busy(e.submitter || $("#st-form button"), q.then(check)).then(function () {
              toast(isNew ? "Student added." : "Changes saved."); stState.edit = rec.id; redraw();
            }, function (er) { showErr("st-err", er.message); });
          });
          if (isNew) return;
          $("#st-login").addEventListener("click", function (e) {
            var btn = e.target;
            busy(btn, PortalAPI.accounts({ action: "create", accounts: [{ login_id: s.id, role: "student", full_name: s.full_name }] })).then(function (r) {
              var res = r.results[0];
              if (!res.ok) return showErr("st-err", res.error);
              showPassword(btn.closest("form"), res.created ? res : null, res.created ? "" : "This student already has a sign-in. Use Accounts & sign-ins to reset the password.");
            }, function (er) { showErr("st-err", er.message); });
          });
          $("#g-form").addEventListener("submit", function (e) {
            e.preventDefault();
            var login = val("g-login").toUpperCase();
            if (!LOGIN.test(login)) return showErr("g-err", "Enter the parent's User ID.");
            sb.from("profiles").select("id, role").eq("login_id", login).maybeSingle().then(check).then(function (p) {
              if (!p) throw new Error("No account with User ID " + login + ". Create it under Accounts & sign-ins first.");
              if (p.role !== "parent") throw new Error(login + " is a " + p.role + " account, not a parent account.");
              return sb.from("guardians").upsert({ parent_id: p.id, student_id: s.id, relation: val("g-rel") }, { onConflict: "parent_id,student_id" }).then(check);
            }).then(function () { showErr("g-err", ""); $("#g-login").value = ""; toast("Parent linked."); loadGuardians(s.id); }, function (er) { showErr("g-err", er.message); });
          });
        });
        return (form ? form + '<div style="height:16px"></div>' : "") + register;
      });
    };
    function loadGuardians(studentId) {
      sb.from("guardians").select("parent_id, relation, profiles:parent_id(login_id, full_name, phone)").eq("student_id", studentId).then(check).then(function (g) {
        var box = $("#st-guardians"); if (!box) return;
        box.innerHTML = table(["User ID", "Name", "Relation", "Phone", ""], g.map(function (x) {
          var p = x.profiles || {};
          return "<tr><td>" + esc(p.login_id) + "</td><td>" + esc(p.full_name) + "</td><td>" + esc(x.relation || "") + "</td><td>" + esc(p.phone || "") + '</td><td><button class="btn btn-ghost" type="button"' + SM + ' data-g-del="' + esc(x.parent_id) + '">Unlink</button></td></tr>';
        }), "No parent linked yet.");
        $$("[data-g-del]", box).forEach(function (b) {
          b.addEventListener("click", function () {
            if (!confirm("Unlink this parent? They will no longer see this student.")) return;
            sb.from("guardians").delete().eq("parent_id", b.getAttribute("data-g-del")).eq("student_id", studentId).then(check).then(function () { toast("Parent unlinked."); loadGuardians(studentId); }, function (er) { toast(er.message); });
          });
        });
      }, function (er) { var box = $("#st-guardians"); if (box) box.textContent = er.message; });
    }
    function showPassword(afterEl, res, note) {
      var box = document.createElement("div");
      box.className = "alert alert-info"; box.setAttribute("role", "status"); box.style.marginTop = "12px";
      if (res) {
        box.innerHTML = "<strong>Sign-in created.</strong> User ID <code></code>, first password <code></code>. Note it down now: it is shown only once. Ask them to keep it private.";
        var codes = box.querySelectorAll("code"); codes[0].textContent = res.login_id; codes[1].textContent = res.password;
      } else box.textContent = note;
      afterEl.parentNode.insertBefore(box, afterEl.nextSibling);
    }

    /* ======================================================================
       Classes, timetable and holidays (admin)
       ====================================================================== */
    var clState = { edit: null, tt: "" };
    views.classes = function () {
      var later = ui.laterFor();
      ui.setTitle("Classes & timetable", "Sections, fees, subjects, class teachers, timetables and holidays");
      var sessionStart = (function () { var d = new Date(); return (d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1) + "-04-01"; })();
      return Promise.all([
        sb.from("classes").select("id, class_name, section, annual_fee, subjects, class_teacher").order("id").then(check),
        staffProfiles(),
        sb.from("holidays").select("day, name").gte("day", sessionStart).order("day").then(check)
      ]).then(function (r) {
        var classes = r[0], staff = r[1], holidays = r[2];
        var byId = {}; staff.forEach(function (p) { byId[p.id] = p; });
        var c = clState.edit && clState.edit !== "__new__" ? classes.filter(function (x) { return x.id === clState.edit; })[0] || {} : {};
        var isNew = !c.id;
        var rows = classes.map(function (x) {
          var t = byId[x.class_teacher];
          return "<tr><td><strong>" + esc(x.id) + '</strong></td><td class="num">' + ui.inr(x.annual_fee) + '</td><td style="white-space:normal">' + esc((x.subjects || []).join(", ")) + "</td><td>" + esc(t ? t.full_name : "—") + "</td><td>" +
            '<button class="btn btn-ghost" type="button"' + SM + ' data-cl-edit="' + esc(x.id) + '">Edit</button> <button class="btn btn-ghost" type="button"' + SM + ' data-cl-tt="' + esc(x.id) + '">Timetable</button></td></tr>';
        });
        var list = card("Classes (" + classes.length + ")", '<div style="margin-bottom:12px"><button class="btn btn-primary" type="button" id="cl-new">Add class</button></div>' +
          table(["Class", "Annual fee", "Subjects", "Class teacher", ""], rows, "No classes yet. Add one, or import a classes file."));
        var form = !clState.edit ? "" : card(isNew ? "New class" : "Edit class " + esc(c.id),
          '<form id="cl-form" novalidate><div class="grid grid-2">' +
          fld("cl-name", "Class", inp("cl-name", 'required maxlength="6" placeholder="e.g. IX, LKG"' + (isNew ? "" : " readonly"), c.class_name)) +
          fld("cl-sec", "Section", inp("cl-sec", 'required maxlength="4" placeholder="e.g. B"' + (isNew ? "" : " readonly"), c.section)) +
          fld("cl-fee", "Annual fee (₹)", inp("cl-fee", 'type="number" min="0" max="10000000" step="1"', c.annual_fee || 0)) +
          fld("cl-teacher", "Class teacher", '<select id="cl-teacher"><option value="">Not assigned</option>' + staff.map(function (p) { return opt(p.id, p.full_name + " (" + p.login_id + ")", c.class_teacher); }).join("") + "</select>") +
          "</div>" + fld("cl-subjects", "Subjects", inp("cl-subjects", 'maxlength="600" placeholder="English, Hindi, Mathematics, Science"', (c.subjects || []).join(", ")), "Separate with commas. Marks entry shows one column per subject.") +
          errBox("cl-err") + '<button class="btn btn-primary" type="submit">' + (isNew ? "Add class" : "Save changes") + '</button> <button class="btn btn-ghost" type="button" id="cl-cancel">Close</button></form>');

        var ttClass = clState.tt ? classes.filter(function (x) { return x.id === clState.tt; })[0] : null;
        var ttCard = !ttClass ? "" : '<div id="tt-box">' + card("Timetable, " + esc(ttClass.id), '<p class="muted">Loading…</p>') + "</div>";

        var hrows = holidays.map(function (h) { return "<tr><td>" + ui.fmtDate(h.day) + "</td><td>" + esc(h.name) + '</td><td><button class="btn btn-ghost" type="button"' + SM + ' data-hol-del="' + h.day + '">Remove</button></td></tr>'; });
        var hol = card("Holidays this session",
          '<form id="hol-form" class="row-between" style="align-items:flex-end;margin-bottom:12px" novalidate>' +
          '<div class="field" style="margin:0"><label for="hol-day">Date</label><input id="hol-day" type="date" required></div>' +
          '<div class="field" style="margin:0;flex:1"><label for="hol-name">Occasion</label><input id="hol-name" required maxlength="80" placeholder="e.g. Diwali"></div>' +
          '<button class="btn btn-ghost" type="submit">Add holiday</button></form>' + errBox("hol-err") +
          table(["Date", "Occasion", ""], hrows, "No holidays entered. Sundays are always shown as holidays.") +
          '<p class="muted" style="font-size:13px;margin-top:8px">Holidays show on the attendance calendar and are not counted as working days.</p>');

        later(function () {
          $("#cl-new").addEventListener("click", function () { clState.edit = "__new__"; ui.route(); });
          $$("[data-cl-edit]", view).forEach(function (b) { b.addEventListener("click", function () { clState.edit = b.getAttribute("data-cl-edit"); ui.route(); }); });
          $$("[data-cl-tt]", view).forEach(function (b) { b.addEventListener("click", function () { clState.tt = b.getAttribute("data-cl-tt"); ui.route(); }); });
          if (clState.edit) {
            $("#cl-cancel").addEventListener("click", function () { clState.edit = null; ui.route(); });
            $("#cl-form").addEventListener("submit", function (e) {
              e.preventDefault();
              var name = val("cl-name").toUpperCase(), sec = val("cl-sec").toUpperCase(), fee = Number(val("cl-fee") || 0);
              var subjects = val("cl-subjects").split(",").map(function (x) { return x.trim(); }).filter(Boolean);
              var id = name + "-" + sec;
              if (!CLASSID.test(id)) return showErr("cl-err", "Class is up to 6 letters or digits (e.g. IX, LKG), section up to 4 (e.g. B).");
              if (!(fee >= 0 && Math.floor(fee) === fee)) return showErr("cl-err", "Annual fee must be a whole number of rupees.");
              if (subjects.some(function (x) { return x.length > 60; })) return showErr("cl-err", "A subject name is too long.");
              showErr("cl-err", "");
              var rec = { id: id, class_name: name, section: sec, annual_fee: fee, subjects: subjects, class_teacher: val("cl-teacher") || null };
              var q = isNew ? sb.from("classes").insert(rec) : sb.from("classes").update(rec).eq("id", id);
              busy(e.submitter || $("#cl-form button"), q.then(check).then(ui.refreshClasses)).then(function () { toast(isNew ? "Class " + id + " added." : "Class saved."); clState.edit = null; ui.route(); },
                function (er) { showErr("cl-err", er.message); });
            });
          }
          $("#hol-form").addEventListener("submit", function (e) {
            e.preventDefault();
            var day = val("hol-day"), name = val("hol-name");
            if (!day || !name) return showErr("hol-err", "Choose a date and name the occasion.");
            busy(e.submitter || $("#hol-form button"), sb.from("holidays").upsert({ day: day, name: name }).then(check)).then(function () { toast("Holiday added."); ui.route(); }, function (er) { showErr("hol-err", er.message); });
          });
          $$("[data-hol-del]", view).forEach(function (b) {
            b.addEventListener("click", function () {
              sb.from("holidays").delete().eq("day", b.getAttribute("data-hol-del")).then(check).then(function () { toast("Holiday removed."); ui.route(); }, function (er) { toast(er.message); });
            });
          });
          if (ttClass) loadTimetable(ttClass);
        });
        return (form ? form + '<div style="height:16px"></div>' : "") + list + (ttCard ? '<div style="height:16px"></div>' + ttCard : "") + '<div style="height:16px"></div>' + hol;
      });
    };
    function loadTimetable(cls) {
      var DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      sb.from("timetable").select("weekday, periods").eq("class_id", cls.id).then(check).then(function (rows) {
        var by = {}; rows.forEach(function (r) { by[r.weekday] = r.periods || []; });
        var list = '<datalist id="tt-subjects">' + (cls.subjects || []).concat(["Games", "Library", "Assembly", "Lunch"]).map(function (s) { return '<option value="' + esc(s) + '">'; }).join("") + "</datalist>";
        var head = "<tr><th>Day</th>" + [1, 2, 3, 4, 5, 6, 7, 8].map(function (p) { return "<th>P" + p + "</th>"; }).join("") + "</tr>";
        var body = DAYS.map(function (d, i) {
          return "<tr><th>" + d.slice(0, 3) + "</th>" + [0, 1, 2, 3, 4, 5, 6, 7].map(function (p) {
            return '<td><input list="tt-subjects" maxlength="40" data-tt-day="' + (i + 1) + '" data-tt-p="' + p + '" value="' + esc((by[i + 1] || [])[p] || "") + '" aria-label="' + d + " period " + (p + 1) + '" style="width:110px;min-height:34px;border:1px solid var(--border);border-radius:6px;padding:0 6px"></td>';
          }).join("") + "</tr>";
        }).join("");
        $("#tt-box").innerHTML = card("Timetable, " + esc(cls.id), list + '<div class="table-wrap"><table><thead>' + head + "</thead><tbody>" + body + "</tbody></table></div>" + errBox("tt-err") +
          '<div style="margin-top:12px"><button class="btn btn-primary" type="button" id="tt-save">Save timetable</button> <button class="btn btn-ghost" type="button" id="tt-close">Close</button></div><p class="muted" style="font-size:13px;margin-top:8px">Parents see the first six periods on their timetable page.</p>');
        $("#tt-close").addEventListener("click", function () { clState.tt = ""; ui.route(); });
        $("#tt-save").addEventListener("click", function (e) {
          var out = [];
          for (var d = 1; d <= 6; d++) {
            var periods = [];
            for (var p = 0; p < 8; p++) periods.push($('[data-tt-day="' + d + '"][data-tt-p="' + p + '"]').value.trim());
            while (periods.length && !periods[periods.length - 1]) periods.pop();
            out.push({ class_id: cls.id, weekday: d, periods: periods });
          }
          busy(e.target, sb.from("timetable").upsert(out, { onConflict: "class_id,weekday" }).then(check)).then(function () { toast("Timetable saved for " + cls.id + "."); }, function (er) { showErr("tt-err", er.message); });
        });
      }, function (er) { $("#tt-box").textContent = er.message; });
    }

    /* ======================================================================
       Fee setup (admin)
       ====================================================================== */
    var feeState = { student: "" };
    views["fee-setup"] = function () {
      var later = ui.laterFor();
      ui.setTitle("Fee setup", "Create instalments, correct amounts and record counter payments");
      var classForm = card("Add an instalment to a whole class",
        '<form id="fc-form" novalidate><div class="grid grid-2">' +
        fld("fc-class", "Class", '<select id="fc-class" required><option value="">Choose…</option>' + ui.classOptions("") + "</select>") +
        fld("fc-term", "Term", '<input id="fc-term" required maxlength="60" placeholder="e.g. Quarter 1 (Apr to Jun)">') +
        fld("fc-amount", "Amount (₹)", '<input id="fc-amount" type="number" min="0" step="1" required>') +
        fld("fc-due", "Due date", '<input id="fc-due" type="date" required>') + "</div>" +
        errBox("fc-err") + '<button class="btn btn-primary" type="submit">Add to every active student</button>' +
        '<p class="muted" style="font-size:13px;margin-top:8px">Students who already have this term keep their existing entry. To change one student, use the form on the right.</p></form>');
      var lookup = card("One student's fees",
        '<form id="fs-form" class="row-between" style="align-items:flex-end" novalidate><div class="field" style="margin:0;flex:1"><label for="fs-id">Student ID</label>' + inp("fs-id", 'maxlength="32" placeholder="e.g. S-24017"', feeState.student) + '</div><button class="btn btn-ghost" type="submit">Show</button></form>' +
        errBox("fs-err") + '<div id="fs-box"></div>');
      later(function () {
        $("#fc-form").addEventListener("submit", function (e) {
          e.preventDefault();
          var cls = val("fc-class"), term = val("fc-term"), amount = Number(val("fc-amount")), due = val("fc-due");
          if (!cls || !term || !due) return showErr("fc-err", "Choose a class, name the term and set a due date.");
          if (!(amount >= 0 && Math.floor(amount) === amount)) return showErr("fc-err", "Amount must be a whole number of rupees.");
          showErr("fc-err", "");
          busy(e.submitter || $("#fc-form button"), sb.from("students").select("id").eq("class_id", cls).eq("active", true).then(check).then(function (st) {
            if (!st.length) throw new Error("Class " + cls + " has no active students.");
            var rows = st.map(function (s) { return { student_id: s.id, term: term, amount: amount, due_on: due }; });
            return sb.from("fee_instalments").upsert(rows, { onConflict: "student_id,term", ignoreDuplicates: true }).select("id").then(check).then(function (ins) { return { all: st.length, added: ins.length }; });
          })).then(function (r) { toast(r.added + " of " + r.all + " students now have " + term + "."); }, function (er) { showErr("fc-err", er.message); });
        });
        $("#fs-form").addEventListener("submit", function (e) { e.preventDefault(); feeState.student = val("fs-id").toUpperCase(); loadFees(); });
        if (feeState.student) loadFees();
      });
      return Promise.resolve('<div class="grid grid-2">' + classForm + lookup + "</div>");
    };
    function loadFees() {
      var id = feeState.student, box = $("#fs-box");
      if (!id) return;
      Promise.all([
        sb.from("students").select("id, full_name, class_id").eq("id", id).maybeSingle().then(check),
        sb.from("fee_instalments").select("id, term, amount, due_on, paid_on, receipt_no").eq("student_id", id).order("due_on").then(check)
      ]).then(function (r) {
        if (!r[0]) { showErr("fs-err", "No student with ID " + id + "."); box.innerHTML = ""; return; }
        showErr("fs-err", "");
        var cell = 'style="min-height:34px;border:1px solid var(--border);border-radius:6px;padding:0 6px"';
        box.innerHTML = '<p style="margin:12px 0"><strong>' + esc(r[0].full_name) + "</strong> · " + esc(r[0].class_id) + "</p>" +
          table(["Term", "Amount", "Due", "Paid on", "Receipt", ""], r[1].map(function (f) {
            return '<tr data-fee="' + f.id + '"><td>' + esc(f.term) + '</td><td><input type="number" min="0" step="1" data-k="amount" value="' + f.amount + '" style="width:90px" ' + cell + '></td>' +
              '<td><input type="date" data-k="due_on" value="' + f.due_on + '" ' + cell + '></td><td><input type="date" data-k="paid_on" value="' + (f.paid_on || "") + '" ' + cell + '></td>' +
              '<td><input data-k="receipt_no" maxlength="40" value="' + esc(f.receipt_no || "") + '" style="width:120px" ' + cell + "></td>" +
              '<td><button class="btn btn-ghost" type="button"' + SM + ' data-fee-save>Save</button>' + (f.paid_on ? "" : ' <button class="btn btn-ghost" type="button"' + SM + " data-fee-del>Delete</button>") + "</td></tr>";
          }), "No instalments yet for this student.") +
          '<p class="muted" style="font-size:13px;margin-top:8px">To record a counter payment, fill in "Paid on" and the receipt number, then Save. Every change is kept in the audit log.</p>';
        $$("[data-fee-save]", box).forEach(function (b) {
          b.addEventListener("click", function () {
            var tr = b.closest("tr"), get = function (k) { return tr.querySelector('[data-k="' + k + '"]').value.trim(); };
            var rec = { amount: Number(get("amount")), due_on: get("due_on"), paid_on: get("paid_on") || null, receipt_no: get("receipt_no") || null };
            if (!(rec.amount >= 0 && Math.floor(rec.amount) === rec.amount)) return showErr("fs-err", "Amount must be a whole number of rupees.");
            if (!rec.due_on) return showErr("fs-err", "Every instalment needs a due date.");
            if (rec.paid_on && rec.paid_on > today()) return showErr("fs-err", "The payment date is in the future.");
            if (rec.paid_on && !rec.receipt_no) return showErr("fs-err", "Enter the receipt number for a payment.");
            showErr("fs-err", "");
            busy(b, sb.from("fee_instalments").update(rec).eq("id", tr.getAttribute("data-fee")).then(check)).then(function () { toast("Instalment saved."); loadFees(); }, function (er) { showErr("fs-err", er.message); });
          });
        });
        $$("[data-fee-del]", box).forEach(function (b) {
          b.addEventListener("click", function () {
            if (!confirm("Delete this unpaid instalment?")) return;
            busy(b, sb.from("fee_instalments").delete().eq("id", b.closest("tr").getAttribute("data-fee")).is("paid_on", null).then(check)).then(function () { toast("Instalment deleted."); loadFees(); }, function (er) { showErr("fs-err", er.message); });
          });
        });
      }, function (er) { showErr("fs-err", er.message); });
    }

    /* ======================================================================
       Accounts and sign-ins (admin)
       ====================================================================== */
    var acState = { role: "", q: "" };
    views.accounts = function () {
      var later = ui.laterFor();
      ui.setTitle("Accounts & sign-ins", "Create sign-ins, reset passwords and switch accounts off");
      return Promise.all([
        fetchAll("profiles", "id, login_id, role, full_name, phone", "login_id"),
        PortalAPI.accounts({ action: "list_status" }).catch(function () { return { disabled: {} }; }),
        PortalAPI.accounts({ action: "auth_settings" }).catch(function () { return null; })
      ]).then(function (r) {
        var people = r[0], disabled = (r[1] && r[1].disabled) || {}, settings = r[2];
        var signup = !settings ? '<div class="alert alert-info">Could not check the sign-up setting.</div>'
          : settings.signup_disabled ? '<div class="alert alert-info" style="background:var(--success-soft)">Public sign-up is <strong>off</strong>. Only the office can create sign-ins.</div>'
          : '<div class="alert alert-error"><strong>Public sign-up is ON.</strong> Anyone can create a sign-in (it would see nothing, but it should be off). Turn it off in Supabase: Authentication, Sign In / Providers, Email, untick "Allow new users to sign up".</div>';
        var q = acState.q.toLowerCase();
        var list = people.filter(function (p) { return (!acState.role || p.role === acState.role) && (!q || p.login_id.toLowerCase().indexOf(q) > -1 || p.full_name.toLowerCase().indexOf(q) > -1); });
        var shown = list.slice(0, 300);
        var rows = shown.map(function (p) {
          var off = !!disabled[p.id], self = p.id === ui.session.uid;
          return "<tr><td>" + esc(p.login_id) + "</td><td>" + esc(p.full_name) + "</td><td>" + esc(p.role) + "</td><td>" + esc(p.phone || "") + "</td><td>" + (off ? ui.badge("Switched off", "danger") : ui.badge("Active", "success")) + "</td><td>" +
            '<button class="btn btn-ghost" type="button"' + SM + ' data-ac-reset="' + esc(p.login_id) + '">Reset password</button>' +
            (self ? "" : ' <button class="btn btn-ghost" type="button"' + SM + ' data-ac-off="' + esc(p.login_id) + '" data-to="' + (off ? "0" : "1") + '">' + (off ? "Switch on" : "Switch off") + "</button>") + "</td></tr>";
        });
        var create = card("Create or update a sign-in",
          '<form id="ac-form" novalidate>' +
          fld("ac-id", "User ID", '<input id="ac-id" required maxlength="32" placeholder="Parent: admission no. (DPSV1001) · Student: S-… · Teacher: T-… · Office: A-…">') +
          fld("ac-role", "Role", '<select id="ac-role"><option value="parent">Parent</option><option value="student">Student</option><option value="staff">Teacher / staff</option><option value="admin">Office administrator (full access)</option></select>') +
          fld("ac-name", "Full name", '<input id="ac-name" required maxlength="100">') +
          fld("ac-phone", "Mobile (optional)", '<input id="ac-phone" inputmode="numeric" maxlength="14" placeholder="10-digit mobile">') +
          errBox("ac-err") + '<button class="btn btn-primary" type="submit">Save sign-in</button>' +
          '<p class="muted" style="font-size:13px;margin-top:8px">A new sign-in gets a random first password, shown once below. If the User ID already exists, only the name, role and mobile are updated. For many accounts at once, use Bulk import.</p></form>');
        var dir = card("All accounts (" + people.length + ")",
          signup + '<div class="row-between" style="margin:12px 0;align-items:flex-end">' +
          '<div class="field" style="margin:0;flex:1;min-width:160px"><label for="ac-q">Search</label>' + inp("ac-q", 'type="search"', acState.q) + "</div>" +
          '<div class="field" style="margin:0"><label for="ac-rf">Role</label><select id="ac-rf"><option value="">All</option>' + ["parent", "student", "staff", "admin"].map(function (x) { return opt(x, x, acState.role); }).join("") + "</select></div></div>" +
          table(["User ID", "Name", "Role", "Mobile", "Status", ""], rows, "No accounts match.") +
          (list.length > shown.length ? '<p class="muted" style="font-size:14px;margin-top:8px">Showing 300 of ' + list.length + ".</p>" : "") + '<div id="ac-msg"></div>');
        later(function () {
          $("#ac-q").addEventListener("change", function (e) { acState.q = e.target.value.trim(); ui.route(); });
          $("#ac-rf").addEventListener("change", function (e) { acState.role = e.target.value; ui.route(); });
          $("#ac-form").addEventListener("submit", function (e) {
            e.preventDefault();
            var a = { login_id: val("ac-id").toUpperCase(), role: val("ac-role"), full_name: val("ac-name"), phone: cleanPhone(val("ac-phone")) || null };
            if (!LOGIN.test(a.login_id)) return showErr("ac-err", "User ID: 2 to 32 letters, digits, dots, dashes or underscores.");
            if (!a.full_name) return showErr("ac-err", "Enter the full name.");
            if (a.phone && !PHONE.test(a.phone)) return showErr("ac-err", "Mobile must be a 10-digit Indian number.");
            if (a.role === "admin" && !confirm("Office administrators can see and change every record, including fees and accounts. Continue?")) return;
            showErr("ac-err", "");
            var form = $("#ac-form");
            busy(e.submitter || form.querySelector("button"), PortalAPI.accounts({ action: "create", accounts: [a] })).then(function (r) {
              var res = r.results[0];
              if (!res.ok) return showErr("ac-err", res.error);
              form.reset();
              showPassword(form, res.created ? res : null, res.login_id + " already existed: name, role and mobile updated.");
            }, function (er) { showErr("ac-err", er.message); });
          });
          $$("[data-ac-reset]", view).forEach(function (b) {
            b.addEventListener("click", function () {
              var id = b.getAttribute("data-ac-reset");
              if (!confirm("Give " + id + " a new random password? Their old password stops working.")) return;
              busy(b, PortalAPI.accounts({ action: "reset_password", login_id: id })).then(function (r) {
                var m = $("#ac-msg"); m.innerHTML = "";
                showPassword(m, { login_id: r.login_id, password: r.password });
                m.querySelector("strong").textContent = "Password reset.";
              }, function (er) { toast(er.message); });
            });
          });
          $$("[data-ac-off]", view).forEach(function (b) {
            b.addEventListener("click", function () {
              var id = b.getAttribute("data-ac-off"), off = b.getAttribute("data-to") === "1";
              if (off && !confirm("Switch off " + id + "? They cannot sign in until switched on again.")) return;
              busy(b, PortalAPI.accounts({ action: "set_disabled", login_id: id, disabled: off })).then(function () { toast(id + (off ? " switched off." : " switched on.")); ui.route(); }, function (er) { toast(er.message); });
            });
          });
        });
        return '<div class="grid grid-2" style="align-items:start">' + create + dir + "</div>";
      });
    };

    /* ======================================================================
       Bulk import (admin)
       ====================================================================== */
    var NUM = function (min, max, int) { return function (v) { var n = Number(v); if (v === "" || isNaN(n) || n < min || n > max || (int && Math.floor(n) !== n)) return null; return String(n); }; };
    var TYPES = {
      accounts: { label: "Sign-in accounts (parents, students, staff)", server: "accounts",
        cols: [["login_id", true, "DPSV1001"], ["role", true, "parent"], ["full_name", true, "Ramesh Sharma"], ["phone", false, "9876543210"], ["password", false, ""]],
        note: "Leave password empty to generate one. Roles: parent, student, staff, admin. A sign-in sheet with the new passwords is offered after import." },
      classes: { label: "Classes", cols: [["class_name", true, "IX"], ["section", true, "B"], ["annual_fee", false, "114000"], ["subjects", false, "English;Hindi;Mathematics;Science"], ["class_teacher_login_id", false, "T-0042"]],
        note: "Separate subjects with semicolons. The class teacher must already have a sign-in." },
      students: { label: "Students", cols: [["student_id", true, "S-24017"], ["full_name", true, "Aarav Sharma"], ["class_id", true, "IX-B"], ["roll_no", true, "9"], ["admission_no", false, "2017/0451"], ["dob", false, "12-03-2011"], ["house", false, ""], ["blood_group", false, "B+"], ["transport", false, "Route 7"], ["active", false, "yes"]],
        note: "Import classes first. Dates can be DD-MM-YYYY or YYYY-MM-DD. active: yes or no (no for students who have left)." },
      guardians: { label: "Parent–child links", cols: [["parent_login_id", true, "DPSV1001"], ["student_id", true, "S-24017"], ["relation", false, "Father"]],
        note: "Import sign-in accounts and students first." },
      staff: { label: "Staff details", cols: [["login_id", true, "T-0042"], ["designation", false, "PGT English"], ["department", false, "Senior School"], ["joined_on", false, "01-07-2014"], ["casual_leave", false, "8"], ["sick_leave", false, "10"], ["earned_leave", false, "0"]],
        note: "Each staff member needs a sign-in (role staff or admin) first." },
      attendance: { label: "Attendance history", cols: [["student_id", true, "S-24017"], ["date", true, "01-07-2026"], ["status", true, "P"]],
        note: "status: P (present), A (absent) or L (late). Present/Absent/Late in words also work." },
      fees: { label: "Fee instalments and payments", cols: [["student_id", true, "S-24017"], ["term", true, "Quarter 1 (Apr to Jun)"], ["amount", true, "28500"], ["due_on", true, "10-04-2026"], ["paid_on", false, "05-04-2026"], ["receipt_no", false, "R-10293"]],
        note: "Leave paid_on empty for unpaid instalments." },
      marks: { label: "Exam marks", cols: [["student_id", true, "S-24017"], ["exam", true, "Half-Yearly 2026"], ["subject", true, "English"], ["score", true, "78"], ["out_of", true, "100"]],
        note: "One row per student, exam and subject." },
      holidays: { label: "Holidays", cols: [["date", true, "15-08-2026"], ["name", true, "Independence Day"]] },
      timetable: { label: "Timetable", cols: [["class_id", true, "IX-B"], ["weekday", true, "Mon"], ["p1", false, "English"], ["p2", false, "Mathematics"], ["p3", false, ""], ["p4", false, ""], ["p5", false, ""], ["p6", false, ""], ["p7", false, ""], ["p8", false, ""]],
        note: "weekday: Mon to Sat (or 1 to 6)." }
    };
    var ALIASES = { name: "full_name", student_name: "full_name", roll: "roll_no", roll_number: "roll_no", date_of_birth: "dob", birth_date: "dob", class: "class_id",
      admission_number: "admission_no", mobile: "phone", phone_number: "phone", user_id: "login_id", relationship: "relation", parent_id: "parent_login_id", day: "date", marks: "score", max_marks: "out_of" };

    function clean(kind, raw) {
      // returns { row, error } with values normalised the way import_rows expects
      var r = {}, k, v;
      for (k in raw) r[k] = String(raw[k] == null ? "" : raw[k]).trim();
      var missing = TYPES[kind].cols.filter(function (c) { return c[1] && !r[c[0]] && !(kind === "classes" && c[0] === "class_id"); }).map(function (c) { return c[0]; });
      if (missing.length) return { error: "missing " + missing.join(", ") };
      function date(f, req) { if (!r[f]) { if (req) throw f + " is empty"; return; } v = normDate(r[f]); if (!v) throw f + " is not a date (use DD-MM-YYYY)"; r[f] = v; }
      function num(f, min, max, int) { if (!r[f]) return; v = NUM(min, max, int)(r[f].replace(/[₹,\s]/g, "")); if (v === null) throw f + " must be a number from " + min + " to " + max; r[f] = v; }
      try {
        if (r.student_id) { r.student_id = r.student_id.toUpperCase(); if (!SID.test(r.student_id)) throw "student_id has characters that are not allowed"; }
        if (kind === "accounts") {
          r.login_id = r.login_id.toUpperCase(); if (!LOGIN.test(r.login_id)) throw "login_id: 2 to 32 letters, digits, . - _";
          r.role = r.role.toLowerCase(); if (["parent", "student", "staff", "admin"].indexOf(r.role) < 0) throw "role must be parent, student, staff or admin";
          if (r.phone) { r.phone = cleanPhone(r.phone); if (!PHONE.test(r.phone)) throw "phone is not a 10-digit mobile number"; }
          if (r.password && r.password.length < 10) throw "password shorter than 10 characters";
        } else if (kind === "classes") {
          r.class_name = r.class_name.toUpperCase(); r.section = r.section.toUpperCase(); r.class_id = r.class_name + "-" + r.section;
          if (!CLASSID.test(r.class_id)) throw "class_name up to 6 letters/digits, section up to 4";
          num("annual_fee", 0, 10000000, true);
        } else if (kind === "students") {
          r.class_id = r.class_id.toUpperCase().replace(/\s+/g, ""); if (!CLASSID.test(r.class_id)) throw "class_id should look like IX-B";
          num("roll_no", 1, 999, true); date("dob");
          if (r.blood_group) { r.blood_group = r.blood_group.toUpperCase().replace(/\s|VE$/g, "").replace("POS", "+").replace("NEG", "-"); if (["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].indexOf(r.blood_group) < 0) throw "blood_group not recognised"; }
          if (r.active) { v = r.active.toLowerCase(); if (["yes", "y", "true", "1", "active"].indexOf(v) > -1) r.active = "true"; else if (["no", "n", "false", "0", "left", "inactive"].indexOf(v) > -1) r.active = "false"; else throw "active must be yes or no"; }
          if (r.full_name.length > 100) throw "full_name longer than 100 characters";
        } else if (kind === "guardians") {
          r.parent_login_id = r.parent_login_id.toUpperCase();
        } else if (kind === "staff") {
          r.login_id = r.login_id.toUpperCase(); date("joined_on"); num("casual_leave", 0, 365, true); num("sick_leave", 0, 365, true); num("earned_leave", 0, 365, true);
        } else if (kind === "attendance") {
          date("date", true);
          v = r.status.toUpperCase(); v = { PRESENT: "P", ABSENT: "A", LATE: "L" }[v] || v;
          if (["P", "A", "L"].indexOf(v) < 0) throw "status must be P, A or L"; r.status = v;
        } else if (kind === "fees") {
          num("amount", 0, 10000000, true); date("due_on", true); date("paid_on");
          if (r.term.length > 60) throw "term longer than 60 characters";
        } else if (kind === "marks") {
          num("score", 0, 999, false); num("out_of", 1, 999, false);
          if (Number(r.score) > Number(r.out_of)) throw "score is more than out_of";
        } else if (kind === "holidays") {
          date("date", true);
        } else if (kind === "timetable") {
          r.class_id = r.class_id.toUpperCase().replace(/\s+/g, "");
          v = r.weekday.slice(0, 3).toLowerCase(); v = { mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 }[v] || Number(r.weekday);
          if (!(v >= 1 && v <= 6)) throw "weekday must be Mon to Sat"; r.weekday = String(v);
        }
      } catch (e) { return { error: String(e) }; }
      return { row: r };
    }

    // RFC 4180 CSV with "quoted, fields" and doubled "" quotes; detects , ; or tab separators.
    function parseCSV(text) {
      text = text.replace(/^﻿/, "");
      var first = text.split(/\r?\n/, 1)[0] || "";
      var sep = [",", ";", "\t"].sort(function (a, b) { return first.split(b).length - first.split(a).length; })[0];
      var rows = [], row = [], cur = "", q = false;
      for (var i = 0; i < text.length; i++) {
        var ch = text[i];
        if (q) {
          if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
          else cur += ch;
        } else if (ch === '"') q = true;
        else if (ch === sep) { row.push(cur); cur = ""; }
        else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
        else cur += ch;
      }
      if (cur !== "" || row.length) { row.push(cur); rows.push(row); }
      return rows.filter(function (r) { return r.some(function (c) { return c.trim() !== ""; }); });
    }

    var imp = { kind: "students", file: "", rows: [], report: null, phase: "" };
    views["import"] = function () {
      var later = ui.laterFor();
      ui.setTitle("Bulk import", "Bring in past records from spreadsheets, safely");
      return sb.from("import_batches").select("at, kind, file_name, total, inserted, updated, profiles:imported_by(login_id)").order("at", { ascending: false }).limit(15).then(check).then(function (hist) {
        var t = TYPES[imp.kind];
        var steps = card("1. Choose what you are importing",
          fld("im-kind", "Type of records", '<select id="im-kind">' + Object.keys(TYPES).map(function (k) { return opt(k, TYPES[k].label, imp.kind); }).join("") + "</select>") +
          '<p style="margin:0 0 8px"><strong>Columns:</strong> ' + t.cols.map(function (c) { return "<code>" + c[0] + "</code>" + (c[1] ? "*" : ""); }).join(", ") + '</p><p class="muted" style="font-size:14px">* required. ' + esc(t.note || "") + "</p>" +
          '<button class="btn btn-ghost" type="button" id="im-template">Download a template</button>' +
          '<p class="muted" style="font-size:13px;margin-top:12px">Suggested order for a fresh start: sign-in accounts for staff, classes, students, sign-in accounts for parents, parent–child links, then fees, marks and attendance history. Re-importing a file is safe: existing records are updated, never duplicated.</p>');
        var pick = card("2. Pick the file",
          '<div class="field"><label for="im-file">CSV file (from Excel: File, Save As, "CSV UTF-8")</label><input id="im-file" type="file" accept=".csv,.txt,text/csv"></div>' +
          errBox("im-err") + '<div id="im-report"></div>');
        var hrows = hist.map(function (h) { return "<tr><td>" + esc(new Date(h.at).toLocaleString("en-IN")) + "</td><td>" + esc(TYPES[h.kind] ? TYPES[h.kind].label : h.kind) + "</td><td>" + esc(h.file_name || "") + '</td><td class="num">' + h.inserted + '</td><td class="num">' + h.updated + "</td><td>" + esc(h.profiles ? h.profiles.login_id : "") + "</td></tr>"; });
        var history = card("Recent imports", table(["When", "Type", "File", "New", "Updated", "By"], hrows, "No imports yet."));
        later(function () {
          $("#im-kind").addEventListener("change", function (e) { imp = { kind: e.target.value, rows: [], report: null }; ui.route(); });
          $("#im-template").addEventListener("click", function () {
            var cols = t.cols.map(function (c) { return c[0]; }), ex = {};
            t.cols.forEach(function (c) { ex[c[0]] = c[2]; });
            download("dpsv-" + imp.kind + "-template.csv", toCSV(cols, [ex]));
          });
          $("#im-file").addEventListener("change", function (e) { var f = e.target.files[0]; if (f) readFile(f); });
          if (imp.report) renderReport();
        });
        return '<div class="grid grid-2" style="align-items:start">' + steps + pick + '</div><div style="height:16px"></div>' + history;
      });
    };
    function readFile(f) {
      imp.file = f.name; imp.report = null; imp.rows = [];
      if (/\.xlsx?$/i.test(f.name)) return showErr("im-err", "This is an Excel file. In Excel choose File, Save As, \"CSV UTF-8 (comma delimited)\", then pick the .csv file here.");
      if (f.size > 25 * 1024 * 1024) return showErr("im-err", "The file is larger than 25 MB. Split it into smaller files.");
      showErr("im-err", "");
      var reader = new FileReader();
      reader.onerror = function () { showErr("im-err", "Could not read the file."); };
      reader.onload = function () {
        var grid = parseCSV(String(reader.result));
        if (grid.length < 2) return showErr("im-err", "The file has no data rows under the header row.");
        var head = grid[0].map(function (h) { h = h.trim().toLowerCase().replace(/[\s\-\.]+/g, "_").replace(/[^a-z0-9_]/g, ""); return ALIASES[h] || h; });
        var known = TYPES[imp.kind].cols.map(function (c) { return c[0]; });
        var unknown = head.filter(function (h) { return h && known.indexOf(h) < 0; });
        var missing = TYPES[imp.kind].cols.filter(function (c) { return c[1] && head.indexOf(c[0]) < 0 && !(imp.kind === "classes" && c[0] === "class_id"); }).map(function (c) { return c[0]; });
        if (missing.length) return showErr("im-err", "The header row is missing: " + missing.join(", ") + ". Download the template to see the expected columns.");
        if (grid.length - 1 > 200000) return showErr("im-err", "More than 200,000 rows. Split the file.");
        var errors = [], rows = [];
        grid.slice(1).forEach(function (cells, i) {
          var raw = {}; head.forEach(function (h, j) { if (known.indexOf(h) > -1) raw[h] = cells[j]; });
          var c = clean(imp.kind, raw);
          if (c.error) errors.push({ line: i + 2, message: c.error }); else { c.row.__line = i + 2; rows.push(c.row); }
        });
        imp.rows = rows;
        imp.report = { total: grid.length - 1, unknown: unknown, local: errors, server: null };
        renderReport();
        if (!errors.length) dryRun();
      };
      reader.readAsText(f, "utf-8");
    }
    function stripLine(r) { var o = {}; for (var k in r) if (k !== "__line") o[k] = r[k]; return o; }
    function runServer(commit) {
      var kind = imp.kind, file = imp.file, rows = imp.rows;
      var size = kind === "accounts" ? 100 : 1000;
      var parts = chunks(rows, size), agg = { inserted: 0, updated: 0, errors: [], done: 0, passwords: [] };
      function step(i) {
        if (i >= parts.length) return Promise.resolve(agg);
        imp.phase = (commit ? "Importing" : "Checking") + " rows " + (i * size + 1) + " to " + Math.min((i + 1) * size, rows.length) + " of " + rows.length + "…";
        renderReport();
        var part = parts[i], p;
        if (kind === "accounts") {
          p = commit ? PortalAPI.accounts({ action: "create", accounts: part.map(stripLine) }).then(function (r) {
                r.results.forEach(function (x, j) {
                  if (!x.ok) agg.errors.push({ line: part[j].__line, message: x.error });
                  else { if (x.created) { agg.inserted++; agg.passwords.push({ login_id: x.login_id, role: part[j].role, full_name: part[j].full_name, password: x.password }); } else agg.updated++; }
                });
              })
            : sb.from("profiles").select("login_id").in("login_id", part.map(function (x) { return x.login_id; })).then(check).then(function (ex) {
                var have = {}; ex.forEach(function (x) { have[x.login_id] = 1; });
                part.forEach(function (x) { if (have[x.login_id]) agg.updated++; else agg.inserted++; });
              });
        } else {
          p = sb.rpc("import_rows", { p_kind: kind, p_rows: part.map(stripLine), p_commit: commit, p_file_name: file }).then(check).then(function (r) {
            agg.inserted += r.inserted; agg.updated += r.updated;
            r.errors.forEach(function (x) { agg.errors.push({ line: part[x.row - 1].__line, message: x.message }); });
            if (commit && !r.committed) throw Object.assign(new Error("stopped"), { partial: true });
          });
        }
        return p.then(function () { agg.done = i + 1; return step(i + 1); });
      }
      return step(0).catch(function (e) { if (e.partial) return agg; throw e; });
    }
    function dupCheck() {
      var keyCols = { students: ["student_id"], accounts: ["login_id"], classes: ["class_id"], guardians: ["parent_login_id", "student_id"], staff: ["login_id"],
        attendance: ["student_id", "date"], fees: ["student_id", "term"], marks: ["student_id", "exam", "subject"], holidays: ["date"], timetable: ["class_id", "weekday"] }[imp.kind];
      var seen = {}, errs = [];
      imp.rows.forEach(function (r) {
        var k = keyCols.map(function (c) { return r[c]; }).join("|");
        if (seen[k]) errs.push({ line: r.__line, message: "same record as line " + seen[k] + " (" + keyCols.join(" + ") + ")" }); else seen[k] = r.__line;
      });
      return errs;
    }
    function dryRun() {
      var dups = dupCheck();
      if (dups.length) { imp.report.local = dups; renderReport(); return; }
      runServer(false).then(function (agg) { imp.phase = ""; imp.report.server = agg; renderReport(); },
        function (e) { imp.phase = ""; showErr("im-err", e.message); renderReport(); });
    }
    function renderReport() {
      var box = $("#im-report"); if (!box) return;
      var rep = imp.report; if (!rep) { box.innerHTML = ""; return; }
      var html = '<p style="margin:12px 0 4px"><strong>' + esc(imp.file) + "</strong>: " + rep.total + " data rows.</p>";
      if (rep.unknown.length) html += '<p class="muted" style="font-size:14px">Ignored columns: ' + esc(rep.unknown.join(", ")) + "</p>";
      var errs = rep.local.length ? rep.local : rep.server ? rep.server.errors : [];
      if (imp.phase) html += '<div class="alert alert-info" role="status">' + esc(imp.phase) + "</div>";
      if (errs.length) {
        var alreadySaved = rep.committed && (rep.committed.inserted || rep.committed.updated || (rep.committed.passwords && rep.committed.passwords.length));
        html += '<div class="alert alert-error" role="alert"><strong>' + errs.length + " row" + (errs.length > 1 ? "s need" : " needs") + " fixing.</strong> " +
          (alreadySaved ? "Earlier rows in this file were saved. Download the sign-in sheet below if accounts were created, then correct the rest and import again (re-importing is safe)." : "Nothing has been imported. Correct the file and pick it again.") + "</div>" +
          table(["Line", "Problem"], errs.slice(0, 100).map(function (e) { return '<tr><td class="num">' + e.line + "</td><td>" + esc(e.message) + "</td></tr>"; })) +
          (errs.length > 100 ? '<p class="muted" style="font-size:14px">First 100 shown.</p>' : "") +
          '<button class="btn btn-ghost" type="button" id="im-errcsv" style="margin-top:8px">Download the problem list</button>';
      } else if (rep.server && !rep.committed) {
        html += '<div class="alert alert-info" role="status" style="background:var(--success-soft)"><strong>Dry run passed.</strong> ' + rep.server.inserted + " new and " + rep.server.updated + " existing records would be updated. Nothing has been saved yet.</div>" +
          '<button class="btn btn-primary" type="button" id="im-go">Import ' + imp.rows.length + " rows now</button>";
      }
      if (rep.committed) {
        html += '<div class="alert alert-info" role="status" style="background:var(--success-soft)"><strong>Imported.</strong> ' + rep.committed.inserted + " new, " + rep.committed.updated + " updated.</div>";
        if (rep.committed.passwords.length) html += '<div class="alert alert-error" role="note">This sheet holds first passwords. Hand them out privately and delete the file afterwards.</div><button class="btn btn-primary" type="button" id="im-pw">Download sign-in sheet (' + rep.committed.passwords.length + ")</button>";
      }
      box.innerHTML = html;
      if ($("#im-errcsv")) $("#im-errcsv").addEventListener("click", function () { download("import-problems-" + imp.file.replace(/\.\w+$/, "") + ".csv", toCSV(["line", "message"], errs)); });
      if ($("#im-pw")) $("#im-pw").addEventListener("click", function () { download("sign-in-sheet-" + today() + ".csv", toCSV(["login_id", "role", "full_name", "password"], rep.committed.passwords)); });
      if ($("#im-go")) $("#im-go").addEventListener("click", function (e) {
        if (!confirm("Import " + imp.rows.length + " rows into the live school records?")) return;
        e.target.disabled = true;
        runServer(true).then(function (agg) {
          imp.phase = "";
          if (agg.errors.length) {
            rep.server = agg;
            var partsN = chunks(imp.rows, imp.kind === "accounts" ? 100 : 1000).length;
            rep.server.errors.unshift({ line: 0, message: "Stopped after " + agg.done + " of " + partsN + " parts. Earlier parts were saved; re-importing the corrected file is safe." });
            if (agg.inserted || agg.updated || agg.passwords.length) rep.committed = agg;
          } else rep.committed = agg;
          renderReport();
        }, function (er) { imp.phase = ""; e.target.disabled = false; showErr("im-err", er.message); renderReport(); });
      });
    }

    /* ======================================================================
       Audit log and backup (admin)
       ====================================================================== */
    var auState = { table: "" };
    var BACKUP_TABLES = ["profiles", "classes", "students", "guardians", "staff", "staff_classes", "attendance", "holidays", "homework", "homework_status", "timetable", "fee_instalments", "payments", "marks", "notices", "leave_requests", "enquiries", "import_batches", "audit_log"];
    views.audit = function () {
      var later = ui.laterFor();
      ui.setTitle("Audit log & backup", "Who changed what, and a full copy of the school's records");
      var q = sb.from("audit_log").select("at, actor, table_name, op, row_key, old_row, new_row").order("at", { ascending: false }).limit(200);
      if (auState.table) q = q.eq("table_name", auState.table);
      return Promise.all([q.then(check), fetchAll("profiles", "id, login_id")]).then(function (r) {
        var who = {}; r[1].forEach(function (p) { who[p.id] = p.login_id; });
        function changes(e) {
          if (e.op !== "UPDATE" || !e.old_row || !e.new_row) return "";
          return Object.keys(e.new_row).filter(function (k) { return JSON.stringify(e.old_row[k]) !== JSON.stringify(e.new_row[k]) && ["marked_at", "entered_at"].indexOf(k) < 0; })
            .map(function (k) { return k + ": " + JSON.stringify(e.old_row[k]) + " → " + JSON.stringify(e.new_row[k]); }).join("; ");
        }
        var rows = r[0].map(function (e) {
          return "<tr><td>" + esc(new Date(e.at).toLocaleString("en-IN")) + "</td><td>" + esc(who[e.actor] || (e.actor ? "removed account" : "system")) + "</td><td>" + esc(e.table_name) + "</td><td>" + esc(e.op) + "</td><td>" + esc(e.row_key) + '</td><td style="white-space:normal;font-size:13px">' + esc(changes(e)) + "</td></tr>";
        });
        var tables = ["profiles", "classes", "students", "guardians", "staff", "attendance", "fee_instalments", "marks", "notices", "leave_requests", "holidays", "timetable", "homework", "auth.users"];
        var log = card("Recent changes",
          '<div class="field" style="max-width:260px"><label for="au-t">Records</label><select id="au-t"><option value="">Everything</option>' + tables.map(function (t) { return opt(t, t, auState.table); }).join("") + "</select></div>" +
          table(["When", "By", "Records", "Action", "Which", "What changed"], rows, "No changes recorded yet.") +
          '<p class="muted" style="font-size:13px;margin-top:8px">The latest 200 entries. The log cannot be edited or deleted from the portal. First-time attendance marking is not logged; corrections are.</p>');
        var backup = card("Backup",
          '<p>Download a complete copy of every table you can see, as one JSON file. Keep it somewhere safe and private (it contains children\'s personal data), for example an encrypted drive in the school office.</p>' +
          '<button class="btn btn-primary" type="button" id="bk-json">Download full backup</button> <span class="muted" id="bk-status" role="status"></span>' +
          '<div class="field" style="margin-top:16px"><label for="bk-t">Or one table as CSV (opens in Excel)</label><select id="bk-t">' + BACKUP_TABLES.map(function (t) { return opt(t); }).join("") + '</select></div><button class="btn btn-ghost" type="button" id="bk-csv">Download CSV</button>' +
          '<p class="muted" style="font-size:13px;margin-top:12px">Take a backup at least once a week and before any large import. See docs/BACKUPS.md for automatic backups and restoring.</p>');
        later(function () {
          $("#au-t").addEventListener("change", function (e) { auState.table = e.target.value; ui.route(); });
          $("#bk-json").addEventListener("click", function (e) {
            var out = { exported_at: new Date().toISOString(), exported_by: ui.session.userId, tables: {} }, st = $("#bk-status");
            var btn = e.target; btn.disabled = true;
            BACKUP_TABLES.reduce(function (p, t) {
              return p.then(function () { st.textContent = "Reading " + t + "…"; return fetchAll(t).then(function (rows) { out.tables[t] = rows; }); });
            }, Promise.resolve()).then(function () {
              download("dpsv-backup-" + today() + ".json", JSON.stringify(out), "application/json");
              st.textContent = "Done: " + Object.keys(out.tables).map(function (t) { return out.tables[t].length; }).reduce(function (a, b) { return a + b; }, 0) + " rows.";
              btn.disabled = false;
            }, function (er) { st.textContent = ""; btn.disabled = false; toast(er.message); });
          });
          $("#bk-csv").addEventListener("click", function (e) {
            var t = $("#bk-t").value;
            busy(e.target, fetchAll(t)).then(function (rows) {
              if (!rows.length) { toast("That table is empty."); return; }
              download("dpsv-" + t + "-" + today() + ".csv", toCSV(Object.keys(rows[0]), rows));
            }, function (er) { toast(er.message); });
          });
        });
        return log + '<div style="height:16px"></div>' + backup;
      });
    };

    return { nav: nav, views: views };
  };
})();
