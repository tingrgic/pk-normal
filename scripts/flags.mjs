/** Build-time switches. Off by default: the code, its text and its images stay out of dist/. */
export const flags = {
  shop: process.env.SHOW_SHOP === "1",
  duels: process.env.SHOW_DUELS === "1",
  sponsors: process.env.SHOW_SPONSORS === "1",
};
export const define = {
  __SHOW_SHOP__: JSON.stringify(flags.shop),
  __SHOW_DUELS__: JSON.stringify(flags.duels),
  __SHOW_SPONSORS__: JSON.stringify(flags.sponsors),
};
