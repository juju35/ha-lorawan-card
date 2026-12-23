// ---------------------------------------------------------------------------
// Registration
// ---------------------------------------------------------------------------
import { pickerDefine } from "./card-picker.js";
import { VERSION } from "./core.js";
import { LorawanCard } from "./full-card.js";
import { LorawanMiniCard } from "./mini-card.js";
import { LorawanCardEditor, LorawanMiniCardEditor } from "./visual-editors.js";

export const define = (name, cls) => {
  if (!customElements.get(name)) pickerDefine(name, cls);
};
define("lorawan-card", LorawanCard);
define("lorawan-mini-card", LorawanMiniCard);
define("lorawan-card-editor", LorawanCardEditor);
define("lorawan-mini-card-editor", LorawanMiniCardEditor);

window.customCards = window.customCards || [];
for (const card of [
  {
    type: "lorawan-card",
    name: "LoRaWAN Card",
    description: "Every LoRaWAN device with its last reading, its signal and its battery, the gateways that hear it and the network map, under an animated banner.",
  },
  {
    type: "lorawan-mini-card",
    name: "LoRaWAN Mini Card",
    description: "The health of the LoRaWAN network at a glance, with a detail button to the full card.",
  },
]) {
  if (!window.customCards.some((c) => c.type === card.type))
    window.customCards.push({ ...card, preview: true, documentationURL: "https://github.com/juju35/ha-lorawan-card" });
}

console.info(
  `%c LORAWAN-CARD %c v${VERSION} `,
  "color: white; background: #2f8f5b; font-weight: 700;",
  "color: #2f8f5b; background: white; font-weight: 700;",
);
