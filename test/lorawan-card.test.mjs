import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { mockHass, NOW } from "../scripts/screenshots/mock.mjs";
import { load } from "./load.mjs";

const mc = load([
  "devEuiOf", "lorawanDevices", "deviceEntities", "deviceInfo", "gatewaysOf", "signalLevel", "ensureSnapshot", "holdSnapshot",
  "releaseSnapshot", "store", "plural", "STRINGS", "LorawanCard", "LorawanMiniCard", "LorawanCardEditor", "LorawanMiniCardEditor",
  "lorawanMapNet", "lorawanMapSvg", "layoutLorawanMap", "LORAWAN_MAP_W", "LORAWAN_MAP_H", "document", "window", "history",
]);

const settle = async () => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
};
const reset = () => Object.assign(mc.store, { snapshot: null, subs: 0, unsub: null, pending: false, failedAt: 0 });
beforeEach(reset);
// The mock's snapshot in the shared store, as if a card had subscribed to it.
const withData = async (hass = mockHass()) => {
  await hass.connection.subscribeMessage((s) => (mc.store.snapshot = s), { type: "lorawan/devices/subscribe" });
  return hass;
};
const card = (Cls, config = {}, hass = mockHass()) => {
  const el = new Cls();
  el._now = () => NOW;
  el._config = { type: "custom:x", ...config };
  el._hass = hass;
  el._update = () => {};
  return el;
};
const render = (el) => {
  el._collect();
  return el._render();
};
const text = (html) => html.replace(/<style>[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const HOUSE = "24e124fffef4a1c7";
const HILL = "24e124fffef78b30";
const METER = "ttn_entry:a84041f1c18a2d55";
// The ids of gateway_names in any case.
const NAMES = { [HOUSE.toUpperCase()]: "House", [HILL]: "Hill" };
const infoOf = (hass, id, opts = {}) => mc.deviceInfo(hass, mc.lorawanDevices(hass, mc.store.snapshot).find((d) => d.id === id), { now: NOW, ...opts });

test("the DevEUI of a LoRaWAN device, from its registry identifier; other integrations have none", () => {
  assert.equal(mc.devEuiOf({ identifiers: [["sensecap_lorawan", "entry:2cf7f1c04340012a"]] }), "2CF7F1C04340012A");
  assert.equal(mc.devEuiOf({ identifiers: [["zha", "00:2cf7f1c04340012a"]] }), null);
  assert.equal(mc.devEuiOf({ identifiers: [["sensecap_lorawan", "entry"]] }), null);
  assert.equal(mc.devEuiOf({}), null);
});

test("the devices: the snapshot's, then those only the registry knows; exclude and show_unsupported leave some out", async () => {
  const hass = await withData();
  const ids = (config, snap = mc.store.snapshot) => [...mc.lorawanDevices(hass, snap, config)].map((d) => d.id);
  assert.equal(ids().length, 8);
  assert.ok(ids().includes(METER));
  assert.equal(ids({ show_unsupported: false }).length, 7);
  assert.equal(ids({ exclude: ["dev_garden", "orchard", "A84041F1C18A2D55"] }).length, 5);
  // Without the snapshot, the registry's own; with a partial one, no device twice.
  assert.equal(ids({}, null).length, 7);
  const partial = ids({}, { devices: mc.store.snapshot.devices.slice(0, 2) });
  assert.equal(partial.length, 7);
  assert.equal(new Set(partial).size, 7);
  // A device disabled in Home Assistant is left out, even while the snapshot lists it.
  const devices = { ...hass.devices, dev_garden: { ...hass.devices.dev_garden, disabled_by: "user" } };
  assert.ok(!mc.lorawanDevices({ ...hass, devices }, mc.store.snapshot).some((d) => d.eui === "2CF7F1C04340012A"));
});

test("a device's readings, the main one first, and its battery", () => {
  const hass = mockHass();
  const soil = mc.deviceEntities(hass, "dev_garden");
  assert.equal(soil.main, "sensor.vegetable_garden_soil_moisture");
  assert.equal(soil.battery, "sensor.vegetable_garden_battery");
  assert.ok(!soil.readings.includes(soil.battery));
  assert.equal(mc.deviceEntities(hass, "dev_pond").main, "sensor.pond_ph");
  assert.equal(mc.deviceEntities(hass, "dev_weather").main, "sensor.weather_station_temperature");
  assert.equal(mc.deviceEntities(hass, null).main, null);
});

test("a device is silent from the time of its last message, its entities keeping their last values", async () => {
  const hass = await withData();
  assert.equal(hass.states["sensor.meadow_gate_temperature"].state, "15.6");
  assert.equal(infoOf(hass, "dev_meadow").status, "silent");
  assert.equal(infoOf(hass, "dev_meadow", { silentHours: 72 }).status, "ok");
  assert.equal(infoOf(hass, "dev_meadow", { silentHours: 0 }).status, "ok");
  // At the limit, to the millisecond.
  const at = NOW - 14 * 60000 + 24 * 3600000;
  assert.equal(infoOf(hass, "dev_garden", { now: at - 1 }).status, "ok");
  assert.equal(infoOf(hass, "dev_garden", { now: at }).status, "silent");
});

test("the other statuses: low battery, unsupported, external power, waiting, unavailable", async () => {
  const hass = await withData();
  assert.equal(infoOf(hass, "dev_greenhouse").status, "battery");
  assert.equal(infoOf(hass, "dev_greenhouse", { threshold: 10 }).status, "ok");
  assert.equal(infoOf(hass, METER).status, "unsupported");
  assert.equal(infoOf(hass, METER).level, "na");
  assert.equal(infoOf(hass, "dev_weather").battery, null);
  assert.equal(infoOf(hass, "dev_weather").external, true);
  const node = { ...mc.store.snapshot.devices[0], last_uplink: null };
  assert.equal(mc.deviceInfo(hass, { id: "dev_garden", node, device: hass.devices.dev_garden, eui: "X" }, { now: NOW }).status, "waiting");
  for (const [id, st] of Object.entries(hass.states)) if (id.startsWith("sensor.pond_")) hass.states[id] = { ...st, state: "unavailable" };
  assert.equal(infoOf(hass, "dev_pond").status, "unavailable");
  // Without the snapshot, the battery entity.
  mc.store.snapshot = null;
  assert.equal(infoOf(hass, "dev_garden").battery, 91);
});

test("without the snapshot, neither an old change nor a recent one tells when a device was heard", () => {
  const hass = mockHass({ admin: false });
  mc.store.snapshot = null;
  for (const ago of [1, 30, 200]) {
    const states = Object.fromEntries(Object.entries(hass.states).map(([id, st]) => [id, { ...st, last_updated: new Date(NOW - ago * 3600000).toISOString() }]));
    const i = infoOf({ ...hass, states }, "dev_garden");
    assert.deepEqual([i.status, i.level, i.lastUplink], ["ok", "na", null]);
  }
  const fine = mockHass({ admin: false, healthy: true });
  for (const [id, st] of Object.entries(fine.states)) if (st.attributes?.device_class === "battery") fine.states[id] = { ...st, state: "90" };
  for (const config of [{}, { default_tab: "map" }]) {
    const html = render(card(mc.LorawanCard, config, fine));
    assert.match(html, /bst s-na/);
    assert.doesNotMatch(text(html), /[Hh]ealthy|active/);
  }
});

test("signal levels: strong from −100 dBm, medium from −110 dBm", () => {
  assert.deepEqual([-100, -101, -110, -111, null].map((v) => mc.signalLevel(v)), ["strong", "medium", "medium", "weak", "none"]);
});

test("summary and gateways, from each device's last message", async () => {
  const el = card(mc.LorawanCard, { gateway_names: NAMES }, await withData());
  el._collect();
  assert.deepEqual({ ...el._summary }, { total: 8, active: 7, silent: 1, unavailable: 0, lowBattery: 1, waiting: 0, issues: 2, unheard: 0 });
  assert.deepEqual([...el._gateways].map((g) => [g.name, g.devices, g.best, g.last, g.level]), [
    ["Hill", 5, -91, NOW - 6 * 60000, "ok"],
    ["House", 5, -78, NOW - 6 * 60000, "ok"],
  ]);
  // Nothing relayed for a day: the gateway itself is suspect. Without a name, its id.
  const late = [...mc.gatewaysOf(el._infos, {}, { now: NOW + 25 * 3600000 })];
  assert.ok(late.every((g) => g.level === "alert"));
  assert.equal(late[0].name, HOUSE);
});

test("one subscription for every card, dropped with the last one, tried again a minute after a failure", async () => {
  const hass = mockHass();
  let [subs, unsubs, failed] = [0, 0, 0];
  const real = hass.connection.subscribeMessage;
  hass.connection.subscribeMessage = async (cb, msg) => {
    subs++;
    await real(cb, msg);
    return () => unsubs++;
  };
  mc.ensureSnapshot(hass);
  assert.equal(subs, 0, "no card shown");
  mc.holdSnapshot();
  mc.holdSnapshot();
  mc.ensureSnapshot(hass);
  mc.ensureSnapshot(hass);
  await settle();
  mc.ensureSnapshot(hass);
  await settle();
  assert.equal(subs, 1);
  assert.equal(mc.store.snapshot.devices.length, 8);
  mc.releaseSnapshot();
  await settle();
  assert.equal(unsubs, 0);
  mc.releaseSnapshot();
  await settle();
  assert.equal(unsubs, 1);
  // A failure: not asked again on every state change.
  reset();
  mc.holdSnapshot();
  hass.connection.subscribeMessage = async () => {
    failed++;
    throw { code: "unknown_command" };
  };
  const ask = async () => {
    mc.ensureSnapshot(hass);
    await settle();
  };
  await ask();
  await ask();
  assert.equal(failed, 1);
  mc.store.failedAt -= 61000;
  await ask();
  assert.equal(failed, 2);
});

test("a card gone before its subscription is in drops it", async () => {
  const hass = mockHass();
  let unsubs = 0;
  hass.connection.subscribeMessage = async () => () => unsubs++;
  mc.holdSnapshot();
  mc.ensureSnapshot(hass);
  mc.releaseSnapshot();
  await settle();
  assert.equal(unsubs, 1);
  assert.equal(mc.store.unsub, null);
});

test("another user than an administrator: no subscription, the devices from their entities, a note, no network button", async () => {
  await withData();
  const hass = mockHass({ admin: false });
  let subs = 0;
  hass.connection.subscribeMessage = async () => subs++;
  mc.holdSnapshot();
  mc.ensureSnapshot(hass);
  await settle();
  assert.equal(subs, 0);
  const html = render(card(mc.LorawanCard, {}, hass));
  const txt = text(html);
  assert.match(txt, /Gateways and signals are shown to administrators only\./);
  assert.equal((html.match(/data-node="/g) || []).length, 7);
  assert.doesNotMatch(txt, /dBm/);
  assert.doesNotMatch(html, /config\/lorawan/);
  // Nothing tells when a device was heard: neither silent nor active.
  assert.match(txt, /7 devices 1 low battery/);
  assert.doesNotMatch(txt, /[Ss]ilent|active|[Hh]ealthy/);
  assert.match(text(render(card(mc.LorawanCard, { default_tab: "map" }, hass))), /administrators only/);
});

test("the full card: stats, status chips, connections, a tile per gateway and per device, the network button", async () => {
  const html = render(card(mc.LorawanCard, { gateway_names: NAMES }, await withData()));
  const txt = text(html);
  assert.match(html, /<span>8 devices<\/span><span>2 gateways<\/span>/);
  assert.match(txt, /7 \/ 8 active 1 silent 1 low battery ChirpStack · TTN/);
  assert.match(txt, /House Best signal −78 dBm · 6 minutes ago 5 devices/);
  assert.equal((html.match(/data-node="/g) || []).length, 8);
  assert.match(txt, /Vegetable garden 31% · −78 dBm ChirpStack/);
  assert.match(txt, /Meadow gate Silent · 2 d TTN/);
  assert.match(txt, /Greenhouse Battery 14% ChirpStack/);
  assert.match(txt, /Water meter Not supported · −101 dBm TTN/);
  assert.match(html, /class="tile lvl-alert"[^>]*data-node="dev_meadow"/);
  assert.match(html, /class="btn primary" data-nav="\/config\/lorawan"/);
  // The silent device blinks red in the banner; a healthy network has none.
  assert.match(html, /class="dev down"/);
  assert.doesNotMatch(render(card(mc.LorawanCard, {}, await withData(mockHass({ healthy: true })))), /class="dev down"/);
});

test("sort, columns, show_gateways, show_open, show_unsupported and illustration", async () => {
  const hass = await withData();
  const r = (config) => render(card(mc.LorawanCard, config, hass));
  const order = (html) => [...html.matchAll(/data-node="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(order(r({})).slice(0, 2), ["dev_cellar", "dev_greenhouse"]);
  assert.deepEqual(order(r({ sort: "status" })).slice(0, 2), ["dev_meadow", "dev_greenhouse"]);
  assert.match(r({ columns: 3 }), /--cols:3/);
  assert.doesNotMatch(r({ show_gateways: false }), /data-key="g-/);
  assert.doesNotMatch(r({ show_open: false }), /config\/lorawan/);
  assert.doesNotMatch(r({ show_unsupported: false }), /Water meter/);
  const classic = r({ illustration: false });
  assert.doesNotMatch(classic, /class="scene"/);
  assert.match(classic, /<div class="header"><div class="badge s-alert">/);
});

test("the names of the devices and gateways are escaped", async () => {
  const hass = await withData();
  hass.devices = { ...hass.devices, dev_garden: { ...hass.devices.dev_garden, name: "<img src=x>" } };
  for (const default_tab of ["devices", "map"]) {
    const html = render(card(mc.LorawanCard, { default_tab, gateway_names: { [HOUSE]: "<b>x" } }, hass));
    assert.doesNotMatch(html, /<img|<b>/);
    assert.match(html, /&lt;img/);
  }
});

test("the badge's colour is the network's status, on both cards", async () => {
  for (const [opts, cls] of [[{}, "s-alert"], [{ healthy: true }, "s-ok"]]) {
    const hass = await withData(mockHass(opts));
    for (const C of [mc.LorawanCard, mc.LorawanMiniCard]) assert.match(render(card(C, {}, hass)), new RegExp(`class="badge ${cls}"`));
  }
});

test("night banner: the dark theme alone, whatever the sun", () => {
  const sun = (state, dark = false) => {
    const h = mockHass({ dark });
    return { ...h, states: { ...h.states, "sun.sun": { entity_id: "sun.sun", state, attributes: {} } } };
  };
  assert.doesNotMatch(render(card(mc.LorawanCard, {}, sun("below_horizon"))), /banner night/);
  assert.match(render(card(mc.LorawanCard, {}, sun("below_horizon", true))), /class="banner night"/);
  assert.match(render(card(mc.LorawanCard, {}, sun("above_horizon", true))), /class="banner night"/);
  assert.doesNotMatch(render(card(mc.LorawanCard, {}, sun("above_horizon"))), /banner night/);
  assert.doesNotMatch(render(card(mc.LorawanCard, { illustration_theme: "day" }, sun("above_horizon", true))), /banner night/);
  assert.match(render(card(mc.LorawanCard, { illustration_theme: "night" }, sun("above_horizon"))), /class="banner night"/);
  assert.doesNotMatch(render(card(mc.LorawanCard, { illustration_theme: "day" }, sun("below_horizon"))), /banner night/);
});

test("night banner: forced, else the dark theme", () => {
  assert.match(render(card(mc.LorawanCard, { illustration_theme: "night" })), /class="banner night"/);
  assert.match(render(card(mc.LorawanCard, {}, mockHass({ dark: true }))), /class="banner night"/);
  assert.doesNotMatch(render(card(mc.LorawanCard, { illustration_theme: "day" }, mockHass({ dark: true }))), /banner night/);
});

test("a click on a device opens its popup: readings, gateways, facts; a click elsewhere, Escape or leaving closes it", async () => {
  const el = card(mc.LorawanCard, { gateway_names: NAMES }, await withData());
  el._collect();
  const open = () => el._click({ composedPath: () => [{ dataset: { node: "dev_garden" } }], detail: 1 });
  open();
  const txt = text(el._render());
  assert.match(txt, /31% Soil moisture 17\.4 °C Soil temperature 91% Battery/);
  assert.match(txt, /Received by House −78 dBm · SNR 9\.2 dB Hill −106 dBm · SNR 1\.5 dB/);
  assert.match(txt, /Last message 14 minutes ago Joined 40 days ago Downlink margin 18 dB Connection Home network DevEUI 2CF7F1C04340012A/);
  el._onOutside({ composedPath: () => [] });
  assert.equal(el._detail, null);
  open();
  el._onKey({ key: "Escape", stopPropagation() {} });
  assert.equal(el._detail, null);
  open();
  el.disconnectedCallback();
  assert.equal(el._detail, null);
});

test("the popup's button opens the device page; a device no integration reads has none", async () => {
  const el = card(mc.LorawanCard, {}, await withData());
  el._collect();
  el._click({ composedPath: () => [{ dataset: { node: METER } }], detail: 1 });
  assert.match(text(el._render()), /Water meter Northgate · LoRa Pulse Counter/);
  assert.doesNotMatch(el._render(), /Open device/);
  el._closeDetail(false);
  el._click({ composedPath: () => [{ dataset: { node: "dev_meadow" } }], detail: 1 });
  el._click({ composedPath: () => [{ dataset: { nav: "/config/devices/device/dev_meadow" } }], detail: 1 });
  assert.equal(mc.history.last, "/config/devices/device/dev_meadow");
  assert.equal(el._detail, null);
});

test("no LoRaWAN device at all, or every device left out by the options", async () => {
  assert.match(render(card(mc.LorawanCard, {}, { ...mockHass(), devices: {} })), /No LoRaWAN device found/);
  const hass = await withData();
  const exclude = mc.store.snapshot.devices.map((d) => d.name);
  const html = render(card(mc.LorawanCard, { exclude }, hass));
  assert.doesNotMatch(html, /No LoRaWAN device found/);
  assert.match(html, /No devices/);
  assert.doesNotMatch(text(render(card(mc.LorawanCard, { exclude, default_tab: "map" }, hass))), /healthy/);
});

test("the mini card: the status and the chips", async () => {
  const html = render(card(mc.LorawanMiniCard, {}, await withData()));
  assert.match(text(html), /LoRaWAN 2 issues 7 \/ 8 active 1 silent 1 low battery/);
  assert.match(html, /class="banner"/);
  assert.match(html, /class="chip bst s-alert" role="img" title="2 issues"/);
  assert.doesNotMatch(html, /data-node=/);
  assert.doesNotMatch(render(card(mc.LorawanMiniCard, { illustration: false })), /class="scene"/);
  assert.match(text(render(card(mc.LorawanMiniCard, {}, await withData(mockHass({ healthy: true }))))), /LoRaWAN Healthy 8 \/ 8 active/);
});

test("the map: a link to every gateway of the last message, each device near its best one, everything in the frame", async () => {
  const el = card(mc.LorawanCard, { default_tab: "map" }, await withData());
  const html = render(el);
  const net = el._net;
  const leaf = (id) => net.leaves.find((n) => n.id === id);
  assert.equal(net.hubs.length, 2);
  assert.equal(net.leaves.length, el._summary.total);
  assert.equal(leaf("dev_garden").parent, HOUSE);
  assert.deepEqual([...leaf("dev_garden").links].map((l) => l.signal), ["strong", "medium"]);
  const { pos } = mc.layoutLorawanMap(net);
  for (const [id, p] of pos) assert.ok(p.x > 10 && p.x < mc.LORAWAN_MAP_W - 10 && p.y > 20 && p.y < mc.LORAWAN_MAP_H - 20, id);
  const to = (g) => Math.hypot(pos.get("d:dev_pond").x - pos.get(`g:${g}`).x, pos.get("d:dev_pond").y - pos.get(`g:${g}`).y);
  assert.ok(to(HILL) < to(HOUSE));
  assert.match(html, /<line class="s-medium down"/);
  assert.match(html, /<line class="s-weak"/);
  assert.match(html, /<line class="trunk-line flow"/);
  assert.match(html, /aria-label="LoRaWAN network map: 8 devices"/);
  assert.match(text(html), /2 issues 75% healthy ChirpStack · TTN/);
  assert.equal((html.match(/<g class="node"/g) || []).length, 8);
});

test("the map: a single gateway in the centre, a device never heard, names left out past ten devices", () => {
  const info = (i, receptions) => ({ id: `d${i}`, name: `Name ${i}`, level: "ok", receptions });
  const one = mc.lorawanMapNet([info(1, [{ gateway: "A", rssi: -80 }]), info(2, [])], [{ id: "a", name: "A", level: "ok" }]);
  assert.equal(mc.layoutLorawanMap(one).pos.get("g:a").x, mc.LORAWAN_MAP_W / 2);
  const svg = mc.lorawanMapSvg(one, { map: "m", server: "s" });
  assert.doesNotMatch(svg, /class="core"/);
  assert.match(svg, /<line class="s-none"/);
  assert.match(svg, />Name 1<\/text>/);
  const many = mc.lorawanMapNet(Array.from({ length: 11 }, (_, i) => info(i, [])), []);
  assert.doesNotMatch(mc.lorawanMapSvg(many, { map: "m", server: "s" }), />Name 1<\/text>/);
});

test("the Map tab: « Needs attention » folded, unfolded, folded back; the tabs by click and keyboard", async () => {
  const el = card(mc.LorawanCard, { default_tab: "map" }, await withData());
  const html = render(el);
  assert.match(html, /data-tab="map" aria-selected="true" aria-controls="lw-panel" tabindex="0"/);
  assert.match(text(html), /Needs attention · 2/);
  assert.doesNotMatch(html, /class="list"/);
  el._click({ composedPath: () => [{ dataset: { action: "attn" } }], detail: 1 });
  const txt = text(el._render());
  assert.match(txt, /Greenhouse Last seen 22 minutes ago · ChirpStack Battery 14%/);
  assert.match(txt, /Meadow gate Last seen 2 days ago · TTN Silent/);
  el._onOutside({ composedPath: () => [] });
  assert.equal(el._attnOpen, false);
  el._click({ composedPath: () => [{ dataset: { tab: "devices" } }], detail: 1 });
  assert.match(el._render(), /class="grid"/);
  for (const [key, tab] of [["ArrowRight", "map"], ["ArrowRight", "devices"], ["End", "map"], ["Home", "devices"]]) {
    el._tabKey({ key, preventDefault() {} });
    assert.equal(el._activeTab(), tab);
  }
});

test("the card is drawn again only when what it shows changes", async () => {
  const hass = await withData();
  const el = card(mc.LorawanCard, {}, hass);
  const sig = el._signature();
  const changed = (states) => {
    el._hass = { ...hass, states: { ...hass.states, ...states } };
    const now = el._signature();
    return now.length !== sig.length || now.some((v, i) => v !== sig[i]);
  };
  assert.equal(changed({ "light.x": { state: "on" } }), false);
  assert.equal(changed({ "sensor.pond_ph": { ...hass.states["sensor.pond_ph"], state: "7.5" } }), true);
});

test("the mini card's detail button unfolds the full card; a click outside folds it back", () => {
  const el = card(mc.LorawanMiniCard);
  el._collect();
  const zoom = { classList: { contains: (c) => c === "zoom" }, dataset: {} };
  el._click({ composedPath: () => [zoom], detail: 1, stopPropagation() {} });
  assert.equal(el._zoomed, true);
  assert.match(el._render(), /data-node=/);
  assert.deepEqual({ ...el.getGridOptions() }, { columns: 12, min_columns: 8 });
  // A device popup open: the click outside only closes the popup.
  el._click({ composedPath: () => [{ dataset: { node: "dev_garden" } }], detail: 1 });
  const out = { composedPath: () => [] };
  el._onOutside(out);
  el._onFold(out);
  assert.equal(el._detail, null);
  assert.equal(el._zoomed, true);
  el._onFold({ composedPath: () => [] });
  assert.equal(el._zoomed, false);
  assert.deepEqual({ ...el.getGridOptions() }, { columns: 6, min_columns: 6 });
  assert.doesNotMatch(render(card(mc.LorawanMiniCard, { zoom: false })), /class="zoom/);
  // Leaving the page folds it back.
  el._setZoom(true);
  el.disconnectedCallback();
  assert.equal(el._zoomed, false);
});

test("the editors keep the YAML minimal and the mini card's editor has the full card's options", () => {
  const ed = new mc.LorawanCardEditor();
  let form;
  mc.document.createElement = (tag) => {
    form = { tag, listeners: {}, addEventListener(t, f) { this.listeners[t] = f; } };
    return form;
  };
  ed.appendChild = () => {};
  ed.dispatchEvent = (ev) => {
    ed.last = ev.detail.config;
  };
  ed.setConfig({ type: "custom:lorawan-card" });
  ed.hass = mockHass();
  assert.equal(form.data.columns, 2);
  assert.equal(form.data.show_gateways, true);
  assert.equal(form.data.silent_after_hours, 24);
  form.listeners["value-changed"]({
    stopPropagation() {},
    detail: { value: { type: "custom:lorawan-card", default_tab: "devices", columns: 2, sort: "status", show_gateways: true, silent_after_hours: 24, battery_threshold: 20, illustration_theme: "auto", title: "" } },
  });
  assert.deepEqual({ ...ed.last }, { type: "custom:lorawan-card", sort: "status" });
  const names = (schema) => schema.flatMap((s) => (s.schema ? names(s.schema) : [s.name]));
  const full = names(ed._schema());
  const mini = new mc.LorawanMiniCardEditor();
  mini._config = {};
  const miniNames = names(mini._schema());
  for (const n of full) assert.ok(miniNames.includes(n), n);
  assert.ok(miniNames.includes("zoom") && !full.includes("zoom"));
  // Lists stay YAML only.
  assert.ok(!full.includes("exclude") && !full.includes("gateway_names"));
});

test("the editor sets its form's data and schema again only when they change", () => {
  const ed = new mc.LorawanCardEditor();
  let form;
  let sets = 0;
  mc.document.createElement = (tag) => {
    form = { tag, listeners: {}, addEventListener(t, f) { this.listeners[t] = f; } };
    let data;
    Object.defineProperty(form, "data", { get: () => data, set: (v) => { sets++; data = v; } });
    return form;
  };
  ed.appendChild = () => {};
  ed.setConfig({ type: "custom:lorawan-card" });
  ed.hass = mockHass();
  const schema = form.schema;
  const before = sets;
  ed.hass = mockHass();
  assert.equal(sets, before);
  assert.equal(form.schema, schema);
  ed.setConfig({ type: "custom:lorawan-card", columns: 3 });
  assert.equal(sets, before + 1);
});

test("the editor sets its schema and labels again once the language's translations are in", () => {
  const ed = new mc.LorawanCardEditor();
  let form;
  mc.document.createElement = (tag) => (form = { tag, listeners: {}, addEventListener(t, f) { this.listeners[t] = f; } });
  ed.appendChild = () => {};
  // Until its file has loaded, a language reads the English texts (scripts/i18n-split.mjs).
  const fr = { ...mc.STRINGS.fr };
  for (const k of Object.keys(fr)) mc.STRINGS.fr[k] = mc.STRINGS.en[k];
  try {
    const config = { type: "custom:lorawan-card", language: "fr" };
    ed.setConfig(config);
    ed.hass = mockHass();
    const [schema, label] = [form.schema, form.computeLabel];
    assert.equal(label({ name: "language" }), mc.STRINGS.en.language);
    Object.assign(mc.STRINGS.fr, fr);
    // The redraw the translations loader asks for once the file is in.
    ed.setConfig(config);
    assert.notEqual(form.schema, schema);
    assert.notEqual(form.computeLabel, label);
    assert.ok(JSON.stringify(form.schema).includes(JSON.stringify(fr.lang_auto)));
    assert.equal(form.computeLabel({ name: "language" }), fr.language);
  } finally {
    Object.assign(mc.STRINGS.fr, fr);
  }
});

test("charter: no filled button — an outline on a see-through face, the main actions in the accent colour", async () => {
  const html = render(card(mc.LorawanCard, {}, await withData()));
  const css = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
  assert.ok(css, "the card's styles");
  for (const [, sel, body] of css.matchAll(/([^{}]*(?:button|\.btn|\.close|\.zoom)[^{}]*)\{([^}]*)\}/g)) {
    // Hover tints, and the frosted buttons on the illustrated banner, keep their face (ha-* charter).
    if (/:hover|\.banner/.test(sel)) continue;
    const bg = body.match(/background(?:-color)?:\s*([^;]+)/);
    if (bg) assert.match(bg[1].trim(), /^(none|transparent)$/, `${sel.trim()} is filled: ${bg[1]}`);
  }
  assert.match(css, /\.btn \{[^}]*border-radius: 18px;[^}]*border: 1px solid color-mix\(in srgb, var\(--primary-text-color, #212121\) 18%, transparent\)/);
  assert.match(css, /\.btn\.primary \{ border-color: color-mix\(in srgb, var\(--lw-accent\) 60%, transparent\)/);
  assert.match(html, /<button class="btn primary" data-nav="\/config\/lorawan">/);
});

const LANGS = ["en", "fr", "de", "es", "sr", "sr-Latn", "it", "nl", "pt", "pl", "ro", "da", "sv", "bg", "ru", "uk", "hu", "sk", "cs", "sl", "lv", "el"];
const vars = (s) => s.match(/\{\w+\}/g)?.sort() ?? [];
const base = (k) => k.replace(/_(zero|one|two|few|many|other)$/, "");

test("every language has every English text, with the same placeholders", () => {
  assert.deepEqual([...Object.keys(mc.STRINGS)], LANGS);
  const en = mc.STRINGS.en;
  for (const l of LANGS) {
    const tr = mc.STRINGS[l];
    for (const k of Object.keys(en)) {
      if (/_(one|other)$/.test(k)) assert.ok(`${base(k)}_other` in tr, `${l}: ${base(k)}_other`);
      else assert.ok(k in tr, `${l}: ${k}`);
    }
    for (const [k, v] of Object.entries(tr)) {
      const ref = en[k] ?? en[`${base(k)}_other`];
      assert.ok(ref !== undefined, `${l}: unknown key ${k}`);
      assert.deepEqual(vars(v), vars(ref), `${l}: ${k}`);
    }
  }
});

test("plural forms: every category a language uses has its text or falls back to the other form", () => {
  const keys = Object.keys(mc.STRINGS.en).filter((k) => k.endsWith("_other")).map(base);
  for (const l of LANGS) {
    for (const key of keys) {
      for (const n of [0, 1, 2, 3, 5, 11, 21, 22, 25, 101, 1.5]) {
        const out = mc.plural({ language: l }, { language: l }, key, n);
        assert.ok(out.includes(String(n)), `${l} ${key} ${n}: ${out}`);
      }
    }
  }
  const p = (l, k, n) => mc.plural({ language: l }, { language: l }, k, n);
  assert.equal(p("en", "devices", 1), "1 device");
  assert.equal(p("ru", "devices", 5), "5 устройств");
  assert.equal(p("pl", "devices", 3), "3 urządzenia");
  assert.equal(p("sl", "gateways", 2), "2 prehoda");
  assert.equal(p("sr", "gateways", 22), "22 мрежна пролаза");
});

test("plural forms: chosen from the count, not from its formatted text (grouping separators from 1,000)", () => {
  const el = (language) => card(mc.LorawanCard, { language }, { ...mockHass(), language, locale: { language } });
  const nb = (s) => s.replace(/[\s  ]/g, " ");
  const ru = el("ru");
  assert.equal(nb(ru._p("devices", 1001)), "1 001 устройство");
  assert.equal(nb(ru._p("devices", 1002)), "1 002 устройства");
  assert.equal(nb(ru._p("devices", 1005)), "1 005 устройств");
  // Polish: 1001 and 1005 take "many", 1002 "few" (shown as Intl formats them: no separator under 10 000).
  const pl = el("pl");
  const f = (n) => new Intl.NumberFormat("pl").format(n);
  assert.equal(pl._p("devices", 1001), mc.STRINGS.pl.devices_many.replace("{n}", f(1001)));
  assert.equal(pl._p("devices", 1002), mc.STRINGS.pl.devices_few.replace("{n}", f(1002)));
  assert.equal(pl._p("devices", 1005), mc.STRINGS.pl.devices_many.replace("{n}", f(1005)));
  assert.equal(nb(pl._p("devices", 12002)), mc.STRINGS.pl.devices_few.replace("{n}", "12 002"));
  assert.equal(pl._p("devices", 1), mc.STRINGS.pl.devices_one.replace("{n}", "1"));
  // The helper itself: the form from the count, the text shown as given.
  assert.equal(mc.plural({ language: "ru" }, { language: "ru" }, "devices", 1001, "1 001"), "1 001 устройство");
});

test("show_title / show_subtitle: hide the header's title and its stats line, the pill stays", () => {
  const el = new mc.LorawanCard();
  const attrs = new Set();
  el.toggleAttribute = (n, on) => (on ? attrs.add(n) : attrs.delete(n));
  el._update = () => {};
  el.setConfig({ type: "custom:lorawan-card", show_title: false, show_subtitle: false });
  assert.deepEqual([...attrs].sort(), ["hide-subtitle", "hide-title"]);
  el.setConfig({ type: "custom:lorawan-card" });
  assert.deepEqual([...attrs], []);
  const html = render(card(mc.LorawanCard));
  assert.match(html, /:host\(\[hide-title\]\) \.titles \.name/);
  assert.match(html, /:host\(\[hide-subtitle\]\) \.titles > \.stats/);
  const ed = new mc.LorawanMiniCardEditor();
  ed.setConfig({ type: "custom:lorawan-mini-card" });
  const names = JSON.stringify(ed._schema.call({ _hass: null, _config: {}, constructor: mc.LorawanMiniCardEditor }));
  for (const k of ["show_title", "show_subtitle"]) assert.ok(names.includes(`"${k}"`), k);
  for (const l of Object.keys(mc.STRINGS)) for (const k of ["show_title", "show_subtitle"]) assert.ok(mc.STRINGS[l][k], `${l}.${k}`);
});

test("closing the popup gives the focus back to what opened it", async () => {
  const hass = await withData();
  const el = card(mc.LorawanCard, { default_tab: "map" }, hass);
  el._collect();
  let focused = null;
  const opener = { dataset: { node: "dev_garden" }, isConnected: true, focus: () => (focused = opener) };
  el._click({ composedPath: () => [opener], detail: 0 });
  assert.equal(el._detail, "dev_garden");
  el._closeDetail(true);
  assert.equal(focused, opener);
});

test("the map's layout follows the card's locale, never the process's (LANG)", async () => {
  const { execFileSync } = await import("node:child_process");
  const script = `
    import { load } from "./test/load.mjs";
    const mc = load(["layoutLorawanMap"]);
    const leaf = (id, name) => ({ id, name, parent: null, links: [] });
    const net = { hubs: [], leaves: [leaf("z", "Zeta"), leaf("a", "Äpfel"), leaf("y", "Ybis"), leaf("y2", "ybis")] };
    const out = {};
    for (const loc of ["en", "sv"]) out[loc] = Object.fromEntries([...mc.layoutLorawanMap(net, loc).pos].map(([k, p]) => [k, [p.x, p.y]]));
    console.log(JSON.stringify(out));`;
  const run = (LANG) =>
    JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", script], { cwd: new URL("..", import.meta.url), env: { ...process.env, LANG, LC_ALL: LANG }, encoding: "utf8" }));
  const c = run("C");
  assert.deepEqual(run("sv_SE.UTF-8"), c);
  assert.deepEqual(run("de_DE.UTF-8"), c);
  // The card's locale does decide: Swedish sorts Ä after Z, English next to A.
  assert.notDeepEqual(c.en["d:a"], c.sv["d:a"]);
  // Names equal but for case keep a stable order (by id).
  assert.notDeepEqual(c.en["d:y"], c.en["d:y2"]);
});
