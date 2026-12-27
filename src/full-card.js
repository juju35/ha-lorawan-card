// ---------------------------------------------------------------------------
// The full card
// ---------------------------------------------------------------------------
import { ICONS } from "./core.js";
import { esc, fmtLang, navigate, num, plural, svgIcon, t } from "./helpers.js";
import { connectionTag, deviceInfo, ensureSnapshot, entitiesByDevice, gatewaysOf, holdSnapshot, isAdmin, lorawanDevices, releaseSnapshot, signalLevel, signalPct, store, summaryOf } from "./lorawan-devices.js";
import { inDialog, morph, sceneSvg, watchOutside } from "./shadow-dom-patching.js";
import { lorawanMapNet, lorawanMapSvg } from "./lorawan-map.js";
import { BANNER_STYLE, COMMON_STYLE, FULL_STYLE, MAP_STYLE, textWidth } from "./styles.js";

export const LORAWAN_TABS = ["devices", "map"];

export class LorawanCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._html = "";
    this._detail = null;
    this._tab = null;
    // « Needs attention » starts folded, as every collapsible section of the ha-* cards.
    this._attnOpen = false;
    this.shadowRoot.addEventListener("click", (ev) => this._click(ev));
    this.shadowRoot.addEventListener("keydown", (ev) => {
      if ((ev.key === "Enter" || ev.key === " ") && ev.target.getAttribute?.("role") === "button") {
        ev.preventDefault();
        ev.target.click();
        return;
      }
      if (ev.target.getAttribute?.("role") === "tab") this._tabKey(ev);
    });
    this._onKey = (ev) => {
      if (this._detail && ev.key === "Escape") {
        ev.stopPropagation();
        this._closeDetail(true);
      }
    };
    // A click elsewhere on the page closes the device popup (and only that: a zoomed mini card stays zoomed); without a
    // popup, it folds « Needs attention » back (the charter's auto-collapse).
    this._onOutside = (ev) => {
      if (inDialog(ev)) return;
      if (this._detail) {
        this._detailClosedBy = ev;
        this._closeDetail(false);
      } else if (this._attnOpen) {
        this._attnOpen = false;
        this._update(this._sig);
      }
    };
  }

  static getConfigElement() {
    return document.createElement("lorawan-card-editor");
  }

  static getStubConfig() {
    return {};
  }

  getCardSize() {
    const n = this._infos?.length ?? 4;
    return 3 + Math.ceil(n / this._cols());
  }

  // 8 columns: 208 px on a phone.
  getGridOptions() {
    return { columns: 12, min_columns: 8 };
  }

  setConfig(config) {
    if (!config) throw new Error("Invalid configuration");
    this._config = { ...config };
    // show_title / show_subtitle: the header's title and its stats line, hidden by the stylesheet (the pill stays).
    this.toggleAttribute?.("hide-title", config.show_title === false);
    this.toggleAttribute?.("hide-subtitle", config.show_subtitle === false);
    this._tab = null;
    this._html = "";
    this._update();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    const sig = this._signature();
    if (this._sig && sig.length === this._sig.length && sig.every((v, i) => v === this._sig[i])) return;
    this._update(sig);
  }

  get hass() {
    return this._hass;
  }

  connectedCallback() {
    store.cards.add(this);
    (this._outsideWatch ??= watchOutside(this, (ev) => this._onOutside(ev))).on();
    if (!this._held) {
      this._held = true;
      holdSnapshot();
    }
    // The durations ("Silent · 2 d") follow the clock: checked every minute.
    clearInterval(this._timer);
    this._timer = setInterval(() => this._hass && this._config && (this.hass = this._hass), 60000);
    if (!this._fitObserver && typeof ResizeObserver === "function") this._fitObserver = new ResizeObserver(() => this._fitPill());
    this._fitObserver?.observe(this);
    document.fonts?.ready?.then(() => this._fitPill());
    this._update();
  }

  disconnectedCallback() {
    store.cards.delete(this);
    this._outsideWatch?.off();
    this._fitObserver?.disconnect();
    clearInterval(this._timer);
    if (this._held) {
      this._held = false;
      releaseSnapshot();
    }
    // Left (another view, a conditional card hidden): the popup closes without anything else, the sections fold back.
    this._detail = null;
    this._attnOpen = false;
    window.removeEventListener("keydown", this._onKey);
  }

  // A new snapshot of the integration: drawn again.
  _dataChanged() {
    if (this._hass && this._config) this._update();
  }

  _t(key, vars) {
    return t(this._hass, this._config, key, vars);
  }

  _p(key, n) {
    return plural(this._hass, this._config, key, n, this._num(n));
  }

  _loc() {
    return fmtLang(this._hass, this._config);
  }

  _num(n) {
    try {
      return new Intl.NumberFormat(this._loc()).format(n);
    } catch (_e) {
      return String(n);
    }
  }

  _now() {
    return Date.now();
  }

  _cols() {
    return Math.max(1, Math.min(4, Math.round(num(this._config?.columns) ?? 2)));
  }

  // What the render depends on: language, dark mode, the registries, the states of the devices' entities, the
  // integration's snapshot and the minute.
  _signature() {
    const h = this._hass;
    const byDev = entitiesByDevice(h);
    const ids = [];
    for (const d of lorawanDevices(h, this._snapshot(), this._config)) for (const e of (d.device && byDev.get(d.device.id)) || []) ids.push(e.entity_id);
    return [
      h.language,
      h.locale,
      h.themes?.darkMode,
      h.devices,
      h.entities,
      h.user?.is_admin,
      store.rev,
      ...ids.map((id) => h.states?.[id]),
      Math.floor(this._now() / 60000),
    ];
  }

  // The integration's snapshot, for administrators only (Home Assistant refuses it to the others).
  _snapshot() {
    return isAdmin(this._hass) ? store.snapshot : null;
  }

  _update(sig) {
    if (!this._hass || !this._config) return;
    this._sig = sig ?? this._signature();
    if (this.isConnected) ensureSnapshot(this._hass);
    this._collect();
    const html = this._render();
    if (html !== this._html) {
      this._html = html;
      morph(this.shadowRoot, html);
    }
    this._fitPill();
  }

  // The hours without a message after which a device is silent (0: never).
  _silentHours() {
    return Math.max(0, num(this._config.silent_after_hours) ?? 24);
  }

  // The devices, sorted (by name, or issues first), their summary, the gateways and the map.
  _collect() {
    const h = this._hass;
    const c = this._config;
    const now = this._now();
    const silentHours = this._silentHours();
    const threshold = num(c.battery_threshold) ?? 20;
    const infos = lorawanDevices(h, this._snapshot(), c).map((d) => deviceInfo(h, d, { threshold, silentHours, now }));
    const rank = { alert: 0, warn: 1, na: 2, ok: 3 };
    const byName = (a, b) => a.name.localeCompare(b.name, this._loc(), { sensitivity: "base" });
    infos.sort(c.sort === "status" ? (a, b) => rank[a.level] - rank[b.level] || byName(a, b) : byName);
    this._infos = infos;
    this._summary = summaryOf(infos);
    this._gateways = gatewaysOf(infos, c.gateway_names, { silentHours, now }).sort(byName);
    this._net = lorawanMapNet(infos, this._gateways);
  }

  // Night banner: forced by illustration_theme, else Home Assistant's dark theme alone (a light theme keeps the day
  // banner after sunset).
  _night() {
    const mode = this._config.illustration_theme;
    if (mode === "night") return true;
    if (mode === "day") return false;
    return !!this._hass?.themes?.darkMode;
  }

  // "12 min", "3 h", "2 d".
  _duration(ms) {
    const m = Math.max(1, Math.round(ms / 60000));
    if (m < 60) return this._t("dur_min", { n: this._num(m) });
    const h = Math.round(m / 60);
    if (h < 48) return this._t("dur_h", { n: this._num(h) });
    return this._t("dur_d", { n: this._num(Math.round(h / 24)) });
  }

  // "5 minutes ago", "now".
  _ago(ms) {
    const s = Math.round((ms - this._now()) / 1000);
    const units = [
      ["day", 86400],
      ["hour", 3600],
      ["minute", 60],
    ];
    try {
      const rtf = new Intl.RelativeTimeFormat(this._loc(), { numeric: "auto" });
      for (const [u, size] of units) if (Math.abs(s) >= size) return rtf.format(Math.round(s / size), u);
      return rtf.format(0, "second");
    } catch (_e) {
      return new Date(ms).toISOString();
    }
  }

  _fmtState(st) {
    if (!st) return "";
    let out;
    try {
      out = typeof this._hass?.formatEntityState === "function" ? this._hass.formatEntityState(st) : null;
    } catch (_e) {
      out = null;
    }
    if (!out) {
      const unit = st.attributes?.unit_of_measurement;
      out = `${st.state}${unit ? ` ${unit}` : ""}`;
    }
    // A true minus sign for a negative reading ("−58 dBm").
    return String(out).replace(/^-(?=\d)/, "−");
  }

  _dbm(v) {
    return `${this._num(v).replace(/^-/, "−")} dBm`;
  }

  // The state line of a device: what is wrong, else its main reading and the signal of its last message.
  _stateLine(i) {
    if (i.status !== "ok" && i.status !== "unsupported") return this._issueText(i, true);
    const st = i.main ? this._hass.states[i.main] : null;
    const parts = [i.status === "unsupported" ? this._t("unsupported") : this._fmtState(st), i.rssi !== null ? this._dbm(i.rssi) : ""].filter(Boolean);
    if (parts.length) return parts.join(" · ");
    return i.lastUplink !== null ? this._ago(i.lastUplink) : i.node ? this._t("active_state") : "";
  }

  _issueText(i, long = false) {
    if (i.status === "unavailable") return this._t("unavailable");
    if (i.status === "silent") return [this._t("silent_state"), long ? this._duration(this._now() - i.lastUplink) : ""].filter(Boolean).join(" · ");
    if (i.status === "battery") return this._t("battery", { pct: `${this._num(Math.round(i.battery))}%` });
    if (i.status === "waiting") return this._t("waiting");
    return this._t(i.status === "unsupported" ? "unsupported" : "active_state");
  }

  _iconHtml(icon) {
    return icon.mdi ? `<ha-icon icon="${esc(icon.mdi)}"></ha-icon>` : svgIcon(icon.path);
  }

  _tag(connection) {
    const tag = connectionTag(connection);
    return tag ? `<span class="tag ${tag[1]}">${esc(tag[0])}</span>` : "";
  }

  _chip(cls, text) {
    return `<span class="chip ${cls}"><span class="dot"></span><span class="txt">${esc(text)}</span></span>`;
  }

  // The header's stats line: the devices and the gateways.
  _statsText() {
    const parts = [this._p("devices", this._summary.total)];
    if (this._gateways.length) parts.push(this._p("gateways", this._gateways.length));
    return parts;
  }

  // The network's status, the colour of the badge: a silent or unavailable device first, then a low battery.
  _level() {
    const s = this._summary;
    return !s.total ? "na" : s.silent || s.unavailable ? "alert" : s.lowBattery ? "warn" : s.unheard ? "na" : "ok";
  }

  // The status pill: the network's state in the badge's colour (a dot and its label) — no device, how many
  // issues (a silent or unavailable device, a low battery), else healthy.
  _pill() {
    const s = this._summary;
    const text = !s.total ? this._t("no_devices_short") : s.issues ? this._p("issues", s.issues) : s.unheard ? this._p("devices", s.total) : this._t("healthy");
    return `<span class="chip bst s-${this._level()}" role="img" title="${esc(text)}" aria-label="${esc(text)}"><span class="dot"></span><span class="txt">${esc(text)}</span></span>`;
  }

  // A pill on a line of its own leaves it for a moment to be measured: the card keeps the height it had before the
  // drawing meanwhile, or a page scrolled to its end would move up.
  _fitPill() {
    const { style } = this;
    if (style) style.minHeight = `${this._fitHeight || 0}px`;
    this._measurePill();
    if (!style) return;
    style.minHeight = "";
    this._fitHeight = this.offsetHeight;
  }

  // The banner's status pill, measured after each render and on a new width (in every language): it sits on the
  // title's row, right after the title, only when the whole title and the pill's whole label fit there; otherwise it
  // takes a line of its own under the subtitle (.below), the title whole on its row (cut only when it does not fit
  // alone) and the subtitle on one line. When the three lines do not fit in the banner above the ground strip, or
  // the label does not fit its line, the pill shows its dot alone (.dot-only): beside the title when the whole title
  // leaves it room, else under the subtitle.
  _measurePill() {
    for (const t of this.shadowRoot?.querySelectorAll?.(".head .titles, .header .titles, .mhead") || []) {
      const row = t.matches(".mhead") ? t : t.querySelector(".trow");
      const chips = row ? [...row.querySelectorAll(":scope > .bst")] : [];
      if (!chips[0]?.getBoundingClientRect) continue;
      t.classList.remove("below", "dot-only");
      const name = row.querySelector(".name, .title");
      const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
      const outer = (c) => c.getBoundingClientRect().width + (parseFloat(getComputedStyle(c).marginLeft) || 0) + (parseFloat(getComputedStyle(c).marginRight) || 0);
      const others = [...row.children].filter((c) => c !== name && !chips.includes(c) && c.getClientRects().length);
      const room = row.getBoundingClientRect().width - others.reduce((w, c) => w + outer(c) + gap, 0);
      const title = name && getComputedStyle(name).display !== "none" ? textWidth(name) + gap : 0;
      const pills = () => chips.reduce((w, c) => w + c.getBoundingClientRect().width, gap * (chips.length - 1));
      if (title + pills() <= room) continue;
      t.classList.add("below");
      const banner = t.closest(".banner") || t;
      const ground = banner.querySelector(".strip");
      const floor = ground ? ground.getBoundingClientRect().top : banner.getBoundingClientRect().bottom;
      const box = t.getBoundingClientRect();
      const whole = chips.every((c) => {
        const tx = c.querySelector(".txt");
        return !tx || tx.scrollWidth <= tx.clientWidth + 0.5;
      });
      if (whole && box.bottom <= floor + 0.5 && box.top >= banner.getBoundingClientRect().top - 0.5) continue;
      t.classList.add("dot-only");
      if (title + pills() <= room) t.classList.remove("below");
    }
  }

  _badgeHtml() {
    return `<div class="badge s-${this._level()}">${svgIcon(ICONS.antenna)}</div>`;
  }

  _bannerOpen() {
    const night = this._night();
    return `<div class="banner${night ? " night" : ""}">
      ${sceneSvg(this._summary.silent + this._summary.unavailable > 0)}
      <div class="strip"></div>`;
  }

  _titleBlock() {
    const stats = this._statsText();
    return `${this._badgeHtml()}
      <div class="titles">
        <div class="trow"><div class="name">${esc(this._config.title || this._t("title"))}</div>${this._pill()}</div>
        <div class="stats" title="${esc(stats.join(" · "))}">${stats.map((s) => `<span>${esc(s)}</span>`).join("")}</div>
      </div>`;
  }

  _header() {
    if (this._config.illustration === false) return `<div class="header">${this._titleBlock()}${this._zoomButton("plain")}</div>`;
    return `${this._bannerOpen()}
      <div class="head">${this._titleBlock()}</div>${this._zoomButton(this._night() ? "on-night" : "")}
    </div>`;
  }

  _statusRow() {
    const s = this._summary;
    const chips = [s.unheard ? this._chip("na", this._p("devices", s.total)) : this._chip("ok", this._t("active", { n: this._num(s.active), total: this._num(s.total) }))];
    if (s.silent) chips.push(this._chip("alert", this._p("silent", s.silent)));
    if (s.unavailable) chips.push(this._chip("alert", this._p("unavailable", s.unavailable)));
    if (s.lowBattery) chips.push(this._chip("warn", this._p("low_battery", s.lowBattery)));
    return `<div class="status">${chips.join("")}${this._connections()}</div>`;
  }

  // The network servers' names, at the right of the status chips.
  _connections() {
    const names = [...new Set(this._infos.map((i) => connectionTag(i.connection)?.[0]).filter(Boolean))].sort();
    return names.length ? `<span class="aside">${esc(names.join(" · "))}</span>` : "";
  }

  // A gateway: the devices it heard, its best signal and the last message it relayed (Home Assistant has no other state
  // of a gateway).
  _gatewayTile(g) {
    const line = [g.best !== null ? this._t("best_signal", { dbm: this._dbm(g.best) }) : "", g.last !== null ? this._ago(g.last) : ""].filter(Boolean).join(" · ");
    return `<div class="tile gw lvl-${g.level}" data-key="g-${esc(g.id)}">
      <span class="ic">${svgIcon(ICONS.antenna)}<span class="sdot"></span></span>
      <span class="txt"><span class="tname" title="${esc(g.name)}">${esc(g.name)}</span><span class="tstate">${esc(line)}</span></span>
      ${this._chip(g.level, this._p("devices", g.devices))}
    </div>`;
  }

  _gatewayTiles() {
    if (this._config.show_gateways === false) return "";
    // Another user than an administrator: Home Assistant keeps the gateways and the signals to itself.
    if (!isAdmin(this._hass)) return `<div class="note">${esc(this._t("admin_only"))}</div>`;
    return this._gateways.map((g) => this._gatewayTile(g)).join("");
  }

  _tile(i) {
    const state = this._stateLine(i);
    const label = [i.name, state, connectionTag(i.connection)?.[0]].filter(Boolean).join(", ");
    return `<div class="tile lvl-${i.level}" role="button" tabindex="0" data-key="n-${esc(i.id)}" data-node="${esc(i.id)}" aria-label="${esc(label)}">
      <span class="ic">${this._iconHtml(i.icon)}<span class="sdot"></span></span>
      <span class="txt"><span class="tname" title="${esc(i.name)}">${esc(i.name)}</span><span class="tsub"><span class="tstate">${esc(state)}</span>${this._tag(i.connection)}</span></span>
    </div>`;
  }

  _openNetwork() {
    if (this._config.show_open === false || !isAdmin(this._hass)) return "";
    return `<div class="actions"><button class="btn primary" data-nav="/config/lorawan">${svgIcon(ICONS.open)}<span>${esc(this._t("open_network"))}</span></button></div>`;
  }

  _noDevices() {
    return `<style>${COMMON_STYLE}</style><ha-card><div class="warning">${esc(this._t("no_devices"))}</div></ha-card>`;
  }

  // Nothing to show at all: no device, and none left out by the options either.
  _isEmpty() {
    return !this._infos.length && !lorawanDevices(this._hass, this._snapshot()).length;
  }

  _render() {
    if (this._isEmpty()) return this._noDevices();
    const tab = this._activeTab();
    return `<style>${COMMON_STYLE}${BANNER_STYLE}${FULL_STYLE}${MAP_STYLE}${this._extraStyle()}</style>
      <ha-card style="--cols:${this._cols()}">
        ${this._header()}
        ${this._tabs(tab)}
        <div class="panel" id="lw-panel" role="tabpanel" aria-labelledby="lw-tab-${tab}">${tab === "map" ? this._mapView() : this._devicesView()}</div>
        ${this._detailHtml()}
      </ha-card>`;
  }

  _tabs(tab) {
    return `<div class="tabs" role="tablist">${LORAWAN_TABS.map(
      (k) =>
        `<button class="tab" role="tab" id="lw-tab-${k}" data-tab="${k}" aria-selected="${k === tab}" aria-controls="lw-panel" tabindex="${k === tab ? 0 : -1}">${esc(this._t(`tab_${k}`))}</button>`,
    ).join("")}</div>`;
  }

  // The tabs from the keyboard: the arrows move to the previous or next tab (around), Home and End to the first or
  // last; the tab is shown and keeps the focus.
  _tabKey(ev) {
    const i = LORAWAN_TABS.indexOf(this._activeTab());
    const n = LORAWAN_TABS.length;
    const to = { ArrowLeft: (i + n - 1) % n, ArrowRight: (i + 1) % n, Home: 0, End: n - 1 }[ev.key];
    if (to === undefined) return;
    ev.preventDefault();
    this._tab = LORAWAN_TABS[to];
    this._update(this._sig);
    this.shadowRoot.querySelector?.(`[data-tab="${LORAWAN_TABS[to]}"]`)?.focus({ preventScroll: true });
  }

  _activeTab() {
    if (this._tab) return this._tab;
    return this._config.default_tab === "map" ? "map" : "devices";
  }

  _devicesView() {
    return `${this._statusRow()}
        <div class="content">
          ${this._gatewayTiles()}
          ${this._infos.length ? `<div class="grid">${this._infos.map((i) => this._tile(i)).join("")}</div>` : `<div class="empty">${esc(this._t("no_devices_short"))}</div>`}
          ${this._openNetwork()}
        </div>`;
  }

  _pct(x) {
    try {
      return new Intl.NumberFormat(this._loc(), { style: "percent", maximumFractionDigits: 0 }).format(x);
    } catch (_e) {
      return `${Math.round(x * 100)}%`;
    }
  }

  _row(i) {
    const meta = [i.lastUplink !== null ? this._t("last_seen_ago", { when: this._ago(i.lastUplink) }) : "", connectionTag(i.connection)?.[0]];
    const ic = i.status === "battery" ? { path: ICONS.battery } : i.level === "alert" ? { path: ICONS.offline } : i.icon;
    return `<div class="row ${i.level}" role="button" tabindex="0" data-key="r-${esc(i.id)}" data-node="${esc(i.id)}">
      <span class="ri">${this._iconHtml(ic)}</span>
      <span><span class="rn">${esc(i.name)}</span><span class="rm">${esc(meta.filter(Boolean).join(" · "))}</span></span>
      ${this._chip(i.level, this._issueText(i))}
    </div>`;
  }

  // The map tab: the network's health beside the connections, the map and its legend, then the devices that need
  // attention (folded at first).
  _mapView() {
    const s = this._summary;
    // No device: no health to tell, so no percentage either.
    const chips = !s.total
      ? [this._chip("na", this._t("no_devices_short"))]
      : [
          s.issues ? this._chip("warn", this._p("issues", s.issues)) : s.unheard ? this._chip("na", this._p("devices", s.total)) : this._chip("ok", this._t("healthy")),
          ...(s.unheard ? [] : [this._chip("ok", this._t("healthy_pct", { pct: this._pct((s.total - s.issues) / s.total) }))]),
        ];
    const net = this._net;
    const labels = { map: this._t("map_label", { devices: this._p("devices", s.total) }), server: this._t("server_node") };
    const used = new Set(net.leaves.flatMap((n) => (n.links.length ? n.links.map((l) => l.signal) : ["none"])));
    const legend = [];
    if (net.hubs.length !== 1) legend.push(["k co", this._t("server_node")]);
    if (net.hubs.length) legend.push(["k ro", this._t("gateway")]);
    for (const q of ["strong", "medium", "weak"]) if (used.has(q)) legend.push([`ln ${q}`, this._t(`sig_${q}`)]);
    if (used.has("none") && isAdmin(this._hass)) legend.push(["ln none", this._t("no_gateway")]);
    const issues = this._infos.filter((i) => i.level === "alert" || i.level === "warn");
    const open = this._attnOpen;
    return `<div class="status">${chips.join("")}${this._connections()}</div>
      <div class="map">
        ${lorawanMapSvg(net, labels, this._loc())}
        <div class="legend">${legend.map(([k, txt]) => `<span><span class="${k}"></span>${esc(txt)}</span>`).join("")}</div>
      </div>
      ${isAdmin(this._hass) ? "" : `<div class="note pad">${esc(this._t("admin_only"))}</div>`}
      <button class="fold sec" data-action="attn" aria-expanded="${open}">${svgIcon(ICONS.chevron, `chevron${open ? "" : " closed"}`)}<span>${esc(
        this._t("needs_attention"),
      )} <span class="count">· ${this._num(issues.length)}</span></span></button>
      ${open ? `<div class="list">${issues.length ? issues.map((i) => this._row(i)).join("") : `<div class="empty">${esc(s.unheard ? "—" : this._t("nothing_attention"))}</div>`}</div>` : ""}`;
  }

  _extraStyle() {
    return "";
  }

  // The full card has no detail button.
  _zoomButton() {
    return "";
  }

  // A reading of the popup: its value, and its name without the device's.
  _reading(id, i) {
    const st = this._hass.states[id];
    const full = String(st.attributes?.friendly_name || id);
    const name = full.toLowerCase().startsWith(`${i.name.toLowerCase()} `) ? full.slice(i.name.length + 1) : full;
    return this._readingTile(name.charAt(0).toLocaleUpperCase(this._loc()) + name.slice(1), this._fmtState(st));
  }

  _readingTile(name, value, cls = "") {
    return `<div class="rd ${cls}"><div class="rv">${esc(value)}</div><div class="rl" title="${esc(name)}">${esc(name)}</div></div>`;
  }

  // The gateways that received the last message, each with its signal.
  _receptions(i) {
    if (!i.receptions.length) return "";
    const name = (id) => this._gateways.find((g) => g.id === id.toLowerCase())?.name || id;
    const rows = i.receptions.map((r) => {
      const text = [r.rssi !== null ? this._dbm(r.rssi) : "", r.snr !== null ? `SNR ${this._num(r.snr).replace(/^-/, "−")} dB` : ""].filter(Boolean).join(" · ");
      return `<div class="rx ${signalLevel(r.rssi)}"><span class="rxn">${esc(name(r.gateway))}</span><span class="rxv">${esc(text)}</span><span class="bar"><span style="width:${signalPct(r.rssi)}%"></span></span></div>`;
    });
    return `<div class="rxs"><div class="rxt">${esc(this._t("received_by"))}</div>${rows.join("")}</div>`;
  }

  _detailHtml() {
    const id = this._detail;
    if (!id) return "";
    const i = this._infos.find((x) => x.id === id);
    if (!i) return "";
    const power = i.battery !== null || i.external;
    const readings = i.ents.readings.slice(0, power ? 2 : 3).map((e) => this._reading(e, i));
    if (i.battery !== null) readings.push(this._readingTile(this._t("battery", { pct: "" }).trim(), `${this._num(Math.round(i.battery))}%`, i.status === "battery" ? "warn" : ""));
    else if (i.external) readings.push(this._readingTile(this._t("battery", { pct: "" }).trim(), this._t("external_power")));
    const facts = [
      [this._t("last_message"), i.lastUplink !== null ? this._ago(i.lastUplink) : null],
      [this._t("joined"), i.lastJoin !== null ? this._ago(i.lastJoin) : null],
      [this._t("margin"), i.margin !== null ? `${this._num(i.margin).replace(/^-/, "−")} dB` : null],
      [this._t("connection"), i.connection?.title || connectionTag(i.connection)?.[0]],
      ["DevEUI", i.eui],
      [this._t("firmware"), i.device?.sw_version],
    ].filter(([, v]) => v);
    const sub = i.maker && i.model?.startsWith(i.maker) ? i.model : [i.maker, i.model].filter(Boolean).join(" · ");
    return `<div class="backdrop" data-action="backdrop">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="lw-dlg-title">
        <div class="mhead">
          <span class="ic lvl-${i.level}">${this._iconHtml(i.icon)}</span>
          <div><h3 id="lw-dlg-title">${esc(i.name)}</h3>${sub ? `<div class="sub">${esc(sub)}</div>` : ""}</div>
          <button class="close" data-action="close" title="${esc(this._t("close"))}" aria-label="${esc(this._t("close"))}">${svgIcon(ICONS.close)}</button>
        </div>
        <div class="mchips">${i.node || i.status !== "ok" ? this._chip(i.level, this._issueText(i, true)) : ""}${this._tag(i.connection)}</div>
        ${readings.length ? `<div class="rds">${readings.join("")}</div>` : ""}
        ${this._receptions(i)}
        <dl class="facts">${facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
        ${i.device ? `<div class="actions"><button class="btn primary" data-nav="/config/devices/device/${esc(i.device.id)}">${svgIcon(ICONS.open)}<span>${esc(this._t("open_device"))}</span></button></div>` : ""}
      </div>
    </div>`;
  }

  // Opens the device popup; from the keyboard (no click count), the focus goes to its close button.
  _openDetail(id, keyboard = false) {
    this._detail = id;
    window.addEventListener("keydown", this._onKey);
    this._update(this._sig);
    if (keyboard) this.shadowRoot.querySelector?.(".modal .close")?.focus({ preventScroll: true });
  }

  // The focus goes back to what opened the popup (a tile, a row or a dot of the map), else to the first element of
  // that device still drawn.
  _closeDetail(refocus) {
    if (!this._detail) return;
    const id = this._detail;
    const opener = this._opener;
    this._detail = null;
    this._opener = null;
    window.removeEventListener("keydown", this._onKey);
    this._update(this._sig);
    if (!refocus) return;
    const el = opener?.isConnected ? opener : this.shadowRoot.querySelector?.(`[data-node="${CSS.escape(id)}"]`);
    el?.focus?.({ preventScroll: true });
  }

  _click(ev) {
    const path = ev.composedPath();
    const action = path.find((n) => n.dataset?.action);
    const nav = path.find((n) => n.dataset?.nav);
    if (this._detail) {
      if (nav) {
        this._closeDetail(false);
        navigate(nav.dataset.nav);
        return;
      }
      // While the popup is open, its close button and the backdrop close it; a click in it does nothing else.
      if (action?.dataset.action === "close" || (action?.dataset.action === "backdrop" && path[0] === action)) this._closeDetail(true);
      return;
    }
    if (nav) {
      navigate(nav.dataset.nav);
      return;
    }
    const tab = path.find((n) => n.dataset?.tab)?.dataset.tab;
    if (tab) {
      if (tab !== this._activeTab()) {
        this._tab = tab;
        this._update(this._sig);
      }
      return;
    }
    if (action?.dataset.action === "attn") {
      this._attnOpen = !this._attnOpen;
      this._update(this._sig);
      return;
    }
    const tile = path.find((n) => n.dataset?.node);
    if (tile) {
      this._opener = tile;
      this._openDetail(tile.dataset.node, ev.detail === 0);
    }
  }
}
