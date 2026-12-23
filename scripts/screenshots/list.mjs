// Every capture of screenshots/: the stills (stills.mjs) and the GIFs (animations.mjs), each with its dark twin. The
// screenshots test reads it to flag a file of screenshots/ that no script produces any more.
// A light shot and its dark twin, both in English.
const pair = (file, extra = {}) => [
  { file, theme: "light", ...extra },
  { file: `${file}-dark`, theme: "dark", ...extra },
];

export const FULL = 480;
export const MINI = 400;
// The names given to the mock gateways (option gateway_names).
const NAMES = { "24e124fffef4a1c7": "House gateway", "24e124fffef78b30": "Hill gateway" };
export const SHOTS = [
  // The full card: one device silent (a device blinks red in the banner), one low battery.
  ...pair("card", { tag: "lorawan-card", config: { gateway_names: NAMES } }),
  // Every device heard lately.
  ...pair("card-healthy", { tag: "lorawan-card", config: { gateway_names: NAMES }, hass: { healthy: true } }),
  // The popup of a device received by two gateways, at the top of the card.
  ...pair("card-detail", { tag: "lorawan-card", config: { gateway_names: NAMES }, clicks: ['.tile[data-node="dev_garden"]'] }),
  // The Map tab, its « Needs attention » list unfolded.
  ...pair("card-map", { tag: "lorawan-card", config: { default_tab: "map", gateway_names: NAMES }, clicks: ['[data-action="attn"]'] }),
  // Without the illustration, issues first.
  ...pair("card-classic", { tag: "lorawan-card", config: { illustration: false, sort: "status", gateway_names: NAMES } }),
  // The mini card, with issues and healthy, and the same card unfolded by its detail button.
  ...pair("mini-card", { tag: "lorawan-mini-card", config: {}, width: MINI }),
  ...pair("mini-card-healthy", { tag: "lorawan-mini-card", config: {}, hass: { healthy: true }, width: MINI }),
  ...pair("mini-card-zoom", { tag: "lorawan-mini-card", config: { gateway_names: NAMES }, clicks: [".zoom"] }),
];

export const GIFS = [
  // The banner of a healthy network: the gateway and its devices, packets flowing along the links and the strip.
  { name: "banner", tag: "lorawan-card", width: 480, banner: true, config: {}, hass: { healthy: true } },
  // A device silent: it turns red with its link, and blinks.
  { name: "banner-silent", tag: "lorawan-card", width: 480, banner: true, config: {} },
];
