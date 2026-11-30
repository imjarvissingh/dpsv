/*
 * Live data layer: the same window.PortalAPI the screens use in demo mode, backed by Supabase.
 * Access control is enforced by the database (supabase/schema.sql row level security);
 * nothing here is trusted for security, it only shapes data for the screens.
 */
(function () {
  "use strict";
  var cfg = window.DPSV_CONFIG;
  var REMEMBER_KEY = "dpsv.remember";

  // Sessions go to localStorage only when "Keep me signed in" was ticked; otherwise to this tab.
  function store() {
    var remember = false;
    try { remember = localStorage.getItem(REMEMBER_KEY) === "1"; } catch (e) {}
    return remember ? localStorage : sessionStorage;
  }
  var authStorage = {
    getItem: function (k) { try { return sessionStorage.getItem(k) || localStorage.getItem(k); } catch (e) { return null; } },
    setItem: function (k, v) { try { store().setItem(k, v); } catch (e) {} },
    removeItem: function (k) { try { sessionStorage.removeItem(k); localStorage.removeItem(k); } catch (e) {} }
  };

  var sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
    auth: { storage: authStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
  });

  var current = null;     // shaped session, see init()
  var classCache = [];
  var DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  // Database errors in words a school office can act on. The server stays the judge of what is allowed.
  function friendly(err) {
    var code = err.code || "", msg = err.message || "";
    if (code === "23505") return "That record already exists (same ID or same class and roll number).";
    if (code === "23503") return "That refers to a record that does not exist yet, or is still used by other records.";
    if (code === "23514" || code === "22P02" || code === "22007" || code === "22008") return "A value is not in the allowed format or range. Check the highlighted fields and dates.";
    if (code === "23502") return "A required field is empty.";
    if (code === "42501" || /row-level security/i.test(msg)) return "You do not have permission to do that.";
    if (code === "PGRST301" || /JWT expired/i.test(msg)) return "Your session has expired. Sign out and sign in again.";
    if (code === "P0001") return msg;  // messages raised by the database's own rules are already plain
    if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return "Can't reach the school server. Check your internet connection and try again.";
    return msg || "The server refused that request.";
  }
  function check(res) {
    if (res.error) { var e = new Error(friendly(res.error)); e.code = res.error.code; throw e; }
    return res.data;
  }
  function iso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function today() { return iso(new Date()); }
  function fmtDob(v) { if (!v) return ""; var p = v.split("-"); return +p[2] + " " + MONTHS[+p[1] - 1].slice(0, 3) + " " + p[0]; }
  function sessionStart() { var d = new Date(); var y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; return y + "-04-01"; }
  function shapeClass(c) { return { key: c.id, className: c.class_name, section: c.section, fee: c.annual_fee, subjects: c.subjects || [] }; }

  function loadSession(user) {
    return sb.from("profiles").select("id, login_id, role, full_name").eq("id", user.id).maybeSingle().then(check).then(function (p) {
      if (!p) throw new Error("This sign-in has no school profile yet. Ask the school office to finish setting up your account.");
      var ids;
      if (p.role === "parent") ids = sb.from("guardians").select("student_id").eq("parent_id", p.id).then(check).then(function (r) { return r.map(function (x) { return x.student_id; }); });
      else if (p.role === "student") ids = sb.from("students").select("id").eq("profile_id", p.id).then(check).then(function (r) { return r.map(function (x) { return x.id; }); });
      else ids = sb.from("classes").select("*").order("id").then(check).then(function (r) { classCache = r.map(shapeClass); return []; });
      return ids.then(function (students) {
        current = { uid: p.id, userId: p.login_id, role: p.role === "admin" ? "staff" : p.role, isAdmin: p.role === "admin",
                    canAdmin: p.role === "admin", name: p.full_name, students: students, mode: "live" };
        return current;
      });
    });
  }

  function classStudents(classKey) {
    return sb.from("students").select("id").eq("class_id", classKey).eq("active", true).then(check)
      .then(function (r) { return r.map(function (x) { return x.id; }); });
  }

  var API = {
    mode: "live",
    today: today,
    init: function () {
      return sb.auth.getSession().then(function (r) {
        var s = r.data && r.data.session;
        return s ? loadSession(s.user).catch(function () { return null; }) : null;
      });
    },
    session: function () { return current; },
    classes: function () { return classCache.slice(); },

    login: function (userId, password, role, remember) {
      try { localStorage.setItem(REMEMBER_KEY, remember ? "1" : "0"); } catch (e) {}
      var generic = { ok: false, error: "That User ID and password don't match. Check them and try again." };
      var id = String(userId || "").trim().toUpperCase();
      if (!/^[A-Z0-9][A-Z0-9._-]{1,31}$/.test(id)) return Promise.resolve(generic);
      // Every sign-in email is derived from the User ID, so nothing needs to be looked up first.
      var email = id.toLowerCase() + "@" + (cfg.accountEmailDomain || "portal.dpsvaranasi.invalid");
      return Promise.resolve().then(function () {
        return sb.auth.signInWithPassword({ email: email, password: password }).then(function (a) {
          if (a.error) {
            if (a.error.status === 400) return generic;
            if (a.error.status === 429) return { ok: false, error: "Too many sign-in attempts. Wait a few minutes and try again." };
            return { ok: false, error: "Can't reach the school server right now. Please try again in a minute." };
          }
          return loadSession(a.data.user).then(function (s) {
            if (s.role !== role) {
              return sb.auth.signOut().then(function () {
                return { ok: false, error: "This is a " + s.role + " account. Choose the " + s.role[0].toUpperCase() + s.role.slice(1) + " tab and sign in again." };
              });
            }
            return { ok: true, session: s };
          }, function (e) { return sb.auth.signOut().then(function () { return { ok: false, error: e.message }; }); });
        });
      });
    },
    logout: function () { current = null; return sb.auth.signOut(); },

    /* ---------- family side ---------- */
    student: function (id) {
      var now = new Date(), y = now.getFullYear(), m = now.getMonth();
      var monthStart = iso(new Date(y, m, 1)), monthEnd = iso(new Date(y, m + 1, 0));
      return sb.from("students").select("*, classes(id, class_name, section, class_teacher, profiles:class_teacher(full_name))").eq("id", id).maybeSingle().then(check).then(function (s) {
        if (!s) return null;
        var c = s.classes || {};
        return Promise.all([
          sb.from("attendance").select("day, status").eq("student_id", id).gte("day", sessionStart()).then(check),
          sb.from("holidays").select("day").gte("day", monthStart).lte("day", monthEnd).then(check),
          sb.from("homework").select("id, subject, title, due_on").eq("class_id", s.class_id).gte("due_on", iso(new Date(Date.now() - 14 * 864e5))).order("due_on").then(check),
          sb.from("homework_status").select("homework_id, status").eq("student_id", id).then(check),
          sb.from("fee_instalments").select("term, amount, due_on, paid_on, receipt_no").eq("student_id", id).order("due_on").then(check),
          sb.from("marks").select("exam, subject, score, out_of, entered_at").eq("student_id", id).order("entered_at", { ascending: false }).then(check),
          sb.from("timetable").select("weekday, periods").eq("class_id", s.class_id).order("weekday").then(check)
        ]).then(function (r) {
          var att = r[0], hol = r[1], hw = r[2], hws = r[3], fees = r[4], marks = r[5], tt = r[6];
          var byDay = {}; att.forEach(function (a) { byDay[a.day] = a.status; });
          var holidays = {}; hol.forEach(function (h) { holidays[h.day] = true; });
          var days = "";
          for (var d = 1; d <= new Date(y, m + 1, 0).getDate(); d++) {
            var key = iso(new Date(y, m, d));
            days += byDay[key] || (new Date(y, m, d).getDay() === 0 || holidays[key] ? "H" : "N");
          }
          var statusOf = {}; hws.forEach(function (h) { statusOf[h.homework_id] = h.status; });
          var exams = [], byExam = {};
          marks.forEach(function (mk) {
            if (!byExam[mk.exam]) { byExam[mk.exam] = { exam: mk.exam, subjects: [], outOf: Number(mk.out_of) }; exams.push(byExam[mk.exam]); }
            byExam[mk.exam].subjects.push([mk.subject, Number(mk.score)]);
          });
          return {
            id: s.id, name: s.full_name, className: c.class_name, section: c.section, roll: s.roll_no,
            admissionNo: s.admission_no || "", dob: fmtDob(s.dob), house: s.house || "", bloodGroup: s.blood_group || "",
            transport: s.transport || "", classTeacher: (c.profiles && c.profiles.full_name) || "",
            attendance: { present: att.filter(function (a) { return a.status !== "A"; }).length, total: att.length },
            month: { label: MONTHS[m] + " " + y, startDow: new Date(y, m, 1).getDay(), days: days },
            homework: hw.map(function (h) { return { subject: h.subject, title: h.title, due: h.due_on, status: statusOf[h.id] || "pending" }; }),
            fees: fees.map(function (f) { return { id: f.id, term: f.term, amount: f.amount, due: f.due_on, paid: f.paid_on, receipt: f.receipt_no }; }),
            results: exams,
            timetable: tt.map(function (t) { var p = (t.periods || []).slice(0, 6); while (p.length < 6) p.push(""); return [DAYS[t.weekday - 1]].concat(p); })
          };
        });
      });
    },
    students: function (ids) { return Promise.all(ids.map(API.student)).then(function (l) { return l.filter(Boolean); }); },
    notices: function () {
      return sb.from("notices").select("id, posted_on, title, body, tag, is_public").order("posted_on", { ascending: false }).order("id", { ascending: false }).limit(50).then(check)
        .then(function (r) { return r.map(function (n) { return { id: n.id, date: n.posted_on, title: n.title, body: n.body, tag: n.tag, isPublic: n.is_public }; }); });
    },
    payFee: function (studentId, instalmentId) {
      var payments = (cfg.payments || {});
      if (!payments.enabled || !payments.razorpayKeyId) {
        return Promise.resolve({ ok: false, unconfigured: true, error: "Online payments are not configured yet. Please pay at the school office." });
      }
      return sb.functions.invoke("payments", { body: { instalment_id: Number(instalmentId) } }).then(function (r) {
        if (r.error) {
          var ctx = r.error.context;
          if (ctx && typeof ctx.json === "function") {
            return ctx.json().then(function (b) { return { ok: false, error: (b && b.error) || r.error.message }; }, function () { return { ok: false, error: r.error.message }; });
          }
          return { ok: false, error: friendly(r.error) };
        }
        var d = r.data || {};
        if (d.error) return { ok: false, error: d.error };
        return { ok: true, order: d };
      });
    },

    /* ---------- staff side ---------- */
    staffMe: function () {
      return Promise.all([
        sb.from("staff").select("*").eq("profile_id", current.uid).maybeSingle().then(check),
        sb.from("classes").select("id").eq("class_teacher", current.uid).then(check)
      ]).then(function (r) {
        var s = r[0] || {};
        return { id: current.userId, name: current.name, designation: s.designation || (current.isAdmin ? "Administrator" : "Staff"),
                 department: s.department || "", joined: s.joined_on, classTeacherOf: r[1][0] ? r[1][0].id : null,
                 leaveBalance: { casual: s.casual_leave || 0, sick: s.sick_leave || 0, earned: s.earned_leave || 0 } };
      });
    },
    staffList: function () {
      return Promise.all([
        sb.from("profiles").select("id, login_id, full_name, phone, role, staff(designation, department)").in("role", ["staff", "admin"]).order("full_name").then(check),
        sb.from("classes").select("id, class_teacher").then(check)
      ]).then(function (r) {
        var ct = {}; r[1].forEach(function (c) { if (c.class_teacher) ct[c.class_teacher] = c.id; });
        return r[0].map(function (p) {
          var st = Array.isArray(p.staff) ? p.staff[0] : p.staff;
          return { id: p.login_id, name: p.full_name, designation: (st && st.designation) || (p.role === "admin" ? "Administrator" : ""),
                   department: (st && st.department) || "", classTeacherOf: ct[p.id] || null, phone: p.phone || "" };
        });
      });
    },
    roster: function (classKey) {
      var q = sb.from("students").select("id, full_name, class_id, roll_no, guardians(profiles(full_name, phone))").eq("active", true);
      if (classKey) q = q.eq("class_id", classKey);
      return q.order("class_id").order("roll_no").then(check).then(function (r) {
        return r.map(function (s) {
          var g = (s.guardians && s.guardians[0] && s.guardians[0].profiles) || {};
          return { id: s.id, name: s.full_name, classKey: s.class_id, roll: s.roll_no, guardian: g.full_name || "", phone: g.phone || "" };
        });
      });
    },
    attendanceFor: function (date, classKey) {
      return classStudents(classKey).then(function (ids) {
        if (!ids.length) return null;
        return sb.from("attendance").select("student_id, status").eq("day", date).in("student_id", ids).then(check).then(function (r) {
          if (!r.length) return null;
          var out = {}; r.forEach(function (a) { out[a.student_id] = a.status; }); return out;
        });
      });
    },
    saveAttendance: function (date, classKey, marks) {
      var rows = Object.keys(marks).map(function (id) { return { student_id: id, day: date, status: marks[id] }; });
      return sb.from("attendance").upsert(rows, { onConflict: "student_id,day" }).then(check).then(function () { return { ok: true }; });
    },
    feeReport: function () {
      return Promise.all([
        sb.from("students").select("id, full_name, class_id").eq("active", true).then(check),
        sb.from("fee_instalments").select("student_id, term, amount, due_on, paid_on").then(check)
      ]).then(function (r) {
        var now = today(), byStudent = {};
        r[1].forEach(function (f) { (byStudent[f.student_id] = byStudent[f.student_id] || []).push(f); });
        return r[0].map(function (s) {
          var list = byStudent[s.id] || [];
          var due = list.filter(function (f) { return !f.paid_on && f.due_on <= now; });
          return { id: s.id, name: s.full_name, classKey: s.class_id,
                   paid: list.filter(function (f) { return f.paid_on; }).reduce(function (a, f) { return a + f.amount; }, 0),
                   outstanding: due.reduce(function (a, f) { return a + f.amount; }, 0),
                   overdueTerms: due.map(function (f) { return f.term; }) };
        });
      });
    },
    recordPayment: function (studentId) {
      return sb.rpc("record_fee_payment", { p_student_id: studentId }).then(check).then(function (n) { return { ok: true, count: n }; });
    },
    marksFor: function (exam, classKey) {
      return classStudents(classKey).then(function (ids) {
        if (!ids.length) return {};
        return sb.from("marks").select("student_id, subject, score").eq("exam", exam).in("student_id", ids).then(check).then(function (r) {
          var out = {}; r.forEach(function (m) { (out[m.student_id] = out[m.student_id] || {})[m.subject] = Number(m.score); }); return out;
        });
      });
    },
    exams: function () {
      return sb.from("marks").select("exam, out_of").order("entered_at", { ascending: false }).limit(1000).then(check).then(function (r) {
        var seen = {}, out = []; r.forEach(function (m) { if (!seen[m.exam]) { seen[m.exam] = 1; out.push({ name: m.exam, outOf: Number(m.out_of) }); } }); return out;
      });
    },
    saveMarks: function (exam, classKey, marks, outOf) {
      var rows = [];
      Object.keys(marks).forEach(function (sid) { Object.keys(marks[sid]).forEach(function (sub) { rows.push({ student_id: sid, exam: exam, subject: sub, score: marks[sid][sub], out_of: outOf || 20 }); }); });
      if (!rows.length) return Promise.resolve({ ok: true });
      return sb.from("marks").upsert(rows, { onConflict: "student_id,exam,subject" }).then(check).then(function () { return { ok: true }; });
    },
    postNotice: function (n) {
      return sb.from("notices").insert({ title: n.title, body: n.body, tag: n.tag || "Circular", is_public: n.isPublic !== false }).then(check).then(function () { return { ok: true }; });
    },
    deleteNotice: function (id) {
      return sb.from("notices").delete().eq("id", id).select("id").then(check).then(function (r) {
        if (!r.length) throw new Error("You do not have permission to delete notices.");
        return { ok: true };
      });
    },
    reloadClasses: function () {
      return sb.from("classes").select("*").order("id").then(check).then(function (r) { classCache = r.map(shapeClass); return classCache.slice(); });
    },
    // For the office screens (js/admin.js): the same client, still bound by row level security.
    raw: { sb: sb, check: check, friendly: friendly },
    accounts: function (payload) {
      return sb.functions.invoke("admin-accounts", { body: payload }).then(function (r) {
        if (r.error) {
          var ctx = r.error.context;
          if (ctx && typeof ctx.json === "function") return ctx.json().then(function (b) { throw new Error((b && b.error) || r.error.message); }, function () { throw new Error(r.error.message); });
          throw new Error(friendly(r.error));
        }
        return r.data;
      });
    },
    leaves: function () {
      return sb.from("leave_requests").select("id, leave_type, from_day, to_day, reason, status, profiles:staff_id(login_id)").order("id").then(check).then(function (r) {
        return r.map(function (l) { return { id: l.id, staffId: l.profiles ? l.profiles.login_id : "", type: l.leave_type, from: l.from_day, to: l.to_day, reason: l.reason, status: l.status }; });
      });
    },
    applyLeave: function (l) {
      return sb.from("leave_requests").insert({ leave_type: l.type, from_day: l.from, to_day: l.to, reason: l.reason }).then(check).then(function () { return { ok: true }; });
    },
    setLeaveStatus: function (id, status) {
      return sb.from("leave_requests").update({ status: status }).eq("id", id).then(check).then(function () { return { ok: true }; });
    }
  };
  window.PortalAPI = API;
})();
