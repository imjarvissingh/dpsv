/*
 * Portal and website settings. Leave supabase values empty to run as a demo with sample data.
 * Live values are written at build time from environment variables (see scripts/build.mjs).
 * Never put a service_role key, Razorpay secret, or webhook secret here or in git.
 */
window.DPSV_CONFIG = {
  supabaseUrl: "",
  supabaseAnonKey: "",
  accountEmailDomain: "portal.dpsvaranasi.invalid",
  payments: { enabled: false, razorpayKeyId: "" }
};
