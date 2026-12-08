/*
 * DPSV T20 Championship: settings the school can edit without touching the page code.
 * Keep this file free of secrets. The Zodo payment link is a public link, not a key.
 * Supabase values (when the site is live) come from ../js/config.js, written at build time.
 */
window.T20_CONFIG = {
  /* Zodo payment link for the Rs 3,500 registration fee. Leave empty until the school sends it.
     While empty, the Pay button stays disabled. Must start with https://. */
  T20_PAYMENT_URL: "",

  /* Optional link to the brochure PDF (for example "brochure.pdf" placed in this folder).
     Leave empty to hide the download button. */
  T20_BROCHURE_URL: "",

  /* Facts shown on the page. Change here when the school confirms them. */
  EVENT_NAME: "DPSV T20 Championship",
  DATES_LABEL: "20\u201322 January 2027",
  VENUE: "DPS Varanasi (to be confirmed)",
  MAX_TEAMS: 8,
  REGISTRATION_FEE: 3500,   /* paid online */
  SECURITY_DEPOSIT: 5000,   /* refundable, paid in CASH on the day of the team meeting */
  LAST_DATE: "",            /* registration deadline, e.g. "10 January 2027". Empty shows "to be announced" */

  /* Squad size accepted by the form (not stated by the school yet; edit when confirmed). */
  MIN_PLAYERS: 11,
  MAX_PLAYERS: 15,

  /* Age rule: a player must be UNDER 14 on AGE_AS_OF (the first match day), so anyone who turns
     14 on or before that date is rejected. Change AGE_AS_OF if the school uses another cut-off
     date (for example 2027-01-01). MIN_AGE is only a typing-mistake guard. */
  MAX_AGE_EXCLUSIVE: 14,
  MIN_AGE: 8,
  AGE_AS_OF: "2027-01-20"
};
