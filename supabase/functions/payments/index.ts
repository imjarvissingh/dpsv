// Creates a Razorpay order for an unpaid fee instalment.
// Secrets (RAZORPAY_KEY_SECRET) stay in the Edge Function environment, never in the browser or git.
// Enable with PAYMENTS_ENABLED=true and RAZORPAY_KEY_ID + RAZORPAY_KEY_SECRET.
// Deploy: supabase functions deploy payments --no-verify-jwt
// (the function checks the caller's session itself).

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
    Vary: "Origin",
  };
  if (origin) h["Access-Control-Allow-Origin"] = origin;
  return h;
}
function reply(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(req), "Content-Type": "application/json" } });
}

function paymentsConfigured(): { keyId: string; keySecret: string } | null {
  const enabled = (Deno.env.get("PAYMENTS_ENABLED") || "").toLowerCase() === "true";
  const keyId = (Deno.env.get("RAZORPAY_KEY_ID") || "").trim();
  const keySecret = (Deno.env.get("RAZORPAY_KEY_SECRET") || "").trim();
  if (!enabled || !keyId || !keySecret) return null;
  return { keyId, keySecret };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return reply(req, { error: "Use POST" }, 405);

  const cfg = paymentsConfigured();
  if (!cfg) return reply(req, { error: "Online payments are not configured yet. Please pay at the school office." }, 503);

  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!jwt) return reply(req, { error: "Sign in first." }, 401);

  const admin = createClient(URL_, secretKey(), { auth: { persistSession: false, autoRefreshToken: false } });
  const asUser = createClient(URL_, publishableKey(), {
    global: { headers: { Authorization: "Bearer " + jwt } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: u, error: ue } = await admin.auth.getUser(jwt);
  if (ue || !u?.user) return reply(req, { error: "Your session has expired. Sign in again." }, 401);

  let body: { instalment_id?: number };
  try { body = await req.json(); } catch { return reply(req, { error: "Send JSON." }, 400); }
  const instalmentId = Number(body.instalment_id);
  if (!Number.isInteger(instalmentId) || instalmentId <= 0) return reply(req, { error: "Choose an instalment to pay." }, 400);

  const { data: inst, error: ie } = await asUser.from("fee_instalments")
    .select("id, student_id, term, amount, paid_on")
    .eq("id", instalmentId)
    .maybeSingle();
  if (ie) return reply(req, { error: "Could not load that instalment." }, 400);
  if (!inst) return reply(req, { error: "That instalment was not found, or you do not have access to it." }, 404);
  if (inst.paid_on) return reply(req, { error: "This instalment is already paid." }, 409);

  const { data: openRows, error: oe } = await admin.from("payments")
    .select("id, amount, provider_order_id, status")
    .eq("instalment_id", inst.id)
    .in("status", ["created", "pending"]);
  if (oe) return reply(req, { error: "Could not check existing payment attempts." }, 500);
  const open = (openRows || []).find((r: { provider_order_id: string | null }) => r.provider_order_id);
  if (open && open.amount === inst.amount) {
    return reply(req, {
      ok: true,
      order_id: open.provider_order_id,
      amount: inst.amount * 100,
      currency: "INR",
      key_id: cfg.keyId,
      instalment_id: inst.id,
      term: inst.term,
    });
  }
  if (open) {
    const { error: ce } = await admin.from("payments").update({
      status: "cancelled",
      updated_at: new Date().toISOString(),
    }).eq("id", open.id).in("status", ["created", "pending"]);
    if (ce) return reply(req, { error: "Could not replace an earlier payment attempt." }, 500);
  }

  const receipt = ("inst-" + inst.id).slice(0, 40);
  const amountPaise = inst.amount * 100;
  const auth = btoa(cfg.keyId + ":" + cfg.keySecret);
  const rz = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { Authorization: "Basic " + auth, "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: amountPaise,
      currency: "INR",
      receipt,
      notes: { instalment_id: String(inst.id), student_id: inst.student_id, term: inst.term },
    }),
  });
  const order = await rz.json();
  if (!rz.ok || !order.id) {
    return reply(req, { error: "The payment service could not start an order. Please pay at the school office, or try again later." }, 502);
  }

  const { error: pe } = await admin.from("payments").insert({
    instalment_id: inst.id,
    student_id: inst.student_id,
    amount: inst.amount,
    currency: "INR",
    provider: "razorpay",
    provider_order_id: order.id,
    status: "created",
    recorded_by: u.user.id,
  });
  if (pe) return reply(req, { error: "Could not record the payment attempt." }, 500);

  return reply(req, {
    ok: true,
    order_id: order.id,
    amount: amountPaise,
    currency: "INR",
    key_id: cfg.keyId,
    instalment_id: inst.id,
    term: inst.term,
  });
});
