/*
 * DPS Varanasi Annual Show 2027: settings the school can edit without touching the page code.
 * Keep this file free of secrets. The Jodo payment link is a public link, not a key.
 * Supabase values (live site) come from ../js/config.js, written at build time.
 */
window.SHOW_CONFIG = {
  /* "live": bookings are saved in Supabase (needs the build's Supabase values). "demo": saved in this browser only. */
  MODE: "live",

  /* The school's Jodo payment page. Must start with https:// */
  PAYMENT_URL: "https://pay.jodo.in/pages/s364jcYme7wQfaJt",

  /* ---- PAYMENT QR: ONE SWAP SLOT (public page and /show/admin/ both read this) ----
     Currently a QR generated from the Jodo link above (a stand-in).
     To use Namita Ma'am's official QR: overwrite show/assets/payment-qr.png with her image
     (square, high resolution, ideally 2000px or more), or point PAYMENT_QR_SRC at a new file.
     Then set PAYMENT_QR_IS_OFFICIAL to true. */
  PAYMENT_QR_SRC: "assets/payment-qr.png",
  PAYMENT_QR_IS_OFFICIAL: false,

  /* ---- POSTER SLOTS (Ekta Ma'am will send the posters) ----
     Overwrite the placeholder files, or point *_SRC at the real files (jpg/png/webp/svg).
     Keep roughly a 5:7 portrait shape (e.g. 1000 x 1400 px); the slot crops to fit without moving the page.
     Set *_IS_PLACEHOLDER to false once the real poster is in; that hides the "poster to be added" caption. */
  POSTER_RIVER_SRC: "assets/annual-show-river-dec11.webp?v=timings1",
  POSTER_RIVER_IS_PLACEHOLDER: false,
  POSTER_MACBETH_SRC: "assets/annual-show-macbeth-dec11.webp?v=timings1",
  POSTER_MACBETH_IS_PLACEHOLDER: false,

  /* Ticket prices in rupees: Diamond is rows B to J, Gold is rows K to AE.
     The database enforces the same rows and prices (supabase/show_two_tiers.sql). */
  TIERS: { diamond: 999, gold: 599 },
  MAX_QTY: 10,

  /* Help line shown on the page. Empty = hidden (the school has not given a number for this event yet). */
  HELP_PHONE: "",

  /* Facts shown on the page and on the confirmation card. */
  SHOW_DATE_LABEL: "Sunday, 31 January 2027",
  VENUE: "Rudraksh International Cooperation & Convention Centre, Sigra, Varanasi",
  SHOW_TIME_LABEL: "4:00 PM to 8:00 PM",
  AUDIENCE_ENTRY_LABEL: "3:30 PM",
  SHOWS: [
    { time: "When the River Calls", title: "Event time: Sunday, 31 January 2027 · 4:00 PM to 8:00 PM" },
    { time: "Macbeth", title: "Event time: Sunday, 31 January 2027 · 4:00 PM to 8:00 PM" }
  ],

  /* ---- LANDING PAGE V2 OPTIONAL SECTIONS (preview) ----
     Both stay hidden until the school confirms. Set to true to show them. */
  SHOW_GUESTS: false,
  GUESTS: [],                 /* Keep empty until the school confirms.
                                 Not confirmed (29 Dec MOM: "almost final"):
                                 [{ name: "Akhilendra Mishra", role: "" }]
                              */
  SHOW_ROTARY_OFFER: false,
  ROTARY_OFFER_TEXT: "",      /* offer wording once confirmed */
};
