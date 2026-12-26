/** Build-time switches. Off by default: the code, its text and its images stay out of dist/. */
export const flags = {
  shop: process.env.SHOW_SHOP === "1",
  duels: process.env.SHOW_DUELS === "1",
};
export const define = {
  __SHOW_SHOP__: JSON.stringify(flags.shop),
  __SHOW_DUELS__: JSON.stringify(flags.duels),
};
