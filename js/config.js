/*
 * Portal settings. Leave both values empty to run the portal as a demo with sample data.
 * To go live, paste your Supabase project's URL and its "anon public" key
 * (Supabase dashboard → Project Settings → API). The anon key is meant to be public:
 * the database's row level security rules decide what each signed-in person can see.
 * Never put the "service_role" key here.
 */
window.DPSV_CONFIG = {
  supabaseUrl: "",
  supabaseAnonKey: "",
  accountEmailDomain: "portal.dpsvaranasi.invalid"   // sign-in emails are <user id>@this domain
};
