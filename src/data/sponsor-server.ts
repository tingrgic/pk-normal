/**
 * Where the parts of the sponsors' offer live. When the site moves to another address, change it here, add the new
 * address to the Turnstile widget and publish the server again; see docs/sponsors.md.
 */
/** The public site. Offers come from its pages. */
export const siteAddress = "https://pikadonormal.com/";
/** Where the site stood until the end of 2026. Its copy there may still send offers, and nothing else may. */
export const formerAddress = "https://tingrgic.github.io/pk-normal/";
/** The Worker that stores the offers and shows them to the club. */
export const serverAddress = "https://pk-normal-test.tingrgicshop.workers.dev/";
/** Cloudflare Turnstile, the check against bots. This key is public; its secret half is only on the server. */
export const turnstileKey = "0x4AAAAAAHKJAUKk80sm8sjx";
