// Edge Function: portal accounts for the school office.
// Creating sign-ins and resetting passwords needs Supabase's secret key, which must never reach
// the browser. This function holds it (Supabase provides it to functions automatically) and only
// acts for a signed-in administrator. Deploy: supabase functions deploy admin-accounts --no-verify-jwt
// (the function checks the caller's session itself).
//
// POST JSON with one of:
//   { action: "create", accounts: [{ login_id, role, full_name, phone?, password? }] }  (up to 200)
//   { action: "reset_password", login_id, password? }
//   { action: "set_disabled", login_id, disabled: true|false }
//   { action: "auth_settings" }   -> whether public sign-up is switched off
// Passwords left out are generated and returned once, so the office can hand them over.

import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const URL_ = Deno.env.get("SUPABASE_URL")!;
function secretKey(): string {
  const keys = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (keys) { try { const k = JSON.parse(keys).default; if (k) return k; } catch { /* fall through */ } }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
}
function publishableKey(): string {
  const keys = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (keys) { try { const k = JSON.parse(keys).default; if (k) return k; } catch { /* fall through */ } }
  return Deno.env.get("SUPABASE_ANON_KEY")!;
}
const DOMAIN = Deno.env.get("ACCOUNT_EMAIL_DOMAIN") || "portal.dpsvaranasi.invalid";
const ROLES = ["parent", "student", "staff", "admin"];
const LOGIN_RE = /^[A-Z0-9][A-Z0-9._-]{1,31}$/;
const PHONE_RE = /^[6-9][0-9]{9}$/;

function allowOrigin(req: Request): string | null {
  const allowed = (Deno.env.get("ALLOWED_ORIGIN") || Deno.env.get("SITE_URL") || "").replace(/\/$/, "");
  const origin = (req.headers.get("Origin") || "").replace(/\/$/, "");
  if (allowed && origin && origin === allowed) return origin;
  return null;
}
function corsHeaders(req: Request) {
  const origin = allowOrigin(req);
  const h: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  if (origin) h["Access-Control-Allow-Origin"] = origin;
  return h;
}
function reply(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(req), "Content-Type": "application/json" } });
}

function newPassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return "Dps-" + Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}
const emailFor = (loginId: string) => `${loginId.toLowerCase()}@${DOMAIN}`;

async function linkProfile(admin: ReturnType<typeof createClient>, userId: string, role: string, loginId: string) {
  if (role === "staff" || role === "admin") {
    await admin.from("staff").upsert({ profile_id: userId }, { onConflict: "profile_id", ignoreDuplicates: true });
  }
  if (role === "student") {
    await admin.from("students").update({ profile_id: userId }).eq("id", loginId).is("profile_id", null);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return reply(req, { error: "Use POST" }, 405);

  const admin = createClient(URL_, secretKey(), { auth: { persistSession: false, autoRefreshToken: false } });

  // Who is calling? Must be a signed-in administrator.
  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!jwt) return reply(req, { error: "Sign in first." }, 401);
  const { data: u, error: ue } = await admin.auth.getUser(jwt);
  if (ue || !u?.user) return reply(req, { error: "Your session has expired. Sign in again." }, 401);
  const { data: me } = await admin.from("profiles").select("id, role, login_id").eq("id", u.user.id).maybeSingle();
  if (!me || me.role !== "admin") return reply(req, { error: "Only the school office (administrators) can manage accounts." }, 403);

  let body: any;
  try { body = await req.json(); } catch { return reply(req, { error: "Send JSON." }, 400); }

  async function profileByLogin(loginId: unknown) {
    const id = String(loginId || "").trim().toUpperCase();
    if (!LOGIN_RE.test(id)) throw new Error("That User ID is not valid.");
    const { data } = await admin.from("profiles").select("id, login_id, role").eq("login_id", id).maybeSingle();
    if (!data) throw new Error(`No account with User ID ${id}.`);
    return data;
  }

  try {
    if (body.action === "auth_settings") {
      const r = await fetch(`${URL_}/auth/v1/settings`, { headers: { apikey: publishableKey() } });
      const s = await r.json();
      return reply(req, { signup_disabled: !!s.disable_signup, email_enabled: !!s.external?.email });
    }

    if (body.action === "create") {
      const list = Array.isArray(body.accounts) ? body.accounts : [];
      if (!list.length || list.length > 200) return reply(req, { error: "Send between 1 and 200 accounts at a time." }, 400);
      const results = [];
      for (const a of list) {
        const login_id = String(a.login_id || "").trim().toUpperCase();
        const role = String(a.role || "").trim().toLowerCase();
        const full_name = String(a.full_name || "").trim();
        const phone = a.phone ? String(a.phone).replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "") : null;
        let password = a.password ? String(a.password) : "";
        try {
          if (!LOGIN_RE.test(login_id)) throw new Error("User ID must be 2 to 32 letters, digits, dots, dashes or underscores.");
          if (!ROLES.includes(role)) throw new Error("Role must be parent, student, staff or admin.");
          if (!full_name || full_name.length > 100) throw new Error("Full name is required (up to 100 characters).");
          if (phone && !PHONE_RE.test(phone)) throw new Error("Phone must be a 10-digit Indian mobile number.");
          if (password && password.length < 10) throw new Error("Passwords must be at least 10 characters.");
          const { data: existing } = await admin.from("profiles").select("id, role").eq("login_id", login_id).maybeSingle();
          if (existing) {
            if (existing.id === me.id && role !== existing.role) {
              throw new Error("You cannot change your own role.");
            }
            const { error } = await admin.from("profiles").update({ full_name, phone, role }).eq("id", existing.id);
            if (error) throw new Error(error.message);
            await linkProfile(admin, existing.id, role, login_id);
            results.push({ login_id, ok: true, created: false });
            continue;
          }
          if (!password) password = newPassword();
          const { data: cu, error: ce } = await admin.auth.admin.createUser({ email: emailFor(login_id), password, email_confirm: true });
          if (ce || !cu?.user) throw new Error(ce?.message || "Could not create the sign-in.");
          const { error: pe } = await admin.from("profiles").insert({ id: cu.user.id, login_id, role, full_name, phone });
          if (pe) { await admin.auth.admin.deleteUser(cu.user.id); throw new Error(pe.message); }
          await linkProfile(admin, cu.user.id, role, login_id);
          results.push({ login_id, ok: true, created: true, password });
        } catch (e) {
          results.push({ login_id, ok: false, error: (e as Error).message });
        }
      }
      return reply(req, { results });
    }

    if (body.action === "reset_password") {
      const p = await profileByLogin(body.login_id);
      const password = body.password ? String(body.password) : newPassword();
      if (password.length < 10) return reply(req, { error: "Passwords must be at least 10 characters." }, 400);
      const { error } = await admin.auth.admin.updateUserById(p.id, { password });
      if (error) throw new Error(error.message);
      await admin.from("audit_log").insert({ actor: me.id, table_name: "auth.users", op: "PASSWORD_RESET", row_key: p.login_id });
      return reply(req, { ok: true, login_id: p.login_id, password });
    }

    if (body.action === "set_disabled") {
      const p = await profileByLogin(body.login_id);
      if (p.id === me.id) return reply(req, { error: "You cannot disable your own account." }, 400);
      const disabled = !!body.disabled;
      const { error } = await admin.auth.admin.updateUserById(p.id, { ban_duration: disabled ? "876000h" : "none" });
      if (error) throw new Error(error.message);
      await admin.from("audit_log").insert({ actor: me.id, table_name: "auth.users", op: disabled ? "DISABLED" : "ENABLED", row_key: p.login_id });
      return reply(req, { ok: true, login_id: p.login_id, disabled });
    }

    if (body.action === "list_status") {
      // Which accounts are disabled (banned). Admin page shows this next to each account.
      const out: Record<string, boolean> = {};
      for (let page = 1; page < 100; page++) {
        const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
        if (error) throw new Error(error.message);
        for (const x of data.users) out[x.id] = !!(x.banned_until && new Date(x.banned_until) > new Date());
        if (data.users.length < 1000) break;
      }
      return reply(req, { disabled: out });
    }

    return reply(req, { error: "Unknown action." }, 400);
  } catch (e) {
    return reply(req, { error: (e as Error).message }, 400);
  }
});
