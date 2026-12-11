// Builds the publishable site into dist/ (used by Vercel; works anywhere with Node 18+).
// Copies only the public files, never supabase/, content/ or other repo files.
// If SUPABASE_URL and SUPABASE_ANON_KEY are set, writes them into dist/js/config.js
// so the portal runs in live mode; otherwise the portal stays in demo mode.

import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";

const OUT = "dist";
const PARTS = ["index.html", "privacy.html", "terms.html", "404.html", "error.html", "disclosures.html", "brochure.html", "portal", "css", "js", "assets", "t20", "show"];

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT);
for (const p of PARTS) await cp(p, `${OUT}/${p}`, { recursive: true });

const url = (process.env.SUPABASE_URL || "").trim().replace(/\/$/, "");
const key = (process.env.SUPABASE_ANON_KEY || "").trim();
const domain = (process.env.ACCOUNT_EMAIL_DOMAIN || "portal.dpsvaranasi.invalid").trim().toLowerCase();

function isSecretKey(k) {
  if (k.startsWith("sb_secret_")) return true;
  const parts = k.split(".");
  if (parts.length !== 3) return false;
  try {
    return JSON.parse(Buffer.from(parts[1], "base64url").toString()).role === "service_role";
  } catch { return false; }
}

if (url || key) {
  if (!url || !key) throw new Error("Set both SUPABASE_URL and SUPABASE_ANON_KEY, or neither.");
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) throw new Error("SUPABASE_URL should look like https://xxxx.supabase.co");
  if (isSecretKey(key)) throw new Error("SUPABASE_ANON_KEY is a secret (service_role) key. Use the anon / publishable key; the secret key must never reach the browser.");
  if (!/^[a-z0-9.-]+\.[a-z]+$/.test(domain)) throw new Error("ACCOUNT_EMAIL_DOMAIN should be a domain such as portal.example.school");
  const paymentsEnabled = (process.env.PAYMENTS_ENABLED || "").toLowerCase() === "true";
  const razorpayKeyId = (process.env.RAZORPAY_KEY_ID || "").trim();
  if (paymentsEnabled && !razorpayKeyId) {
    throw new Error("PAYMENTS_ENABLED is true, but RAZORPAY_KEY_ID is missing. The secret key must stay in Edge Function secrets, not here.");
  }
  const config = {
    supabaseUrl: url,
    supabaseAnonKey: key,
    accountEmailDomain: domain,
    payments: { enabled: paymentsEnabled && !!razorpayKeyId, razorpayKeyId: paymentsEnabled ? razorpayKeyId : "" }
  };
  await writeFile(`${OUT}/js/config.js`,
    "// Written at build time from environment variables. Never commit real keys.\n" +
    "window.DPSV_CONFIG = " + JSON.stringify(config, null, 2) + ";\n");

  // Live site: no demo layer, no demo banners or demo sign-in hints anywhere.
  await rm(`${OUT}/js/portal-data.js`, { force: true });
  for (const f of await readdir(`${OUT}/portal`)) {
    if (!f.endsWith(".html")) continue;
    const path = `${OUT}/portal/${f}`;
    const html = (await readFile(path, "utf8"))
      .replace(/\s*<div class="alert alert-info demo-banner"[^>]*>[\s\S]*?<\/div>/g, "")
      .replace(/\s*<p class="demo-hint">[\s\S]*?<\/p>/g, "");
    if (/demo-banner|demo-hint|demo123/.test(html)) throw new Error("Demo text left in " + path);
    await writeFile(path, html);
  }
  console.log("Portal: live mode (" + url + "), demo content removed");
} else {
  console.log("Portal: demo mode (no Supabase environment variables set)");
}
if (!existsSync(`${OUT}/index.html`)) throw new Error("build failed: no index.html");
console.log("Built " + OUT + "/");

// Annual Show uses its own database; never repoint the portal or T20.
const showUrl=(process.env.SHOW_SUPABASE_URL||"").trim().replace(/\/$/,"");
const showKey=(process.env.SHOW_SUPABASE_ANON_KEY||"").trim();
if (showUrl || showKey) {
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(showUrl) || !showKey || isSecretKey(showKey)) throw new Error("Show backend requires a Supabase URL and a publishable or anon key.");
  if (showUrl===url) throw new Error("The Annual Show cannot point at the portal database.");
  await writeFile(OUT+"/show/backend-config.js", "window.SHOW_BACKEND = "+JSON.stringify({supabaseUrl:showUrl,supabaseAnonKey:showKey,seats:true})+";\n");
}
