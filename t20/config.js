/*
 * DPS Varanasi T20 Championship: settings the school can edit without touching the page code.
 * Keep this file free of secrets. The Zodo payment link is a public link, not a key.
 * Supabase values (when the site is live) come from ../js/config.js, written at build time.
 */
window.T20_CONFIG = {
  /* Demo / live switch (same idea as admin-config.js).
       "demo": the form saves in this browser's localStorage only, and the
              "Slots left" tile uses SLOTS_LEFT. No Supabase calls are made, even if the build has the
              Supabase values. Demo entries show up in /t20/admin/ in the same browser.
       "live" : only if the Supabase values are in js/config.js: the form inserts into
                public.t20_registrations and the slots tile reads the database count
                (falls back to SLOTS_LEFT if that fails, unless SLOTS_FROM_DB is false). */
  MODE: "live",

  // Enable only after school approval, validated payment link and registration preflight.
  PUBLIC_REGISTRATION_OPEN: false,

  /* Zodo payment link for the Rs 3,500 registration fee. Leave empty until the school sends it.
     While empty, the Pay button stays disabled. Must start with https://. */
  T20_PAYMENT_URL: "",

  /* Pay-first flow: a team's details are saved as "Payment pending"; the success screen
     ("Payment received, under verification") appears only after the team pays and enters
     12. UTR, 13. date and 14. screenshot link. While T20_PAYMENT_URL is empty the payment step
     says "Online payment opens soon" and no success screen is shown.
     Optional hooks for the payment provider:
       PAYMENT_REF_PARAM:    if the provider accepts a reference in the link, e.g. "ref", the team's
                             reference is appended (?ref=T20-XXXXXX). Empty = link used as is.
       PAYMENT_RETURN_PARAM: if the provider can send payers back to
                             https://<site>/t20/?paid=1 the page opens the payment-details step. */
  PAYMENT_REF_PARAM: "",
  PAYMENT_RETURN_PARAM: "paid",

  /* Optional link to the brochure PDF (for example "brochure.pdf" placed in this folder).
     Leave empty to hide the download button. */
  T20_BROCHURE_URL: "",

  /* Facts shown on the page. Change here when the school confirms them. */
  EVENT_NAME: "DPS Varanasi T20 Championship",
  DATES_LABEL: "20\u201322 January 2027",
  VENUE: "DPS Varanasi",
  MAX_TEAMS: 8,
  REGISTRATION_FEE: 3500,   /* paid online */
  SECURITY_DEPOSIT: 5000,   /* refundable, paid in CASH on the day before the tournament */

  /* When the cash security deposit is paid. Change here if the school moves the date. */
  DEPOSIT_DATE: "19 January 2027",
  LAST_DATE: "",            /* registration deadline, e.g. "10 January 2027". Empty shows "to be announced" */

  /* Scoreboard countdown target: first match day, midnight India time. */
  TOURNAMENT_START: "2027-01-20T00:00:00+05:30",

  /* "Slots left" scoreboard tile. Empty = all slots open (MAX_TEAMS). Set to the number still free
     once teams register, e.g. 5. There is no live count until registrations are stored online. */
  SLOTS_LEFT: "",

  /* Live mode only (Supabase configured and the migration applied): read the real count of
     registrations from the database. If it can't be read, SLOTS_LEFT above is used. false = never ask. */
  SLOTS_FROM_DB: true,
  /* A slot is taken only once the T20 admin has marked the team's payment VERIFIED (manual check).
     When all MAX_TEAMS slots are verified, new registrations are closed with an "All 8 slots are full" message.
     Set CLOSE_WHEN_FULL: false to keep the form open anyway. */
  CLOSE_WHEN_FULL: true,

  /* Link put in the WhatsApp share message. Empty = the address of this page. */
  SHARE_URL: ""
};
