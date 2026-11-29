// Builds the publishable site into dist/ (used by Vercel; works anywhere with Node 18+).
// Copies only the public files, never supabase/, content/ or other repo files.
// If SUPABASE_URL and SUPABASE_ANON_KEY are set, writes them into dist/js/config.js
// so the portal runs in live mode; otherwise the portal stays in demo mode.

import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";

const OUT = "dist";
const PARTS = ["index.html", "portal", "css", "js", "assets"];

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT);
for (const p of PARTS) await cp(p, `${OUT}/${p}`, { recursive: true });

const url = (process.env.SUPABASE_URL || "").trim().replace(/\/$/, "");
const key = (process.env.SUPABASE_ANON_KEY || "").trim();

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
  await writeFile(`${OUT}/js/config.js`,
    "// Written at build time from the SUPABASE_URL and SUPABASE_ANON_KEY environment variables.\n" +
    "window.DPSV_CONFIG = " + JSON.stringify({ supabaseUrl: url, supabaseAnonKey: key }, null, 2) + ";\n");
  console.log("Portal: live mode (" + url + ")");
} else {
  console.log("Portal: demo mode (no Supabase environment variables set)");
}
if (!existsSync(`${OUT}/index.html`)) throw new Error("build failed: no index.html");
console.log("Built " + OUT + "/");
