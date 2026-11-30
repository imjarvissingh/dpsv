// Creates portal sign-in accounts in Supabase and their profile rows.
// Run on your own computer (Node 18+), never in the browser:
//
//   SUPABASE_URL=https://xxxx.supabase.co \
//   SUPABASE_SERVICE_ROLE_KEY=... \
//   ACCOUNT_EMAIL_DOMAIN=portal.dpsvaranasi.invalid \
//   node supabase/create-accounts.mjs supabase/accounts.demo.json
//
// The accounts file is a JSON list of
//   { "login_id": "DPSV1001", "password": "...", "role": "parent|student|staff|admin",
//     "full_name": "...", "phone": "...", "email": "optional real email" }
// Users sign in with their User ID; the portal looks up the email behind it.
// The service role key bypasses all security rules: keep it out of git and out of js/config.js.

import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";

const url = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const domain = process.env.ACCOUNT_EMAIL_DOMAIN || "portal.dpsvaranasi.invalid";
const file = process.argv[2];

if (!url || !key || !file) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, and pass the accounts JSON file.");
  process.exit(1);
}
if (!/^https:\/\//i.test(url)) {
  console.error("SUPABASE_URL must be an https:// address.");
  process.exit(1);
}

const headers = { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" };
const ROLES = ["parent", "student", "staff", "admin"];

async function findUserId(email) {
  for (let page = 1; page < 50; page++) {
    const r = await fetch(`${url}/auth/v1/admin/users?page=${page}&per_page=200`, { headers });
    if (!r.ok) throw new Error("list users: " + r.status + " " + (await r.text()));
    const { users = [] } = await r.json();
    const hit = users.find((u) => (u.email || "").toLowerCase() === email);
    if (hit) return hit.id;
    if (users.length < 200) return null;
  }
  return null;
}

const accounts = JSON.parse(await readFile(file, "utf8"));
let ok = 0, failed = 0;
for (const a of accounts) {
  try {
    if (!a.login_id || !ROLES.includes(a.role)) throw new Error("needs login_id and a valid role");
    let password = a.password && a.password !== "<generate>" ? String(a.password) : "";
    if (password && password.length < 10) throw new Error("password must be at least 10 characters");
    const generated = !password;
    if (generated) {
      const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
      const bytes = randomBytes(12);
      password = "Dps-" + Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
    }
    const email = (a.email || `${a.login_id.toLowerCase()}@${domain}`).toLowerCase();
    let id;
    const r = await fetch(`${url}/auth/v1/admin/users`, {
      method: "POST", headers,
      body: JSON.stringify({ email, password, email_confirm: true }),
    });
    let createdAuth = false;
    if (r.ok) { id = (await r.json()).id; createdAuth = true; }
    else {
      const body = await r.text();
      if (r.status !== 422 && !/already/i.test(body)) throw new Error("create: " + r.status + " " + body);
      id = await findUserId(email);
      if (!id) throw new Error("exists but could not be found");
    }
    const p = await fetch(`${url}/rest/v1/profiles?on_conflict=id`, {
      method: "POST",
      headers: { ...headers, Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ id, login_id: a.login_id.toUpperCase(), role: a.role, full_name: a.full_name || a.login_id, phone: a.phone || null }),
    });
    if (!p.ok) throw new Error("profile: " + p.status + " " + (await p.text()));
    if (createdAuth && generated) {
      console.log("ok  ", a.login_id, a.role, "first password (store privately, do not commit): " + password);
    } else if (createdAuth) {
      console.log("ok  ", a.login_id, a.role, "(password as provided in the file)");
    } else {
      console.log("ok  ", a.login_id, a.role, "(existing account reused; password unchanged — use an explicit reset if you need a new one)");
    }
    ok++;
  } catch (e) {
    console.error("fail", a.login_id, e.message);
    failed++;
  }
}
console.log(`${ok} accounts ready, ${failed} failed.`);
process.exit(failed ? 1 : 0);
