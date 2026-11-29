/*
 * Demo data for the DPS Varanasi parent portal.
 *
 * Everything here is sample data so the portal can be clicked through
 * without a backend. Replace `PortalAPI` (bottom of this file) with calls
 * to the school's real ERP / API before going live. The screens only use
 * the PortalAPI functions, so nothing else needs to change.
 *
 * DEMO LOGINS (not real accounts), password demo123 for all:
 *   Parent  DPSV1001    Student  S-24017    Staff  T-0042
 */
(function () {
  "use strict";

  var DEMO_ACCOUNTS = [
    { userId: "DPSV1001", password: "demo123", role: "parent", name: "Mr. & Mrs. Sharma", students: ["S-24017", "S-27102"] },
    { userId: "S-24017", password: "demo123", role: "student", name: "Aarav Sharma", students: ["S-24017"] },
    { userId: "T-0042", password: "demo123", role: "staff", name: "Ms. Kavita Rao", students: ["S-24017", "S-27102"] }
  ];

  var STUDENTS = {
    "S-24017": {
      id: "S-24017", name: "Aarav Sharma", className: "IX", section: "B", roll: 9,
      admissionNo: "DPSV/2017/0451", dob: "12 Mar 2011", house: "Ganga House",
      classTeacher: "Ms. Kavita Rao", transport: "Route 7 · Sigra", bloodGroup: "B+",
      attendance: { present: 168, total: 176 },
      month: { label: "November 2026", startDow: 0, days: "PPPPPHPPPPAPHPPPPPPHPPPPPLHPPPP" },
      homework: [
        { subject: "Mathematics", title: "Exercise 6.3: Q1 to Q12 (Polynomials)", due: "2026-11-30", status: "pending" },
        { subject: "Science", title: "Lab record: refraction through a glass slab", due: "2026-12-01", status: "pending" },
        { subject: "English", title: "Write a 150-word letter to the editor", due: "2026-11-28", status: "submitted" },
        { subject: "Hindi", title: "Read chapter 'Do Bailon Ki Katha' and answer Q1 to Q5", due: "2026-11-27", status: "checked" }
      ],
      fees: [
        { term: "Quarter 1 (Apr to Jun)", amount: 28500, due: "2026-04-10", paid: "2026-04-06", receipt: "RCPT-26-0451-1" },
        { term: "Quarter 2 (Jul to Sep)", amount: 28500, due: "2026-07-10", paid: "2026-07-09", receipt: "RCPT-26-0451-2" },
        { term: "Quarter 3 (Oct to Dec)", amount: 28500, due: "2026-10-10", paid: "2026-10-14", receipt: "RCPT-26-0451-3" },
        { term: "Quarter 4 (Jan to Mar)", amount: 28500, due: "2027-01-10", paid: null, receipt: null }
      ],
      results: [
        { exam: "Half-Yearly 2026", subjects: [["English", 86], ["Hindi", 81], ["Mathematics", 92], ["Science", 88], ["Social Science", 84], ["Computer Applications", 95]] },
        { exam: "Periodic Test 1", subjects: [["English", 18], ["Hindi", 17], ["Mathematics", 19], ["Science", 18], ["Social Science", 16], ["Computer Applications", 20]], outOf: 20 }
      ],
      timetable: [
        ["Mon", "Maths", "English", "Science", "Hindi", "Soc. Sci.", "Games"],
        ["Tue", "Science", "Maths", "Computer", "English", "Hindi", "Art"],
        ["Wed", "English", "Soc. Sci.", "Maths", "Science", "Music", "Hindi"],
        ["Thu", "Hindi", "Science", "English", "Maths", "Computer", "Library"],
        ["Fri", "Maths", "Hindi", "Soc. Sci.", "Science", "English", "Yoga"],
        ["Sat", "Activity", "Activity", "Maths", "English", "", ""]
      ]
    },
    "S-27102": {
      id: "S-27102", name: "Anaya Sharma", className: "IV", section: "A", roll: 7,
      admissionNo: "DPSV/2020/0912", dob: "03 Aug 2016", house: "Varuna House",
      classTeacher: "Mrs. Neha Mishra", transport: "Route 7 · Sigra", bloodGroup: "O+",
      attendance: { present: 171, total: 176 },
      month: { label: "November 2026", startDow: 0, days: "PPPPPHPPPPPPHPPPPPPHPPPPPPHPPPP" },
      homework: [
        { subject: "EVS", title: "Draw and label the parts of a plant", due: "2026-11-30", status: "pending" },
        { subject: "Mathematics", title: "Tables of 12 and 13, written practice", due: "2026-11-29", status: "submitted" }
      ],
      fees: [
        { term: "Quarter 1 (Apr to Jun)", amount: 22800, due: "2026-04-10", paid: "2026-04-06", receipt: "RCPT-26-0912-1" },
        { term: "Quarter 2 (Jul to Sep)", amount: 22800, due: "2026-07-10", paid: "2026-07-09", receipt: "RCPT-26-0912-2" },
        { term: "Quarter 3 (Oct to Dec)", amount: 22800, due: "2026-10-10", paid: null, receipt: null },
        { term: "Quarter 4 (Jan to Mar)", amount: 22800, due: "2027-01-10", paid: null, receipt: null }
      ],
      results: [
        { exam: "Half-Yearly 2026", subjects: [["English", 91], ["Hindi", 88], ["Mathematics", 94], ["EVS", 90], ["Computer", 96]] }
      ],
      timetable: [
        ["Mon", "English", "Maths", "EVS", "Hindi", "Art", ""],
        ["Tue", "Maths", "Hindi", "English", "Computer", "Games", ""],
        ["Wed", "EVS", "English", "Maths", "Music", "Hindi", ""],
        ["Thu", "Hindi", "Maths", "EVS", "English", "Library", ""],
        ["Fri", "Maths", "English", "Hindi", "EVS", "Dance", ""],
        ["Sat", "Activity", "Activity", "", "", "", ""]
      ]
    }
  };

  var NOTICES = [
    { date: "2026-11-27", title: "Annual Sports Meet on 12 December", body: "Parents are invited to the Annual Sports Meet at the school ground from 8:30 AM.", tag: "Event" },
    { date: "2026-11-24", title: "Winter uniform from 1 December", body: "Students should come in full winter uniform from Monday, 1 December.", tag: "Circular" },
    { date: "2026-11-20", title: "Parent–Teacher Meeting, classes VI to X", body: "PTM for classes VI to X will be held on Saturday, 6 December, 9 AM to 12 noon.", tag: "PTM" },
    { date: "2026-11-15", title: "Quarter 3 fee reminder", body: "Parents who have not yet paid the Quarter 3 fee are requested to do so to avoid a late fee.", tag: "Fees" }
  ];

  /* ---------- Staff-side seed data ---------- */
  var STAFF = [
    { id: "T-0042", name: "Ms. Kavita Rao", designation: "PGT English", department: "Senior School", phone: "+91 00000 00042", joined: "2014-07-01", classTeacherOf: "IX-B", leaveBalance: { casual: 8, sick: 6, earned: 14 } },
    { id: "T-0017", name: "Mrs. Neha Mishra", designation: "PRT", department: "Junior School", phone: "+91 00000 00017", joined: "2011-04-01", classTeacherOf: "IV-A", leaveBalance: { casual: 5, sick: 9, earned: 21 } },
    { id: "T-0063", name: "Mr. Rohit Pandey", designation: "TGT Mathematics", department: "Middle School", phone: "+91 00000 00063", joined: "2018-07-02", classTeacherOf: "X-A", leaveBalance: { casual: 10, sick: 10, earned: 6 } },
    { id: "T-0071", name: "Dr. Sunita Verma", designation: "PGT Chemistry", department: "Senior School", phone: "+91 00000 00071", joined: "2019-04-01", classTeacherOf: null, leaveBalance: { casual: 7, sick: 8, earned: 9 } },
    { id: "A-0005", name: "Mr. Anil Gupta", designation: "Accounts Officer", department: "Administration", phone: "+91 00000 00005", joined: "2009-06-15", classTeacherOf: null, leaveBalance: { casual: 4, sick: 7, earned: 30 } },
    { id: "A-0011", name: "Ms. Pooja Singh", designation: "Front Office", department: "Administration", phone: "+91 00000 00011", joined: "2021-01-11", classTeacherOf: null, leaveBalance: { casual: 9, sick: 10, earned: 3 } }
  ];

  var FIRST = ["Aditya", "Ishita", "Vivaan", "Saanvi", "Kabir", "Diya", "Arjun", "Myra", "Reyansh", "Kiara", "Shaurya", "Aadhya", "Atharv", "Anika", "Krishna", "Pari", "Rudra", "Navya", "Ayaan", "Riya"];
  var LAST = ["Singh", "Tiwari", "Mishra", "Gupta", "Yadav", "Srivastava", "Pandey", "Jaiswal", "Agarwal", "Chaurasia"];
  var CLASSES = [
    { key: "IV-A", className: "IV", section: "A", fee: 22800, subjects: ["English", "Hindi", "Mathematics", "EVS", "Computer"] },
    { key: "IX-B", className: "IX", section: "B", fee: 28500, subjects: ["English", "Hindi", "Mathematics", "Science", "Social Science", "Computer Applications"] },
    { key: "X-A", className: "X", section: "A", fee: 29400, subjects: ["English", "Hindi", "Mathematics", "Science", "Social Science", "Computer Applications"] }
  ];

  // Roster: the two detailed students plus generated classmates (12 per class).
  function buildRoster() {
    var roster = [];
    var n = 0;
    var detailed = Object.keys(STUDENTS).map(function (k) { return STUDENTS[k]; });
    CLASSES.forEach(function (c, ci) {
      for (var r = 1; r <= 12; r++) {
        var existing = detailed.filter(function (s) { return s.className === c.className && s.section === c.section && s.roll === r; })[0];
        if (existing) { roster.push({ id: existing.id, name: existing.name, classKey: c.key, roll: r, guardian: "Mr. & Mrs. Sharma", phone: "+91 00000 01001" }); continue; }
        n++;
        roster.push({
          id: "S-" + (30000 + ci * 100 + r),
          name: FIRST[(n * 7 + ci) % FIRST.length] + " " + LAST[(n * 3 + r) % LAST.length],
          classKey: c.key, roll: r,
          guardian: "Guardian (sample)",
          phone: "+91 00000 " + String(10000 + n).slice(-5)
        });
      }
    });
    return roster;
  }

  function seed() {
    var roster = buildRoster();
    var fees = {};
    roster.forEach(function (s, i) {
      var cls = CLASSES.filter(function (c) { return c.key === s.classKey; })[0];
      var detailed = STUDENTS[s.id];
      var day = "0" + (1 + i % 9);
      fees[s.id] = detailed ? detailed.fees.map(function (f) { return Object.assign({}, f); }) : [
        { term: "Quarter 1 (Apr to Jun)", amount: cls.fee, due: "2026-04-10", paid: "2026-04-" + day, receipt: "RCPT-26-" + s.id + "-1" },
        { term: "Quarter 2 (Jul to Sep)", amount: cls.fee, due: "2026-07-10", paid: "2026-07-" + day, receipt: "RCPT-26-" + s.id + "-2" },
        { term: "Quarter 3 (Oct to Dec)", amount: cls.fee, due: "2026-10-10", paid: i % 4 === 0 ? null : "2026-10-" + day, receipt: i % 4 === 0 ? null : "RCPT-26-" + s.id + "-3" },
        { term: "Quarter 4 (Jan to Mar)", amount: cls.fee, due: "2027-01-10", paid: null, receipt: null }
      ];
    });
    return {
      version: 1,
      roster: roster,
      fees: fees,
      notices: NOTICES.slice(),
      attendance: {},   // { "2026-11-28": { "IX-B": { "S-24017": "P" } } }
      marks: {},        // { "Unit Test 2": { "IX-B": { "S-24017": { "English": 18 } } } }
      leaves: [
        { id: "LV-1", staffId: "T-0071", type: "casual", from: "2026-12-03", to: "2026-12-04", reason: "Family function", status: "pending" },
        { id: "LV-2", staffId: "T-0063", type: "sick", from: "2026-11-21", to: "2026-11-21", reason: "Fever", status: "approved" }
      ]
    };
  }

  /* ---------- Local store (stands in for the server database) ---------- */
  var DB_KEY = "dpsv.erp.db";
  var db = null;
  // Re-read storage on every call so another open tab's saved changes are never overwritten
  // by a stale copy. Falls back to the in-memory copy when storage is blocked.
  function load() {
    try {
      var stored = JSON.parse(localStorage.getItem(DB_KEY) || "null");
      if (stored && stored.version === 1) { db = stored; return db; }
    } catch (e) { /* storage blocked or corrupt */ }
    if (!db) db = seed();
    return db;
  }
  function save() { try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch (e) { /* demo still works in memory */ } }

  function wait(value) {
    return new Promise(function (resolve) { setTimeout(function () { resolve(value); }, 200); });
  }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  var SESSION_KEY = "dpsv.portal.session";
  var memorySession = null;
  // Session lives in sessionStorage (this tab), or localStorage when "Keep me signed in" is ticked.
  function readSession() {
    try {
      return JSON.parse(sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY) || "null") || memorySession;
    } catch (e) { return memorySession; }
  }
  // Returns false when the browser blocks storage, since the session could not survive a page change.
  function writeSession(value, remember) {
    memorySession = value;
    try {
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(SESSION_KEY);
      if (value) (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify(value));
      return true;
    } catch (e) { return false; }
  }
  function requireStaff() {
    var s = readSession();
    if (!s || s.role !== "staff") throw new Error("Staff access only");
  }

  var API = {
    mode: "demo",
    today: today,
    init: function () { return wait(readSession()); },
    classes: function () { return clone(CLASSES); },

    /* auth */
    login: function (userId, password, role, remember) {
      var id = String(userId || "").trim().toUpperCase();
      var acct = DEMO_ACCOUNTS.filter(function (a) { return a.userId === id && a.role === role; })[0];
      if (!acct || acct.password !== password) {
        return wait({ ok: false, error: "That User ID and password don't match a " + role + " account. Check them and try again." });
      }
      var session = { userId: acct.userId, role: acct.role, name: acct.name, students: acct.students, canAdmin: acct.role === "staff", mode: "demo" };
      if (!writeSession(session, !!remember)) {
        return wait({ ok: false, error: "Your browser is blocking site storage, so you can't stay signed in. Allow cookies and site data for this site, or leave private browsing, then try again." });
      }
      return wait({ ok: true, session: session });
    },
    logout: function () { writeSession(null); return wait(true); },
    session: function () { return readSession(); },

    /* parent / student side */
    student: function (id) {
      var s = STUDENTS[id];
      if (!s) return wait(null);
      var out = clone(s);
      out.fees = clone(load().fees[id] || s.fees);
      return wait(out);
    },
    students: function (ids) {
      return Promise.all(ids.map(API.student)).then(function (list) { return list.filter(Boolean); });
    },
    notices: function () {
      return wait(clone(load().notices).sort(function (a, b) { return a.date < b.date ? 1 : -1; }));
    },
    payFee: function (studentId, term) {
      var f = (load().fees[studentId] || []).filter(function (x) { return x.term === term; })[0];
      if (!f || f.paid) return wait({ ok: false });
      f.paid = today(); f.receipt = "RCPT-DEMO-" + Date.now().toString(36).toUpperCase();
      save();
      return wait({ ok: true, fee: clone(f) });
    },

    /* staff side */
    staffMe: function () { var s = readSession(); return wait(clone(STAFF.filter(function (x) { return x.id === (s && s.userId); })[0] || null)); },
    staffList: function () { requireStaff(); return wait(clone(STAFF)); },
    roster: function (classKey) {
      requireStaff();
      var r = load().roster;
      return wait(clone(classKey ? r.filter(function (s) { return s.classKey === classKey; }) : r));
    },
    attendanceFor: function (date, classKey) {
      requireStaff();
      var day = load().attendance[date] || {};
      return wait(clone(day[classKey] || null));
    },
    saveAttendance: function (date, classKey, marks) {
      requireStaff();
      var d = load();
      d.attendance[date] = d.attendance[date] || {};
      d.attendance[date][classKey] = marks;
      save();
      return wait({ ok: true });
    },
    feeReport: function () {
      requireStaff();
      var d = load(), now = today();
      return wait(d.roster.map(function (s) {
        var list = d.fees[s.id] || [];
        var dueNow = list.filter(function (f) { return !f.paid && f.due <= now; });
        return {
          id: s.id, name: s.name, classKey: s.classKey,
          paid: list.filter(function (f) { return f.paid; }).reduce(function (a, f) { return a + f.amount; }, 0),
          outstanding: dueNow.reduce(function (a, f) { return a + f.amount; }, 0),
          overdueTerms: dueNow.map(function (f) { return f.term; })
        };
      }));
    },
    recordPayment: function (studentId) {
      requireStaff();
      var d = load(), now = today();
      var due = (d.fees[studentId] || []).filter(function (f) { return !f.paid && f.due <= now; });
      due.forEach(function (f) { f.paid = now; f.receipt = "RCPT-OFC-" + Date.now().toString(36).toUpperCase(); });
      save();
      return wait({ ok: true, count: due.length });
    },
    marksFor: function (exam, classKey) {
      requireStaff();
      var e = load().marks[exam] || {};
      return wait(clone(e[classKey] || {}));
    },
    saveMarks: function (exam, classKey, marks) {
      requireStaff();
      var d = load();
      d.marks[exam] = d.marks[exam] || {};
      d.marks[exam][classKey] = marks;
      save();
      return wait({ ok: true });
    },
    postNotice: function (notice) {
      requireStaff();
      var d = load();
      d.notices.push({ date: today(), title: notice.title, body: notice.body, tag: notice.tag || "Circular" });
      save();
      return wait({ ok: true });
    },
    leaves: function () { requireStaff(); return wait(clone(load().leaves)); },
    applyLeave: function (leave) {
      requireStaff();
      var d = load(), s = readSession();
      d.leaves.push({ id: "LV-" + Date.now().toString(36), staffId: s.userId, type: leave.type, from: leave.from, to: leave.to, reason: leave.reason, status: "pending" });
      save();
      return wait({ ok: true });
    },
    setLeaveStatus: function (id, status) {
      requireStaff();
      var l = load().leaves.filter(function (x) { return x.id === id; })[0];
      if (l) { l.status = status; save(); }
      return wait({ ok: !!l });
    },
    resetDemo: function () { db = seed(); save(); return wait(true); }
  };
  window.PortalAPI = API;
})();
