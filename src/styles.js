// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

export const COMMON_STYLE = `
  :host([hide-title]) .titles .name, :host([hide-title]) .mhead > .title, :host([hide-subtitle]) .titles > .stats { display: none; }
  :host { --lw-accent: #2f8f5b; --lw-ok: var(--success-color, #43a047); --lw-warn: var(--warning-color, #ffa600);
          --lw-alert: var(--error-color, #db4437); --lw-idle: var(--secondary-text-color, #9e9e9e); --lw-na: var(--disabled-color, #9e9e9e);
          --lw-chirpstack: #039be5; --lw-ttn: #43a047; --lw-other: #9e9e9e; display: block; min-width: 0; }
  ha-card { overflow: hidden; position: relative; container-type: inline-size; }
  /* A size container has no width of its own content: in a parent sized by its content the card would fall to a
     few pixels. This empty grid gives it a natural width of 400 px without any minimum. */
  :host::before { content: ""; display: grid; grid-template-columns: minmax(0, 400px); height: 0; }
  .icon { width: 18px; height: 18px; fill: currentColor; flex: none; }
  [role="button"] { cursor: pointer; }
  [role="button"]:focus-visible, button:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 2px; }
  .ok { --c: var(--lw-ok); } .warn { --c: var(--lw-warn); } .alert { --c: var(--lw-alert); } .na { --c: var(--lw-na); }
  .warning { padding: 16px; color: color-mix(in srgb, var(--lw-warn) 40%, var(--primary-text-color, #212121)); }
`;

// The width of an element's whole text in its own font, in fractional pixels (scrollWidth is rounded).
export let textCtx;
export const textWidth = (el) => {
  const cs = getComputedStyle(el);
  textCtx ??= document.createElement("canvas").getContext?.("2d");
  if (!textCtx) return el.scrollWidth;
  textCtx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const pad = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
  return Math.max(el.scrollWidth, textCtx.measureText(el.textContent.trim()).width + pad);
};

// The status pill (a dot and its label in the badge's colour), on the banner, the classic header and the mini card.
export const PILL_STYLE = `
  .s-ok { --c: var(--lw-accent); } .s-warn { --c: var(--lw-warn); } .s-alert { --c: var(--lw-alert); } .s-na { --c: var(--lw-idle); }
  .night .bst.s-ok { --c: #7fd6a0; }
  .bst { flex: none; display: inline-flex; align-items: center; gap: 5px; padding: 1px 8px; border-radius: 12px; font-size: 11px; font-weight: 500;
         line-height: 16px; white-space: nowrap; box-sizing: border-box; max-width: 100%; overflow: hidden;
         background: color-mix(in srgb, var(--c) 15%, transparent); color: color-mix(in srgb, var(--c) 40%, var(--primary-text-color, #212121)); }
  .banner .bst { background: color-mix(in srgb, var(--c) 18%, rgba(255,255,255,.78)); color: color-mix(in srgb, var(--c) 45%, #0d2a45); }
  .banner.night .bst { background: color-mix(in srgb, var(--c) 30%, rgba(8,18,38,.55)); color: color-mix(in srgb, var(--c) 35%, #ffffff); }
  .bst .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--c); flex: none; }
  .bst .txt { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  @container (max-width: 200px) { .bst { padding: 4px; } .bst .txt { display: none; } }
`;

// The illustrated header, the same on both cards: 90 px, the title on the green sky at its left, the scene at its
// right, a 10 px ground strip edge to edge at its bottom (a network line with nodes, packets sliding along it).
export const BANNER_STYLE = `
  .banner { position: relative; height: 90px; overflow: hidden; --strip-h: 10px; --scene-w: 108px;
            --sky-text: #123524; --sky-muted: #3c5f4c; --mesh: #2f8f5b; --line: #1f7a4d; --dev-bg: #f4fbf6; --dev-st: #b5dcc4; --wall: #d8cfc1;
            background: linear-gradient(90deg, #f5fbf7 0%, #e6f5eb 34%, #cfead8 70%, #b9dfc7 100%); }
  .banner.night { --sky-text: #ffffff; --sky-muted: rgba(255,255,255,.78); --mesh: #4fb27a; --line: #7fd6a0; --dev-bg: #153327; --dev-st: #2f5f49; --wall: #3a4456;
                  background: linear-gradient(90deg, #1f4334 0%, #1a392c 36%, #152f25 72%, #10251d 100%); }
  /* With the detail button in its top-right corner, the scene stands left of it. */
  .banner:has(> .zoom) { --btn-w: 30px; }
  .banner .scene { position: absolute; right: var(--btn-w, 0px); bottom: var(--strip-h); height: calc(100% - var(--strip-h)); width: var(--scene-w); overflow: hidden; }
  /* Ground strip: the network line, its nodes every 24 px. */
  .strip { position: absolute; left: 0; right: 0; bottom: 0; height: var(--strip-h);
           background-color: color-mix(in srgb, var(--mesh) 18%, #e9eef5);
           background-image: radial-gradient(circle, var(--mesh) 2px, transparent 2.5px), linear-gradient(var(--mesh), var(--mesh));
           background-size: 24px 100%, 100% 1px; background-repeat: repeat-x, no-repeat; background-position: 0 50%, 0 50%;
           box-shadow: inset 0 2px 0 color-mix(in srgb, var(--mesh) 50%, #fff); animation: lw-slide 2s linear infinite; }
  .night .strip { background-color: color-mix(in srgb, var(--mesh) 20%, #1a202c); box-shadow: inset 0 2px 0 color-mix(in srgb, var(--mesh) 55%, #1a202c); }
  .head { position: absolute; z-index: 1; left: 0; top: 0; bottom: var(--strip-h); box-sizing: border-box; right: calc(var(--scene-w) + var(--btn-w, 0px) + 4px);
          display: flex; align-items: center; gap: 10px; padding: 6px 6px 6px 12px; min-width: 0; color: var(--sky-text); }
  /* The badge: its colour is the network's status (healthy accent, a low battery amber, a silent device red, no device
     grey). */
  .badge { position: relative; width: 40px; height: 40px; flex: none; border-radius: 50%; display: grid; place-items: center; color: var(--bc);
           --bc: var(--lw-accent); background: rgba(255,255,255,.62); box-shadow: inset 0 0 0 1px rgba(47,143,91,.22); }
  .night .badge { --bc: #7fd6a0; background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.14); }
  .badge.s-warn, .night .badge.s-warn { --bc: var(--lw-warn); } .badge.s-alert, .night .badge.s-alert { --bc: var(--lw-alert); }
  .badge.s-na, .night .badge.s-na { --bc: var(--lw-idle); }
  .badge .icon { width: 24px; height: 24px; }
  .titles { flex: 1 1 0; min-width: 0; overflow: hidden; display: flex; flex-direction: column; }
  /* The title row: the name, then the status pill right after it, when the whole name and the pill's whole label
     fit there (measured, see _fitPill); otherwise the pill takes a line of its own under the subtitle, which keeps
     one line, and when that does not fit above the strip (or on the narrowest cards) only its dot stays. */
  .trow { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .trow > .name { flex: 0 1 auto; min-width: 4.5ch; }
${PILL_STYLE}  .titles.below .trow { display: contents; }
  .titles.below .bst { order: 2; align-self: flex-start; margin-top: 2px; }
  .titles.below .stats { order: 1; max-height: 16px; }
  .titles.dot-only .bst { padding: 4px; } .titles.dot-only .bst .txt { display: none; }
  .name { font-size: 16px; font-weight: 500; line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  /* The statistics on two lines at most: a part that does not fit goes to a third line, clipped away; the "·" that
     starts a line sits in the negative margin, clipped too. */
  .stats { display: flex; flex-wrap: wrap; max-height: 32px; overflow: hidden; margin-left: -10px; font-size: 12px; line-height: 16px; color: var(--sky-muted); }
  .stats span { white-space: nowrap; }
  .stats span::before { content: "·"; display: inline-block; width: 10px; text-align: center; }
  /* Scene colours, day and night. */
  .scene .house { fill: rgba(255,255,255,.55); stroke: var(--wall); stroke-width: 1.6; }
  .night .scene .house { fill: rgba(255,255,255,.03); }
  .scene .floor { stroke: var(--wall); stroke-width: 1; stroke-dasharray: 3 3; }
  .scene .links line { stroke: var(--line); stroke-width: 1.2; stroke-opacity: .55; }
  .scene .links line.down { stroke: var(--lw-alert); stroke-opacity: .8; stroke-dasharray: 2 3; }
  .scene .pkt { fill: var(--line); animation: lw-pkt 2s linear infinite; }
  .scene .dev circle { fill: var(--dev-bg); stroke: var(--dev-st); stroke-width: 1.4; }
  .scene .dev path { fill: var(--line); }
  .scene .dev.down circle { stroke: var(--lw-alert); } .scene .dev.down path { fill: var(--lw-alert); }
  .scene .dev .alarm { fill: var(--lw-alert); stroke: none; }
  .scene .hub { fill: var(--line); } .scene .hub-logo { fill: #ffffff; }
  .scene .ping { fill: none; stroke: var(--line); stroke-width: 1; transform-box: fill-box; transform-origin: center; animation: lw-ping 2s ease-out infinite; }
  /* ── Animations (each one a divisor of 6 s) ── */
  .scene .blink { animation: lw-blink 1.5s ease-in-out infinite; }
  @keyframes lw-pkt { from { offset-distance: 0%; opacity: 0; } 15% { opacity: 1; } 85% { opacity: 1; } to { offset-distance: 100%; opacity: 0; } }
  @keyframes lw-ping { from { transform: scale(1); opacity: .9; } to { transform: scale(2.6); opacity: 0; } }
  @keyframes lw-blink { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }
  @keyframes lw-slide { to { background-position: 24px 50%, 0 50%; } }
  @media (prefers-reduced-motion: reduce) {
    .scene *, .strip { animation: none !important; }
    .scene .pkt, .scene .ping { display: none; }
  }
  /* A narrow card keeps the sky and the strip for its texts: no scene. */
  @container (max-width: 300px) {
    .banner .scene { display: none; }
    .head { right: var(--btn-w, 0px); }
  }

  /* ── Classic header (illustration: false) ── */
  .header { display: flex; align-items: center; gap: 10px; padding: 12px 14px 0; }
  .header .badge { background: color-mix(in srgb, var(--bc) 16%, transparent); box-shadow: none; }
  .header .stats { color: var(--secondary-text-color); }
`;

export const FULL_STYLE = `
  /* Status pill: the state colour on a tint, the text mixed with the text colour to stay readable. */
  .chip { display: inline-flex; align-items: center; gap: 4px; padding: 1px 8px; border-radius: 12px; font-size: 11px; font-weight: 500;
          line-height: 16px; white-space: nowrap; min-width: 0; max-width: 100%; box-sizing: border-box; overflow: hidden; flex: 0 1 auto;
          background: color-mix(in srgb, var(--c) 15%, transparent); color: color-mix(in srgb, var(--c) 40%, var(--primary-text-color, #212121)); }
  .chip .txt { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--c); flex: none; }

  /* ── Status chips, the connections on the right ── */
  .status { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 8px; padding: 10px 12px 0; min-width: 0; }

  /* ── Gateways and devices: 56 px tiles, the size of Home Assistant's Tile card ── */
  .content { padding: 10px 12px 12px; display: flex; flex-direction: column; gap: 8px; }
  .grid { display: grid; grid-template-columns: repeat(var(--cols, 2), minmax(0, 1fr)); gap: 8px; }
  /* Under 390 px (a phone, a narrow column) two tiles leave the name a few letters: one device per row. */
  @container (max-width: 389px) { .grid { grid-template-columns: minmax(0, 1fr); } }
  .tile { all: unset; position: relative; box-sizing: border-box; cursor: pointer; min-width: 0; min-height: 56px;
          display: flex; align-items: center; gap: 10px; padding: 8px 10px 8px 8px; border-radius: 10px; --t: var(--lw-ok);
          background: var(--secondary-background-color, #f1f1f1); transition: background .2s; }
  .tile.lvl-warn { --t: var(--lw-warn); } .tile.lvl-alert { --t: var(--lw-alert); } .tile.lvl-na { --t: var(--lw-idle); }
  .tile.gw { cursor: default; }
  /* The tile stays neutral: an issue shows on its icon, its state line and its status dot only. */
  .tile:not(.gw):hover { background: color-mix(in srgb, var(--t) 13%, var(--secondary-background-color, #f1f1f1)); }
  .tile:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 2px; }
  .ic { position: relative; flex: none; width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center;
        color: var(--t); background: color-mix(in srgb, var(--t) 16%, transparent); }
  .lvl-ok .ic { color: var(--primary-text-color); background: color-mix(in srgb, var(--lw-idle) 14%, transparent); }
  .ic .icon { width: 24px; height: 24px; }
  .ic ha-icon { --mdc-icon-size: 24px; }
  .sdot { position: absolute; right: -1px; bottom: -1px; width: 10px; height: 10px; border-radius: 50%; background: var(--t);
          box-shadow: 0 0 0 2px var(--secondary-background-color, #f1f1f1); }
  .txt { flex: 1 1 auto; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  /* The name has the tile's width (the connection tag is on the line under it) and goes on to a second line rather than
     be cut; only a name longer than two lines ends with "…". */
  .tname { font-size: 14px; font-weight: 500; line-height: 1.25; color: var(--primary-text-color); overflow: hidden; overflow-wrap: break-word;
           display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
  /* The state line, then the connection tag after it, or under it when both do not fit on the line. */
  .tsub { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 6px; min-width: 0; }
  .tsub > .tstate { flex: 0 1 auto; min-width: 0; }
  /* A reading is never cut short: on a narrow tile it goes on to a second line, between its words only (a word too
     long for its line ends with "…"); the name, a label, keeps its ellipsis. */
  .tstate { font-size: 12px; line-height: 1.25; color: var(--secondary-text-color); overflow: hidden; text-overflow: ellipsis; }
  .tile.lvl-warn .tstate, .tile.lvl-alert .tstate { color: var(--t); }
  /* Connection tag: ChirpStack blue, The Things Network green, any other grey. */
  .tag { flex: none; padding: 0 6px; border-radius: 10px; font-size: 11px; font-weight: 500; line-height: 15px; white-space: nowrap;
         background: color-mix(in srgb, var(--c) 15%, transparent); color: color-mix(in srgb, var(--c) 40%, var(--primary-text-color, #212121)); }
  .tag.chirpstack { --c: var(--lw-chirpstack); } .tag.ttn { --c: var(--lw-ttn); }
  .tag.other { --c: var(--lw-other); background: color-mix(in srgb, var(--c) 18%, transparent); color: color-mix(in srgb, var(--c) 25%, var(--primary-text-color, #212121)); }
  .tile .chip { flex: none; }
  /* The gateway tile of a card this narrow keeps its line for the signal. */
  @container (max-width: 300px) { .gw .chip { display: none; } }
  .note { font-size: 12px; line-height: 1.35; color: var(--secondary-text-color); padding: 0 2px; }
  .note.pad { padding: 8px 14px 0; }
  .empty { padding: 4px 2px; font-size: 13px; color: var(--secondary-text-color); }

  /* ── Buttons: no filled button (ha-* charter), an outline on a see-through face; the block's main action (open the
     network, open the device) outlined in the accent colour, its icon in the accent. 1 px of padding less for the same size. ── */
  .actions { display: flex; justify-content: flex-end; margin-top: 2px; }
  .btn { all: unset; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; border-radius: 18px; padding: 7px 13px;
         font-size: 13px; font-weight: 500; line-height: 16px; box-sizing: border-box; max-width: 100%; background: transparent;
         border: 1px solid color-mix(in srgb, var(--primary-text-color, #212121) 18%, transparent); color: var(--primary-text-color); }
  .btn:hover { background: color-mix(in srgb, var(--lw-accent) 8%, transparent); border-color: color-mix(in srgb, var(--lw-accent) 40%, transparent); }
  .btn.primary { border-color: color-mix(in srgb, var(--lw-accent) 60%, transparent); color: color-mix(in srgb, var(--lw-accent) 40%, var(--primary-text-color, #212121)); }
  .btn.primary .icon { color: var(--lw-accent); }
  .btn:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 2px; }
  .btn .icon { width: 16px; height: 16px; }

  /* ── Device popup, at the top of the card ── */
  .backdrop { position: absolute; inset: 0; background: rgba(0,0,0,.4); display: flex; align-items: flex-start; justify-content: center;
              padding-top: 10px; box-sizing: border-box; z-index: 9; border-radius: inherit; }
  .modal { background: var(--card-background-color, #fff); color: var(--primary-text-color); width: min(94%, 380px); max-height: calc(100% - 20px);
           overflow: auto; box-sizing: border-box; border-radius: 14px; padding: 14px; box-shadow: 0 8px 30px rgba(0,0,0,.35);
           display: flex; flex-direction: column; gap: 10px; }
  .mhead { display: flex; align-items: flex-start; gap: 10px; }
  .mhead .ic { width: 36px; height: 36px; --t: var(--lw-idle); }
  .mhead .ic.lvl-warn { --t: var(--lw-warn); } .mhead .ic.lvl-alert { --t: var(--lw-alert); }
  .mhead .ic.lvl-ok { color: var(--primary-text-color); }
  .mhead .ic .icon { width: 20px; height: 20px; }
  .mhead .ic ha-icon { --mdc-icon-size: 20px; }
  .mhead h3 { margin: 0; font-size: 16px; font-weight: 500; line-height: 1.3; overflow-wrap: anywhere; }
  .mhead .sub { font-size: 12px; color: var(--secondary-text-color); overflow-wrap: anywhere; }
  .mhead > div { flex: 1 1 auto; min-width: 0; }
  .close { all: unset; flex: none; cursor: pointer; width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center;
           color: var(--secondary-text-color); box-shadow: inset 0 0 0 1px var(--divider-color, rgba(127,127,127,.3)); }
  .close:hover { color: var(--primary-text-color); background: color-mix(in srgb, var(--secondary-text-color) 12%, transparent); }
  .close .icon { width: 16px; height: 16px; }
  .mchips { display: flex; flex-wrap: wrap; gap: 6px; } .mchips .tag { align-self: stretch; display: inline-flex; align-items: center; padding: 1px 8px; border-radius: 12px; }
  .facts { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 5px 12px; margin: 0; font-size: 13px; }
  .facts dt { color: var(--secondary-text-color); }
  .facts dd { margin: 0; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
  .modal .actions { margin-top: 0; }
  /* The readings, then the gateways that received the last message with their signal bars. */
  .rds { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 8px; }
  .rd { background: var(--secondary-background-color, #f1f1f1); border-radius: 10px; padding: 7px 9px; min-width: 0; }
  .rv { font-size: 15px; font-weight: 500; line-height: 1.25; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
  .rd.warn .rv { color: color-mix(in srgb, var(--lw-warn) 65%, var(--primary-text-color, #212121)); }
  .rl { font-size: 11px; line-height: 1.3; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .rxs { display: flex; flex-direction: column; gap: 7px; font-size: 13px; }
  .rxt { font-size: 12px; font-weight: 500; color: var(--secondary-text-color); }
  .rx { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 10px; --c: var(--lw-ok); }
  .rx.medium { --c: var(--lw-chirpstack); } .rx.weak { --c: var(--lw-warn); } .rx.none { --c: var(--lw-na); }
  .rxn { min-width: 0; overflow-wrap: anywhere; } .rxv { color: var(--secondary-text-color); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .bar { flex: 1 0 100%; height: 5px; border-radius: 3px; overflow: hidden; background: color-mix(in srgb, var(--lw-idle) 22%, transparent); }
  .bar > span { display: block; height: 100%; border-radius: 3px; background: var(--c); }
`;

// The Devices and Map tabs, the map tab's status row, the network map and its « Needs attention » rows: the same
// look as the Zigbee card's, so that both cards match side by side.
export const MAP_STYLE = `
  /* ── Text tabs ── */
  .tabs { display: flex; gap: 18px; padding: 0 16px; border-bottom: 1px solid var(--divider-color, rgba(127,127,127,.2));
          overflow-x: auto; scrollbar-width: none; }
  .tabs::-webkit-scrollbar { display: none; }
  .tab { all: unset; cursor: pointer; padding: 9px 0 7px; font-size: 14px; font-weight: 500; color: var(--secondary-text-color);
         border-bottom: 2px solid transparent; margin-bottom: -1px; white-space: nowrap; flex: none; }
  .tab:hover { color: var(--primary-text-color); }
  .tab[aria-selected="true"] { color: var(--primary-text-color); border-bottom-color: var(--lw-accent); }
  .status .aside { margin-left: auto; font-size: 12px; color: var(--secondary-text-color); white-space: nowrap; min-width: 0;
                   overflow: hidden; text-overflow: ellipsis; }

  /* ── Folding sections: a chevron pointing right when folded, down when open ── */
  .fold { all: unset; box-sizing: border-box; cursor: pointer; display: flex; align-items: center; gap: 4px; min-width: 0;
          font-size: 13px; font-weight: 500; color: var(--secondary-text-color); }
  .fold:hover { color: var(--primary-text-color); }
  .chevron { flex: none; width: 20px; height: 20px; color: var(--secondary-text-color); transition: transform .2s ease; }
  .chevron.closed { transform: rotate(-90deg); }
  .sec { padding: 10px 12px 2px; width: 100%; }
  .sec .count { font-weight: 400; }
  .sec:last-child { padding-bottom: 12px; }

  /* ── Network map: a link per gateway that received the device's last message, green when strong, blue when medium, amber
     and dashed when weak; red and dashed to a silent device; the gateways' own links flow ── */
  .panel { display: contents; }
  .map { margin: 10px 12px 0; border-radius: 12px; background: var(--secondary-background-color, #f1f1f1); overflow: hidden;
         --lw-link-none: color-mix(in srgb, var(--lw-idle) 70%, transparent); }
  .mesh { display: block; width: 100%; height: auto; }
  .mesh .rings { stroke: color-mix(in srgb, var(--lw-idle) 22%, transparent); stroke-width: 1; fill: none; }
  .mesh .rings .outer { stroke-dasharray: 2 4; }
  .mesh line { fill: none; stroke-linecap: round; }
  .mesh .trunk line { stroke: var(--lw-accent); stroke-width: 2; stroke-dasharray: 2 5; }
  .mesh .links line { stroke-width: 1.4; stroke-opacity: .7; }
  .mesh line.s-strong { stroke: var(--lw-ok); } .mesh line.s-medium { stroke: var(--lw-chirpstack); }
  .mesh line.s-weak { stroke: var(--lw-warn); stroke-dasharray: 4 3; }
  .mesh line.s-none { stroke: var(--lw-link-none); stroke-dasharray: 1 4; }
  .mesh .links line.down { stroke: var(--lw-alert); stroke-dasharray: 2 4; }
  .mesh .leaf { fill: var(--c); }
  .mesh .hub { fill: var(--card-background-color, #fff); stroke: var(--c); stroke-width: 2; }
  .mesh .gw-icon { fill: var(--primary-text-color, #212121); }
  .mesh .core { fill: var(--card-background-color, #fff); stroke: var(--lw-accent); stroke-width: 2.2; }
  .mesh .mark { fill: var(--lw-accent); }
  /* The names, with a halo of the map's colour over the links. */
  .mesh .mname { font-size: 10px; fill: var(--secondary-text-color); text-anchor: middle; paint-order: stroke; stroke-width: 3; stroke-linejoin: round;
                 stroke: var(--secondary-background-color, #f1f1f1); }
  .mesh .mname.gw { font-weight: 500; fill: var(--primary-text-color); }
  /* A narrow map scales its names below what can be read: they stay in the tooltips. */
  @container (max-width: 340px) { .mesh .mname { display: none; } }
  .mesh .hit { fill: transparent; }
  .mesh .node:hover .leaf { filter: brightness(1.08); }
  .mesh .node:focus-visible { outline: none; }
  .mesh .node:focus-visible .hit { stroke: var(--primary-color, #03a9f4); stroke-width: 1.5; }
  .legend { display: flex; gap: 6px 12px; flex-wrap: wrap; padding: 0 10px 8px; font-size: 11px; color: var(--secondary-text-color); }
  .legend > span { display: flex; align-items: center; gap: 5px; white-space: nowrap; }
  .legend .k { width: 8px; height: 8px; border-radius: 50%; background: var(--card-background-color, #fff); flex: none; }
  .legend .k.co { box-shadow: inset 0 0 0 2px var(--lw-accent); } .legend .k.ro { box-shadow: inset 0 0 0 2px var(--lw-ok); }
  .legend .ln { width: 12px; flex: none; border-top: 2px solid var(--lw-ok); }
  .legend .ln.medium { border-top-color: var(--lw-chirpstack); } .legend .ln.weak { border-top-style: dashed; border-top-color: var(--lw-warn); }
  .legend .ln.none { border-top-style: dotted; border-top-color: var(--lw-link-none); }

  /* ── Rows of the devices that need attention ── */
  .list { padding: 2px 0 8px; }
  .row { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 10px; padding: 7px 16px; }
  .row + .row { border-top: 1px solid color-mix(in srgb, var(--divider-color, rgba(127,127,127,.2)) 70%, transparent); }
  .row:hover { background: color-mix(in srgb, var(--lw-accent) 6%, transparent); }
  .row .ri { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; color: var(--c);
             background: color-mix(in srgb, var(--c) 16%, transparent); }
  .row .ri .icon { width: 16px; height: 16px; }
  .row .ri ha-icon { --mdc-icon-size: 16px; }
  .row .rn { display: block; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .row .rm { display: block; font-size: 12px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .row .chip { max-width: 40cqw; }
  .list .empty { padding: 6px 16px 8px; }

  /* ── Animations (each one a divisor of 6 s) ── */
  .mesh .flow { animation: lw-flow 1.5s linear infinite; }
  .mesh .blink { animation: lw-blink 1.5s ease-in-out infinite; }
  @keyframes lw-flow { to { stroke-dashoffset: -14; } }
  @media (prefers-reduced-motion: reduce) {
    .mesh .flow, .mesh .blink { animation: none !important; }
    .chevron { transition: none; }
  }
`;

// The mini cards' chips row.
export const MINI_CHIPS_STYLE = `
  .rs { display: flex; flex-wrap: wrap; gap: 2px 4px; margin-left: -4px; }
  .rs:empty { display: none; }
  /* A chip is plain (icon and text) until it needs a look: then a tinted pill. It never runs past the card. */
  .r { display: inline-flex; align-items: center; gap: 1px; padding: 0 5px 0 4px; box-sizing: border-box; min-width: 0; max-width: 100%;
       overflow: hidden; border-radius: 999px; font-size: 12px; font-weight: 500; line-height: 18px; white-space: nowrap; --t: var(--lw-ok);
       color: var(--primary-text-color); }
  .r .icon { width: 13px; height: 13px; color: var(--t); margin-right: 2px; }
  .r > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .r.pill { color: var(--t); background: color-mix(in srgb, var(--t) 14%, transparent); }
  .r.alert { --t: var(--lw-alert); } .r.warn { --t: var(--lw-warn); }
`;

// The mini card: a 40 px badge beside the title, the status and the chips, like the other ha-* mini cards.
export const MINI_STYLE = `
  ha-card { padding: 12px; }
  .mini { display: flex; align-items: flex-start; gap: 10px; }
  .badge { flex: none; width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; --bc: var(--lw-accent);
           background: color-mix(in srgb, var(--bc) 16%, transparent); color: var(--bc); }
  .badge.s-warn { --bc: var(--lw-warn); } .badge.s-alert { --bc: var(--lw-alert); } .badge.s-na { --bc: var(--lw-idle); }
  .badge .icon { width: 24px; height: 24px; }
  /* The badge keeps the full card's size (40 px, icon 24 px): the body is at least as tall, a lone title line centred
     beside it. */
  .body { flex: 1; min-width: 0; min-height: 40px; display: flex; flex-direction: column; justify-content: center; gap: 4px; }
  .mhead { display: flex; align-items: center; gap: 8px; }
  .title { flex: 0 1 auto; min-width: 4.5ch; font-size: 16px; font-weight: 500; line-height: 1.25; color: var(--primary-text-color);
           white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .mhead > .bst { flex: none; }
  .mhead > .zoom { margin-left: auto; }
  /* The whole title and the pill's whole label do not fit on one row (measured, see _fitPill): the pill on a line of
     its own under the title. */
  .mhead.below { flex-wrap: wrap; row-gap: 4px; }
  .mhead.below > .title { flex: 1 1 calc(100% - 32px); }
  .mhead.below:not(:has(> .zoom)) > .title { flex-basis: 100%; }
  .mhead.below > .bst { order: 3; }
  .mhead.dot-only > .bst { padding: 4px; } .mhead.dot-only > .bst .txt { display: none; }
${MINI_CHIPS_STYLE}  .zoom { all: unset; flex: none; cursor: pointer; width: 24px; height: 24px; margin: -4px -4px -4px 0; border-radius: 50%;
          display: grid; place-items: center; color: var(--secondary-text-color); }
  .zoom .icon { width: 16px; height: 16px; }
  .zoom:hover { background: color-mix(in srgb, var(--lw-idle) 16%, transparent); color: var(--primary-text-color); }
  .zoom:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 1px; }
  /* Under 200 px the status pill is only its coloured dot (PILL_STYLE), its text kept in its title and aria-label. */
  @container (max-width: 200px) {
    /* The title keeps a few letters beside the dot and the detail button (6 columns on a phone). */
    .mhead { gap: 4px; }
    .title { min-width: 2ch; }
  }
`;

// The illustrated mini card: the banner, the status (a dot of its colour) under the title, the chips row below.
export const MINI_BANNER_STYLE = `
${MINI_CHIPS_STYLE}  .rs { padding: 8px 10px 10px 8px; margin-left: 0; }
`;

// The zoomed mini card: the full card, with the detail button over its banner.
export const ZOOM_STYLE = `
  .zoom { all: unset; position: absolute; z-index: 2; top: 5px; right: 5px; cursor: pointer; width: 24px; height: 24px; border-radius: 50%;
          display: grid; place-items: center; color: #33506b; background: rgba(255,255,255,.55); box-shadow: inset 0 0 0 1px rgba(255,255,255,.7);
          backdrop-filter: blur(4px); }
  .zoom:hover { background: rgba(255,255,255,.75); }
  .zoom.on-night { color: #ffffff; background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.2); }
  .zoom.on-night:hover { background: rgba(255,255,255,.22); }
  .zoom.plain { color: var(--secondary-text-color); background: none; box-shadow: inset 0 0 0 1px var(--divider-color, rgba(127,127,127,.3)); top: 18px; right: 12px; }
  .zoom .icon { width: 16px; height: 16px; }
  .zoom:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 1px; }
  .header { position: relative; padding-right: 48px; }
`;
