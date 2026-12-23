// Mock LoRaWAN network for the screenshots and the tests: fictional devices in a fictional home, on a fixed clock (NOW),
// with the snapshot Home Assistant's LoRaWAN integration sends to `lorawan/devices/subscribe`.
export const NOW = Date.parse("2026-06-12T09:41:00+02:00");
const iso = (minAgo) => new Date(NOW - minAgo * 60000).toISOString();

const CHIRPSTACK = { entry_id: "chirpstack_entry", domain: "chirpstack", title: "Home network", configuration_url: "http://chirpstack.local:8080" };
const TTN = { entry_id: "ttn_entry", domain: "thethingsnetwork_lorawan", title: "The Things Network", configuration_url: null };
const HOUSE = "24e124fffef4a1c7";
const HILL = "24e124fffef78b30";

const T = ["temperature", "°C"];
const H = ["humidity", "%"];
const M = ["moisture", "%"];

// Each device: its readings ([suffix, name, state, device class, unit]), its battery, the minutes since its last message
// and the gateways that received it ([gateway, RSSI, SNR]).
const DEVICES = [
  { id: "dev_garden", eui: "2CF7F1C04340012A", name: "Vegetable garden", model: "SenseCAP S2105", ago: 14, battery: 91, margin: 18, rx: [[HOUSE, -78, 9.2], [HILL, -106, 1.5]],
    readings: [["soil_moisture", "Soil moisture", "31", ...M], ["soil_temperature", "Soil temperature", "17.4", ...T], ["conductivity", "Conductivity", "0.42", "conductivity", "mS/cm"]] },
  { id: "dev_orchard", eui: "2CF7F1C04340013B", name: "Orchard", model: "SenseCAP S2105", ago: 41, battery: 84, margin: 9, rx: [[HILL, -104, 3.8]],
    readings: [["soil_moisture", "Soil moisture", "24", ...M], ["soil_temperature", "Soil temperature", "16.1", ...T]] },
  { id: "dev_weather", eui: "2CF7F1C04340014C", name: "Weather station", model: "SenseCAP S2120", ago: 6, external: true, margin: 21, rx: [[HOUSE, -83, 8.4], [HILL, -91, 7.1]],
    readings: [["temperature", "Temperature", "19.8", ...T], ["humidity", "Humidity", "62", ...H], ["wind", "Wind speed", "11", "wind_speed", "km/h"]] },
  { id: "dev_greenhouse", eui: "2CF7F1C04340015D", name: "Greenhouse", model: "SenseCAP S2101", ago: 22, battery: 14, margin: 12, rx: [[HOUSE, -92, 6.3]],
    readings: [["temperature", "Temperature", "27.3", ...T], ["humidity", "Humidity", "71", ...H]] },
  { id: "dev_cellar", eui: "2CF7F1C04340016E", name: "Cellar", model: "SenseCAP S2101", ago: 33, battery: 77, margin: 4, rx: [[HOUSE, -112, -4.5]],
    readings: [["temperature", "Temperature", "12.9", ...T], ["humidity", "Humidity", "78", ...H]] },
  { id: "dev_pond", eui: "2CF7F1C04340017F", name: "Pond", model: "SenseCAP S2100", ago: 52, battery: 66, margin: 11, rx: [[HILL, -98, 5.2]],
    readings: [["ph", "pH", "7.4", "ph", null], ["temperature", "Water temperature", "18.2", ...T]] },
  { id: "dev_meadow", eui: "2CF7F1C043400180", name: "Meadow gate", model: "SenseCAP S2101", conn: TTN, ago: 2 * 1440 + 30, battery: 58, margin: 6, rx: [[HILL, -109, -2]],
    readings: [["temperature", "Temperature", "15.6", ...T], ["humidity", "Humidity", "69", ...H]] },
  { eui: "A84041F1C18A2D55", name: "Water meter", maker: "Northgate", model: "LoRa Pulse Counter", conn: TTN, ago: 95, rx: [[HOUSE, -101, 2.7]], readings: [] },
];

// The hass object of the cards: `healthy` brings the silent device back and changes the low battery; `admin: false` is
// another user, to whom Home Assistant refuses the snapshot.
export const mockHass = ({ dark = false, healthy = false, admin = true } = {}) => {
  const states = {};
  const entities = {};
  const devices = {};
  const nodes = [];
  for (const d of DEVICES) {
    const connection = d.conn || CHIRPSTACK;
    const ago = healthy ? Math.min(d.ago, 95) : d.ago;
    const battery = healthy && d.battery < 20 ? 64 : (d.battery ?? null);
    const maker = d.maker || "SenseCAP";
    nodes.push({
      dev_eui: d.eui.toLowerCase(), name: d.name, manufacturer: maker, model: d.model, application_id: "app_home", device_id: d.id ?? null, connection,
      support: d.id ? "supported" : "unsupported_model", last_uplink: iso(ago), last_join: iso(40 * 1440), last_status: iso(ago),
      receptions: d.rx.map(([gateway_id, rssi, snr]) => ({ gateway_id, rssi, snr })),
      battery_level: battery, external_power_source: !!d.external, downlink_margin: d.margin ?? null,
    });
    if (!d.id) continue;
    devices[d.id] = {
      id: d.id, name: d.name, name_by_user: null, manufacturer: maker, model: d.model, model_id: null, sw_version: "2.3",
      identifiers: [["sensecap_lorawan", `${connection.entry_id}:${d.eui.toLowerCase()}`]], config_entries: ["sensecap_entry"], via_device_id: null, area_id: null, disabled_by: null, entry_type: null,
    };
    const slug = d.name.toLowerCase().replace(/ /g, "_");
    const add = (suffix, name, state, device_class, unit, extra = {}) => {
      const id = `sensor.${slug}_${suffix}`;
      const attributes = { friendly_name: `${d.name} ${name}`, device_class };
      if (unit) attributes.unit_of_measurement = unit;
      states[id] = { entity_id: id, state, attributes, last_changed: iso(ago), last_updated: iso(ago) };
      entities[id] = { entity_id: id, device_id: d.id, platform: "sensecap_lorawan", labels: [], ...extra };
    };
    for (const r of d.readings) add(...r);
    if (battery !== null) add("battery", "Battery", String(battery), "battery", "%", { entity_category: "diagnostic" });
  }
  // A device of another integration, left out of the cards.
  devices.dev_other = { id: "dev_other", name: "Router", identifiers: [["zha", "00:11"]], config_entries: ["zha"], via_device_id: null };
  return {
    language: "en",
    locale: { language: "en", number_format: "language", time_format: "24" },
    themes: { darkMode: dark },
    user: { is_admin: admin, name: "Admin" },
    config: { components: ["lorawan", "chirpstack", "sensecap_lorawan"], time_zone: "Europe/Paris" },
    states,
    entities,
    devices,
    // Home Assistant's own formatting, reduced to what the mock entities need.
    formatEntityState: (st) => {
      const unit = st.attributes?.unit_of_measurement;
      if (st.state === "unavailable") return "Unavailable";
      return unit ? `${st.state}${unit === "%" ? "" : " "}${unit}` : st.state;
    },
    connection: {
      subscribeMessage: async (cb, msg) => {
        if (msg.type !== "lorawan/devices/subscribe") throw { code: "unknown_command", message: `${msg.type} unknown` };
        if (!admin) throw { code: "unauthorized", message: "Unauthorized" };
        cb({ devices: nodes, connections: [CHIRPSTACK, TTN] });
        return () => {};
      },
    },
  };
};
