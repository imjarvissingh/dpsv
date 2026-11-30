// Razorpay webhook: verifies the signature and marks the matching instalment paid.
// Set RAZORPAY_WEBHOOK_SECRET in the function environment. Never commit it.
// Deploy: supabase functions deploy payments-webhook --no-verify-jwt

import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const URL_ = Deno.env.get("SUPABASE_URL")!;
function secretKey(): string {
  const keys = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (keys) { try { const k = JSON.parse(keys).default; if (k) return k; } catch { /* fall through */ } }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
}

async function hmacSha256Hex(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Use POST", { status: 405 });
  const secret = (Deno.env.get("RAZORPAY_WEBHOOK_SECRET") || "").trim();
  if (!secret) return new Response("Webhook is not configured.", { status: 503 });

  const raw = await req.text();
  const header = req.headers.get("X-Razorpay-Signature") || "";
  const expected = await hmacSha256Hex(secret, raw);
  if (!header || !timingSafeEqual(header, expected)) {
    return new Response("Invalid signature.", { status: 401 });
  }

  let event: any;
  try { event = JSON.parse(raw); } catch { return new Response("Invalid JSON.", { status: 400 }); }

  const eventName = String(event.event || "");
  const entity = event.payload && (event.payload.payment && event.payload.payment.entity
    || event.payload.order && event.payload.order.entity) || {};

  const admin = createClient(URL_, secretKey(), { auth: { persistSession: false, autoRefreshToken: false } });

  if (eventName === "payment.captured" || eventName === "order.paid") {
    const orderId = entity.order_id || entity.id;
    const paymentId = entity.id && String(entity.id).startsWith("pay_") ? entity.id : entity.payment_id || null;
    if (!orderId) return json({ ok: true, ignored: true });

    const { data: row, error: le } = await admin.from("payments")
      .select("id, instalment_id, status, amount")
      .eq("provider_order_id", orderId)
      .maybeSingle();
    if (le) return json({ error: "payment lookup failed" }, 500);
    if (!row) return json({ ok: true, ignored: "unknown order" });

    const capturedPaise = Number(entity.amount);
    const capturedRupees = Number.isFinite(capturedPaise) && capturedPaise > 0
      ? capturedPaise / 100
      : Number(row.amount);

    if (row.status !== "captured") {
      const { error: ue } = await admin.from("payments").update({
        status: "captured",
        provider_payment_id: paymentId,
        updated_at: new Date().toISOString(),
      }).eq("id", row.id);
      if (ue) return json({ error: "payment update failed" }, 500);
    }

    const { data: inst, error: ie } = await admin.from("fee_instalments")
      .select("id, paid_on, amount")
      .eq("id", row.instalment_id)
      .maybeSingle();
    if (ie) return json({ error: "instalment lookup failed" }, 500);
    if (inst && !inst.paid_on) {
      if (capturedRupees + 1e-9 < Number(inst.amount)) {
        return json({ ok: true, underpaid: true, captured: capturedRupees, due: inst.amount });
      }
      const receipt = "RCPT-" + new Date().toISOString().slice(2, 10).replace(/-/g, "") + "-" + inst.id;
      const { error: se } = await admin.from("fee_instalments")
        .update({ paid_on: new Date().toISOString().slice(0, 10), receipt_no: receipt })
        .eq("id", inst.id)
        .is("paid_on", null);
      if (se) return json({ error: "instalment update failed" }, 500);
    }
    return json({ ok: true });
  }

  if (eventName === "payment.failed") {
    const orderId = entity.order_id;
    if (orderId) {
      const { error: fe } = await admin.from("payments").update({
        status: "failed",
        provider_payment_id: entity.id || null,
        updated_at: new Date().toISOString(),
      }).eq("provider_order_id", orderId).in("status", ["created", "pending"]);
      if (fe) return json({ error: "payment update failed" }, 500);
    }
    return json({ ok: true });
  }

  return json({ ok: true, ignored: eventName });
});
