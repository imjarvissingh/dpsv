/* Marks the page as script-enabled before first paint. External so the site CSP (script-src 'self') allows it. */
document.documentElement.classList.remove("no-js");
document.documentElement.classList.add("js");
