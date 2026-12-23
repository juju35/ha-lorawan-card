// ---------------------------------------------------------------------------
// The network map: the network server in the centre, the gateways around it, the devices outside, linked to every
// gateway that received their last message
// ---------------------------------------------------------------------------
import { ICONS } from "./core.js";
import { esc } from "./helpers.js";
import { signalLevel } from "./lorawan-devices.js";

export const LORAWAN_MAP_W = 452;
export const LORAWAN_MAP_H = 240;
export const LORAWAN_R_IN = 52;
export const LORAWAN_R_OUT = 86;
// The rings are ellipses: the map is wider than tall, and the names need the width.
export const LORAWAN_STRETCH = 1.9;
// Beyond this many devices their names would overlap: they stay in the tooltips and the popup.
export const LORAWAN_MAX_NAMES = 10;

// The map's nodes: the gateways (hubs) and the devices (leaves), each one placed next to the gateway that hears it best
// (`parent`), with a link to every gateway of its last message.
export const lorawanMapNet = (infos, gateways) => ({
  hubs: gateways.map((g) => ({ id: g.id, name: g.name, level: g.level })),
  leaves: infos.map((i) => ({
    id: i.id,
    name: i.name,
    level: i.level,
    parent: i.receptions[0]?.gateway.toLowerCase() ?? null,
    links: i.receptions.map((r) => ({ to: r.gateway.toLowerCase(), signal: signalLevel(r.rssi) })),
  })),
});

// Positions of every node. A single gateway takes the centre (there is nothing to tell apart); several stand on the
// inner ring, evenly from the right. The devices go on the outer ring in the order of their gateway's angle (those
// without a gateway last, together), the whole ring turned so that each one sits as close as possible to its gateway.
// `loc` is the card's locale: names sort as in the grid, so the same network gives the same map everywhere (ties by id).
export const layoutLorawanMap = (net, loc = "en") => {
  const cx = LORAWAN_MAP_W / 2;
  const cy = LORAWAN_MAP_H / 2;
  const byName = (a, b) => String(a.name).localeCompare(String(b.name), loc, { sensitivity: "base" }) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const hubs = [...net.hubs].sort(byName);
  const single = hubs.length === 1;
  const pos = new Map();
  const at = (r, a) => ({ x: +(cx + r * LORAWAN_STRETCH * Math.cos(a)).toFixed(1), y: +(cy + r * Math.sin(a)).toFixed(1), a });
  hubs.forEach((n, i) => {
    pos.set(`g:${n.id}`, single ? { x: cx, y: cy, a: null } : at(LORAWAN_R_IN, (i * 2 * Math.PI) / hubs.length));
  });
  const want = (n) => (n.parent ? (pos.get(`g:${n.parent}`)?.a ?? null) : null);
  const sorted = [...net.leaves].sort((a, b) => (want(a) ?? 99) - (want(b) ?? 99) || byName(a, b));
  const step = (2 * Math.PI) / Math.max(1, sorted.length);
  let s = 0;
  let c = 0;
  sorted.forEach((n, i) => {
    const w = want(n);
    if (w === null) return;
    s += Math.sin(w - i * step);
    c += Math.cos(w - i * step);
  });
  const offset = Math.abs(s) + Math.abs(c) > 1e-6 ? Math.atan2(s, c) : -Math.PI / 2;
  sorted.forEach((n, i) => {
    pos.set(`d:${n.id}`, at(LORAWAN_R_OUT, offset + i * step));
  });
  return { pos, single, cx, cy };
};

const shortName = (name, max = 18) => (name.length > max ? `${name.slice(0, max - 1).trimEnd()}…` : name);

// The map's SVG. `labels`: the accessible texts of the map and of the network server.
export const lorawanMapSvg = (net, labels, loc = "en") => {
  const { pos, single, cx, cy } = layoutLorawanMap(net, loc);
  const line = (cls, a, b) => (a && b ? `<line class="${cls}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>` : "");
  const down = (n) => (n.level === "alert" ? " down" : "");
  const links = net.leaves.map((n) => {
    const p = pos.get(`d:${n.id}`);
    return n.links.length ? n.links.map((l) => line(`s-${l.signal}${down(n)}`, pos.get(`g:${l.to}`), p)).join("") : line(`s-none${down(n)}`, { x: cx, y: cy }, p);
  });
  const trunk = single ? "" : net.hubs.map((n) => line("trunk-line flow", { x: cx, y: cy }, pos.get(`g:${n.id}`))).join("");
  const named = net.leaves.length <= LORAWAN_MAX_NAMES;
  const leaf = (n) => {
    const p = pos.get(`d:${n.id}`);
    const text = named ? `<text class="mname" x="${p.x}" y="${p.y < cy + 1 ? p.y - 10 : p.y + 17}">${esc(shortName(n.name))}</text>` : "";
    return `<g class="node" role="button" tabindex="0" data-node="${esc(n.id)}" aria-label="${esc(n.name)}"><title>${esc(n.name)}</title><circle class="hit" cx="${p.x}" cy="${p.y}" r="12"/><circle class="leaf ${n.level}${n.level === "ok" || n.level === "na" ? "" : " blink"}" cx="${p.x}" cy="${p.y}" r="5"/>${text}</g>`;
  };
  const icon = (path, x, y, size, cls) => `<path class="${cls}" transform="translate(${(x - size / 2).toFixed(1)} ${(y - size / 2).toFixed(1)}) scale(${(size / 24).toFixed(4)})" d="${path}"/>`;
  const hub = (n) => {
    const p = pos.get(`g:${n.id}`);
    return `<g role="img" aria-label="${esc(n.name)}"><title>${esc(n.name)}</title><circle class="hub ${n.level}" cx="${p.x}" cy="${p.y}" r="13"/>${icon(ICONS.antenna, p.x, p.y, 16, "gw-icon")}<text class="mname gw" x="${p.x}" y="${p.y + 26}">${esc(shortName(n.name))}</text></g>`;
  };
  const core = single
    ? ""
    : `<g role="img" aria-label="${esc(labels.server)}"><title>${esc(labels.server)}</title><circle class="core" cx="${cx}" cy="${cy}" r="15"/>${icon(ICONS.server, cx, cy, 17, "mark")}</g>`;
  const ring = (r, cls = "") => `<ellipse${cls} cx="${cx}" cy="${cy}" rx="${(r * LORAWAN_STRETCH).toFixed(1)}" ry="${r}"/>`;
  return `<svg class="mesh" viewBox="0 0 ${LORAWAN_MAP_W} ${LORAWAN_MAP_H}" width="${LORAWAN_MAP_W}" height="${LORAWAN_MAP_H}" role="img" aria-label="${esc(labels.map)}">
      <g class="rings">${single ? "" : ring(LORAWAN_R_IN)}${ring(LORAWAN_R_OUT, ' class="outer"')}</g>
      <g class="links">${links.join("")}</g><g class="trunk">${trunk}</g>
      <g class="leaves">${net.leaves.map(leaf).join("")}</g><g class="hubs">${net.hubs.map(hub).join("")}</g>${core}
    </svg>`;
};
