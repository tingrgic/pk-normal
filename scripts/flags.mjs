/** Build-time switches. What is off stays out of dist/ with its code, text and images. */
export const flags = {
  shop: process.env.SHOW_SHOP === "1",
  duels: process.env.SHOW_DUELS === "1",
  sponsors: process.env.SHOW_SPONSORS !== "0",
};
export const define = {
  __SHOW_SHOP__: JSON.stringify(flags.shop),
  __SHOW_DUELS__: JSON.stringify(flags.duels),
  __SHOW_SPONSORS__: JSON.stringify(flags.sponsors),
};
