// ---------------------------------------------------------------------------
// LoRaWAN devices, from Home Assistant's LoRaWAN integration and its registries
// ---------------------------------------------------------------------------
import { ICONS } from "./core.js";
import { num, unavailableState } from "./helpers.js";

export const HOUR_MS = 3600000;

// A device of a LoRaWAN device integration (sensecap_lorawan…), from its registry identifier: the integration's domain and
// `<network id>:<DevEUI>` (homeassistant/components/lorawan/device_manager.py, device_identifier). Its DevEUI, or null.
export const devEuiOf = (device) => {
  for (const ident of device?.identifiers || []) {
    if (!Array.isArray(ident) || !/lorawan/i.test(String(ident[0]))) continue;
    const m = /:([0-9a-f]{16})$/i.exec(String(ident[1]));
    if (m) return m[1].toUpperCase();
  }
  return null;
};
export const isLorawanDevice = (d) => !!d && !d.disabled_by && devEuiOf(d) !== null;

// The entities of each device, memoized on the registry objects (Home Assistant replaces them on every change).
export let _byDevice = { entities: null, map: new Map() };
export const entitiesByDevice = (hass) => {
  if (_byDevice.entities === hass?.entities) return _byDevice.map;
  const map = new Map();
  for (const e of Object.values(hass?.entities || {})) {
    if (!e?.device_id) continue;
    if (!map.has(e.device_id)) map.set(e.device_id, []);
    map.get(e.device_id).push(e);
  }
  _byDevice = { entities: hass?.entities, map };
  return map;
};

// The LoRaWAN devices of the device registry, scanned once per registry object: the card looks them up on every state
// change of Home Assistant.
export const _registryDevices = new WeakMap();
export const registryDevices = (hass) => {
  const reg = hass?.devices;
  if (!reg) return [];
  let hit = _registryDevices.get(reg);
  if (!hit) _registryDevices.set(reg, (hit = Object.values(reg).filter(isLorawanDevice)));
  return hit;
};

// Every LoRaWAN device: those of the integration's snapshot (`node`; administrators only), then those the device registry
// alone knows (`node` null: another user, or a connection that is down). `exclude`: device ids, names or DevEUIs.
export const lorawanDevices = (hass, snapshot, config = {}) => {
  const exclude = new Set((Array.isArray(config.exclude) ? config.exclude : []).map((x) => String(x).toLowerCase()));
  const out = [];
  const seen = new Set();
  const add = (id, node, device, eui) => {
    const names = [id, eui, device?.name_by_user, device?.name, node?.name];
    if (names.some((n) => n && exclude.has(String(n).toLowerCase()))) return;
    out.push({ id, node, device, eui });
  };
  for (const node of snapshot?.devices || []) {
    const device = (node.device_id && hass?.devices?.[node.device_id]) || null;
    if (device) seen.add(device.id);
    if (device?.disabled_by || (config.show_unsupported === false && !node.device_id)) continue;
    add(node.device_id || `${node.connection?.entry_id}:${node.dev_eui}`, node, device, String(node.dev_eui || "").toUpperCase());
  }
  for (const device of registryDevices(hass)) if (!seen.has(device.id)) add(device.id, null, device, devEuiOf(device));
  return out;
};

// Domains a device's main entity is taken from, the first first; the sensors by device class (a battery last).
export const MAIN_DOMAINS = ["lock", "valve", "cover", "switch", "light", "climate", "binary_sensor", "sensor", "event", "button", "number", "select"];
export const SENSOR_RANK = ["moisture", "ph", "carbon_dioxide", "water", "volume", "distance", "temperature", "humidity", "conductivity", "illuminance"];
const isBattery = (dc) => ["battery", "signal_strength", "voltage"].includes(dc);

// What the card reads among a device's entities: its readings, the main one first, and its battery.
export const deviceEntities = (hass, deviceId) => {
  const list = (deviceId && entitiesByDevice(hass).get(deviceId)) || [];
  const states = hass?.states || {};
  const readings = [];
  let battery = null;
  list.forEach((e, i) => {
    const st = states[e.entity_id];
    if (!st) return;
    const domain = e.entity_id.split(".")[0];
    const dc = st.attributes?.device_class;
    if (domain === "sensor" && dc === "battery" && !battery) battery = e.entity_id;
    if (e.entity_category || e.hidden || isBattery(dc)) return;
    const d = MAIN_DOMAINS.indexOf(domain);
    const s = domain === "sensor" ? SENSOR_RANK.indexOf(dc) : 0;
    readings.push({ id: e.entity_id, rank: (d < 0 ? MAIN_DOMAINS.length : d) * 100 + (s < 0 ? SENSOR_RANK.length : s), i });
  });
  readings.sort((a, b) => a.rank - b.rank || a.i - b.i);
  return { all: list.map((e) => e.entity_id), readings: readings.map((r) => r.id), main: readings[0]?.id ?? null, battery };
};

// The icon of an entity, as an mdi path of ICONS (or an mdi name, for an entity icon of its own).
export const BINARY_ICONS = { door: "door", garage_door: "garage", window: "window", opening: "door", motion: "motion", occupancy: "motion", presence: "motion", moisture: "moisture", smoke: "smoke", battery: "battery" };
export const SENSOR_ICONS = { temperature: "temperature", humidity: "humidity", moisture: "water", ph: "ph", power: "power", energy: "power", carbon_dioxide: "co2", conductivity: "sprout", illuminance: "sun", atmospheric_pressure: "gauge", wind_speed: "wind", precipitation: "water", water: "water", volume: "water", distance: "ruler" };
export const DOMAIN_ICONS = { light: "light", lock: "lock", climate: "thermostat", valve: "valve", button: "button", event: "button", cover: "blinds", switch: "plug" };
export const iconOf = (hass, entityId) => {
  const st = entityId && hass?.states?.[entityId];
  if (!st) return { path: ICONS.chip };
  const custom = hass.entities?.[entityId]?.icon || st.attributes?.icon;
  if (custom) return { mdi: custom };
  const domain = entityId.split(".")[0];
  const dc = st.attributes?.device_class;
  let key = DOMAIN_ICONS[domain];
  if (domain === "binary_sensor") key = BINARY_ICONS[dc];
  if (domain === "sensor") key = SENSOR_ICONS[dc];
  return { path: ICONS[key] || ICONS.chip };
};

// A signal's quality, from its RSSI: LoRa still decodes far below the levels of other radios.
export const signalLevel = (rssi) => (rssi === null ? "none" : rssi >= -100 ? "strong" : rssi >= -110 ? "medium" : "weak");
// Its bar, from −130 dBm (the end of the range) to −60 dBm.
export const signalPct = (rssi) => (rssi === null ? 0 : Math.round(Math.max(4, Math.min(100, ((rssi + 130) / 70) * 100))));

const time = (v) => {
  const ms = v ? Date.parse(v) : Number.NaN;
  return Number.isFinite(ms) ? ms : null;
};

// Everything the card shows of a device. `status` is, by priority:
// - unavailable: Home Assistant marks its entities unavailable (its connection is down);
// - silent: no message for `silentHours`; its entities keep their last values, so only the time of its last message tells;
// - waiting: listed, but not heard since Home Assistant connected to the network server;
// - battery: heard, its battery low; unsupported: heard, but no integration reads it; ok.
// Without the snapshot (`node` null), nothing tells when a device was heard: it is never silent, and « ok » is grey.
// `level` is the colour: alert, warn, na (nothing to worry about, nothing to show) or ok.
export const deviceInfo = (hass, { id, node, device, eui }, { threshold = 20, silentHours = 24, now = Date.now() } = {}) => {
  const ents = deviceEntities(hass, device?.id);
  const states = hass?.states || {};
  const own = ents.all.map((e) => states[e]).filter(Boolean);
  const down = own.length > 0 && own.every(unavailableState);
  const receptions = (node?.receptions || [])
    .filter((r) => r?.gateway_id)
    .map((r) => ({ gateway: String(r.gateway_id), rssi: num(r.rssi), snr: num(r.snr) }))
    .sort((a, b) => (b.rssi ?? -999) - (a.rssi ?? -999));
  // Known from the integration's snapshot only. The last change of its entities would lie both ways: a door that stays
  // shut does not change, and a restart of Home Assistant changes everything.
  const lastUplink = node ? time(node.last_uplink) : null;
  const external = node?.external_power_source === true;
  const battery = external ? null : (num(node?.battery_level) ?? num(ents.battery ? states[ents.battery]?.state : null));
  const silent = lastUplink !== null && silentHours > 0 && now - lastUplink >= silentHours * HOUR_MS;
  const supported = !node || !!node.device_id;
  const status = down ? "unavailable" : silent ? "silent" : node && lastUplink === null ? "waiting" : battery !== null && battery < threshold ? "battery" : supported ? "ok" : "unsupported";
  return {
    id,
    eui,
    device,
    node,
    name: device?.name_by_user || device?.name || node?.name || eui || id,
    maker: device?.manufacturer || node?.manufacturer || null,
    model: device?.model || node?.model || null,
    connection: node?.connection || null,
    ents,
    icon: iconOf(hass, ents.main),
    main: ents.main,
    status,
    level: { unavailable: "alert", silent: "alert", battery: "warn", waiting: "na", unsupported: "na", ok: node ? "ok" : "na" }[status],
    battery,
    external,
    supported,
    receptions,
    rssi: receptions[0]?.rssi ?? null,
    lastUplink,
    lastJoin: time(node?.last_join),
    lastStatus: time(node?.last_status),
    margin: num(node?.downlink_margin),
  };
};

// Network-wide counts. Active: heard within the limit, whether an integration reads the device or not.
export const summaryOf = (infos) => {
  const n = (s) => infos.filter((i) => i.status === s).length;
  const silent = n("silent");
  const unavailable = n("unavailable");
  const lowBattery = n("battery");
  const waiting = n("waiting");
  return { total: infos.length, active: infos.length - silent - unavailable - waiting, silent, unavailable, lowBattery, waiting, issues: silent + unavailable + lowBattery, unheard: infos.filter((i) => !i.node).length };
};

// The gateways, from the last message of each device: Home Assistant knows nothing else of them (no state of their own),
// so a gateway is as recent as the last message it relayed. `names` (option gateway_names) gives them a name.
export const gatewaysOf = (infos, names = {}, { silentHours = 24, now = Date.now() } = {}) => {
  const label = new Map(Object.entries(names && typeof names === "object" ? names : {}).map(([k, v]) => [k.toLowerCase(), String(v)]));
  const out = new Map();
  for (const i of infos) {
    for (const r of i.receptions) {
      const key = r.gateway.toLowerCase();
      if (!out.has(key)) out.set(key, { id: key, name: label.get(key) || r.gateway, devices: 0, best: null, last: null });
      const g = out.get(key);
      g.devices++;
      if (r.rssi !== null && (g.best === null || r.rssi > g.best)) g.best = r.rssi;
      if (i.lastUplink !== null && (g.last === null || i.lastUplink > g.last)) g.last = i.lastUplink;
    }
  }
  for (const g of out.values()) g.level = silentHours > 0 && g.last !== null && now - g.last >= silentHours * HOUR_MS ? "alert" : "ok";
  return [...out.values()];
};

// The name of a connection's network server, and its tag's colour.
export const CONNECTIONS = { chirpstack: ["ChirpStack", "chirpstack"], thethingsnetwork_lorawan: ["TTN", "ttn"] };
export const connectionTag = (c) => (c ? CONNECTIONS[c.domain] || [c.title || c.domain, "other"] : null);

// ---------------------------------------------------------------------------
// The integration's snapshot (lorawan/devices/subscribe): one subscription for the page while a card is shown
// ---------------------------------------------------------------------------

export const RETRY_MS = 60 * 1000;
export const store = { rev: 0, snapshot: null, subs: 0, unsub: null, pending: false, failedAt: 0, cards: new Set() };
export const bump = () => {
  store.rev++;
  for (const c of store.cards) c._dataChanged();
};

export const isAdmin = (hass) => !!hass?.user?.is_admin;
export const hasLorawan = (hass) => !Array.isArray(hass?.config?.components) || hass.config.components.includes("lorawan");

// Subscribes when it is not yet; called again on every render, so that a failure is tried again a minute later (the
// integration may still be starting). Home Assistant's connection subscribes again by itself after a reconnection.
export const ensureSnapshot = (hass) => {
  if (store.subs <= 0 || store.unsub || store.pending || !isAdmin(hass) || !hasLorawan(hass)) return;
  if (typeof hass?.connection?.subscribeMessage !== "function" || Date.now() - store.failedAt < RETRY_MS) return;
  store.pending = true;
  Promise.resolve()
    .then(() =>
      hass.connection.subscribeMessage(
        (msg) => {
          store.snapshot = { devices: Array.isArray(msg?.devices) ? msg.devices : [], connections: Array.isArray(msg?.connections) ? msg.connections : [] };
          bump();
        },
        { type: "lorawan/devices/subscribe" },
      ),
    )
    .then(
      (unsub) => {
        store.pending = false;
        store.unsub = unsub;
        if (store.subs <= 0) dropSnapshot();
      },
      () => {
        store.pending = false;
        store.failedAt = Date.now();
      },
    );
};
export const holdSnapshot = () => {
  store.subs++;
};
export const releaseSnapshot = () => {
  store.subs = Math.max(0, store.subs - 1);
  if (store.subs === 0) dropSnapshot();
};
// The last snapshot is kept: a card shown again starts from it until the new one is in.
export const dropSnapshot = () => {
  const u = store.unsub;
  store.unsub = null;
  if (u)
    Promise.resolve()
      .then(() => u())
      .catch(() => {});
};
