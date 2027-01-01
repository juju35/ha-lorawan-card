# Changelog

## 1.1.0 - 2027-01-01

### Features
- **`animations: false`**: stops everything that moves in one card, its animations and its transitions, and keeps its states and its buttons. In YAML and in the visual editor, for the full card and the mini card. Nothing changes without it, and the reduced motion setting of the system still stops them everywhere.

### Performance
- The JavaScript files of the release are minified: they are about a quarter smaller, so dashboards download and read them faster. Nothing else changes.

## 1.0.1 - 2026-12-27

### Fixes
- With the classic header (`illustration: false`), a page scrolled to its end no longer moves up when the card is drawn again.

## 1.0.0 - 2026-12-23

### Features

- **LoRaWAN Card** (`custom:lorawan-card`), on top of Home Assistant's [LoRaWAN integration](https://www.home-assistant.io/integrations/lorawan/): one tile per device with its main reading, the signal of its last message and its network server, and one tile per gateway.
- Silent devices: a LoRaWAN entity keeps its last value when its sensor stops sending, so the card watches the time of the last message (`silent_after_hours`, 24 by default).
- **Map** tab: the network server, the gateways, and each device linked to every gateway that received its last message, coloured by signal; a folding « Needs attention » list.
- Device popup: readings, battery, signal and SNR at each gateway, last message, join, downlink margin, connection, DevEUI, and a button to the device page.
- **LoRaWAN Mini Card** (`custom:lorawan-mini-card`): the network's status, the active devices and the issues, with a detail button that unfolds the full card.
- Animated banner, day and night; `illustration: false` for a classic header; `prefers-reduced-motion` honoured.
- Visual editors for both cards; `exclude` and `gateway_names` in YAML; 22 languages, each loaded on demand.
