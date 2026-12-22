import { forceLayout } from "@homatic/sdk";

// Config parsing, the networkmap transform and colours. No React here, so tests can call it directly.

export type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined);
export const num = (v: unknown): number | undefined => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.replace(/px$/, "")) : NaN;
  return Number.isFinite(n) ? n : undefined;
};
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The topic base of a Zigbee2MQTT install: letters, digits, `_` and `-` (what the profile accepts). */
export const BASE_RE = /^[A-Za-z0-9_-]{1,64}$/;

export interface Options {
  entity?: string;
  base: string;
  /** Why the configured topic or payload can't be used, if so. */
  topicError?: "topic" | "payload" | "base";
  routes: boolean;
  height: number;
  nodeSize: number;
  fontSize: number;
  linkWidth: number;
  colors: Colors;
}

export interface Colors {
  node: string;
  fill: string;
  link: string;
  selectedLink: string;
  label: string;
  coordinator: string;
  router: string;
}

// The original card's defaults, as #rrggbbaa.
export const DEFAULT_COLORS: Colors = {
  node: "#127862b3",
  fill: "#dcfaf3",
  link: "#12786280",
  selectedLink: "#caa45599",
  label: "#127862",
  coordinator: "#e04e5db3",
  router: "#00a5ffb3",
};

const VAR_OF: Record<string, keyof Colors> = {
  "node-color": "node",
  "node-fill-color": "fill",
  "link-color": "link",
  "link-selected-color": "selectedLink",
  "label-color": "label",
  "node-coordinator-color": "coordinator",
  "node-router-color": "router",
};

const hex2 = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");

/** `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb()`/`rgba()` → `#rrggbb[aa]`; anything else (names, var()) → undefined. */
export function colorOf(v: string): string | undefined {
  const s = v.trim().toLowerCase();
  if (/^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(s)) return s;
  if (/^#[0-9a-f]{3}$/.test(s)) return "#" + [...s.slice(1)].map((c) => c + c).join("");
  const m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+%?)\s*)?\)$/.exec(s);
  if (!m) return undefined;
  const a = m[4] === undefined ? undefined : m[4].endsWith("%") ? Number(m[4].slice(0, -1)) / 100 : Number(m[4]);
  return `#${hex2(Number(m[1]))}${hex2(Number(m[2]))}${hex2(Number(m[3]))}${a === undefined || a >= 1 ? "" : hex2(a * 255)}`;
}

/** The `--zigbee2mqtt-networkmap-*` colour variables of the `css` option; other CSS is ignored. */
export function cssColors(css: unknown): Colors {
  const out = { ...DEFAULT_COLORS };
  if (typeof css !== "string") return out;
  const re = /--zigbee2mqtt-networkmap-([a-z-]+)\s*:\s*([^;}]+)/g;
  for (let m = re.exec(css); m; m = re.exec(css)) {
    const key = VAR_OF[m[1]!];
    const c = key ? colorOf(m[2]!) : undefined;
    if (key && c) out[key] = c;
  }
  return out;
}

export function options(config: Obj): Options {
  let base = str(config.mqtt_base_topic) ?? "zigbee2mqtt";
  let topicError: Options["topicError"];
  const topic = str(config.mqtt_topic);
  if (topic) {
    const m = /^(.+)\/bridge\/request\/networkmap$/.exec(topic);
    if (m) base = m[1]!; else topicError = "topic";
  }
  if (!BASE_RE.test(base)) topicError ??= "base";
  let routes = true;
  const payload = config.mqtt_payload;
  if (payload !== undefined) {
    let p: unknown = payload;
    if (typeof p === "string") { try { p = JSON.parse(p); } catch { p = undefined; } }
    if (isObj(p) && (p.type === undefined || p.type === "raw")) routes = p.routes === true;
    else topicError ??= "payload";
  }
  return {
    entity: str(config.entity),
    base, topicError, routes,
    height: Math.round(clamp(num(config.height) ?? 400, 150, 1000)),
    nodeSize: clamp(num(config.node_size) ?? 16, 6, 40),
    fontSize: clamp(num(config.font_size) ?? 12, 8, 24),
    linkWidth: clamp(num(config.link_width) ?? 2, 0.5, 8),
    colors: cssColors(config.css),
  };
}

export interface MapNode { id: string; name: string; type: string; model?: string; vendor?: string }
export interface MapLink { a: string; b: string; lqi: string }
export interface NetMap { nodes: MapNode[]; links: MapLink[] }

const MAX_NODES = 200;

/** The raw networkmap (`{nodes, links}`) → nodes and de-duplicated links, dropping links to unknown nodes. */
export function transform(raw: unknown): NetMap | undefined {
  if (!isObj(raw) || !Array.isArray(raw.nodes)) return undefined;
  const nodes: MapNode[] = [];
  const seen = new Set<string>();
  for (const n of raw.nodes) {
    if (!isObj(n)) continue;
    const id = str(n.ieeeAddr);
    if (!id || seen.has(id) || nodes.length >= MAX_NODES) continue;
    seen.add(id);
    const type = str(n.type) ?? "EndDevice";
    nodes.push({ id, type, name: type === "Coordinator" ? "Coordinator" : str(n.friendlyName) ?? id, model: str(n.modelID), vendor: str(n.manufacturerName) });
  }
  const pairs = new Map<string, { a: string; b: string; q: number[] }>();
  for (const l of Array.isArray(raw.links) ? raw.links : []) {
    if (!isObj(l)) continue;
    const s = str(isObj(l.source) ? l.source.ieeeAddr : undefined) ?? str(l.sourceIeeeAddr);
    const t = str(isObj(l.target) ? l.target.ieeeAddr : undefined) ?? str(l.targetIeeeAddr);
    if (!s || !t || s === t || !seen.has(s) || !seen.has(t)) continue;
    const key = s < t ? `${s}|${t}` : `${t}|${s}`;
    const q = num(l.linkquality) ?? num(l.lqi);
    const p = pairs.get(key) ?? { a: s, b: t, q: [] };
    if (q !== undefined && !p.q.includes(q)) p.q.push(q);
    pairs.set(key, p);
  }
  const links = [...pairs.values()].map((p) => ({ a: p.a, b: p.b, lqi: p.q.slice(0, 2).join("/") }));
  return { nodes, links };
}

/** Nodes linked to any selected node, plus the selected ones. */
export function connected(map: NetMap, selected: ReadonlySet<string>): Set<string> {
  const out = new Set(selected);
  for (const l of map.links) {
    if (selected.has(l.a)) out.add(l.b);
    if (selected.has(l.b)) out.add(l.a);
  }
  return out;
}

/** Path `d` strings of straight lines, split so none is over the primitive's 8 KB. */
export function linePaths(segments: readonly (readonly [number, number, number, number])[], max = 8000): string[] {
  const out: string[] = [];
  let cur = "";
  for (const [x1, y1, x2, y2] of segments) {
    const part = `M${r1(x1)} ${r1(y1)}L${r1(x2)} ${r1(y2)}`;
    if (cur.length + part.length > max) { out.push(cur); cur = ""; }
    cur += part;
  }
  if (cur) out.push(cur);
  return out;
}
const r1 = (v: number) => Math.round(v * 10) / 10;

export interface Place { width: number; height: number; padX: number; padY: number; bottom: number; ring: number; fontSize?: number; node?: number }

/**
 * Positions in points. Small maps: one force layout, the coordinator pinned in the middle. Bigger ones (over 30
 * devices): the force layout places the mesh (coordinator and routers) and every end device sits on a small ring
 * around its parent (the router it reaches with the best LQI). A force layout of a whole tree pushes the many
 * leaves against the frame, where they pile up.
 */
export function placeNodes(map: NetMap, p: Place): Map<string, { x: number; y: number }> {
  const { width: W, height: H, padX, padY, bottom } = p;
  const inner = (x: number, y: number) => ({ x: clamp(x, padX, W - padX), y: clamp(y, padY, H - padY - bottom) });
  const type = new Map(map.nodes.map((x) => [x.id, x.type]));
  const backboneType = (id: string) => type.get(id) === "Coordinator" || type.get(id) === "Router";
  const parent = new Map<string, { id: string; q: number }>();
  if (map.nodes.length > 30) {
    for (const l of map.links) {
      for (const [leaf, up] of [[l.a, l.b], [l.b, l.a]] as const) {
        if (backboneType(leaf) || !backboneType(up)) continue;
        const q = Math.max(0, ...l.lqi.split("/").map(Number).filter(Number.isFinite));
        const cur = parent.get(leaf);
        if (!cur || q > cur.q) parent.set(leaf, { id: up, q });
      }
    }
  }
  const core = map.nodes.filter((x) => !parent.has(x.id));
  const coreIds = new Set(core.map((x) => x.id));
  const coord = core.find((x) => x.type === "Coordinator");
  const cw = W - 2 * padX + 20, ch = H - 2 * padY - bottom + 20;
  const pos = forceLayout(
    { nodes: core.map((x) => ({ id: x.id, ...(x === coord ? { fixed: { x: cw / 2, y: ch / 2 } } : {}) })), links: map.links.filter((l) => coreIds.has(l.a) && coreIds.has(l.b)).map((l) => ({ source: l.a, target: l.b })) },
    { width: cw, height: ch, padding: 10, iterations: core.length > 100 ? 60 : core.length > 50 ? 120 : 200 },
  );
  const out = new Map(pos.map((q) => [q.id, inner(q.x - 10 + padX, q.y - 10 + padY)]));
  // Leaves: a ring around the parent, the gap facing the middle of the map.
  const kids = new Map<string, string[]>();
  for (const [leaf, up] of parent) kids.set(up.id, [...(kids.get(up.id) ?? []), leaf]);
  for (const [up, list] of kids) {
    const c = out.get(up);
    if (!c) continue;
    const away = Math.atan2(c.y - H / 2, c.x - W / 2);
    const ring = p.ring * (list.length > 8 ? 1.4 : 1);
    const spread = list.length > 5 ? 2 * Math.PI : Math.PI * 1.2;
    list.sort().forEach((leaf, i) => {
      const t = (Math.hypot(c.x - W / 2, c.y - H / 2) < 1 ? 0 : away) - spread / 2 + (spread * (i + 0.5)) / list.length;
      out.set(leaf, inner(c.x + ring * Math.cos(t), c.y + ring * Math.sin(t)));
    });
  }
  spreadLabels(map, out, p, inner);
  return out;
}

/**
 * Pushes apart devices whose dot-plus-name boxes overlap (a few relaxation rounds, kept inside the frame), so
 * neighbours placed close together by the layout stay readable. Only for maps whose names are all shown.
 */
function spreadLabels(map: NetMap, out: Map<string, { x: number; y: number }>, p: Place, inner: (x: number, y: number) => { x: number; y: number }) {
  if (map.nodes.length > 40) return;
  const fs = p.fontSize ?? 12, node = p.node ?? 16;
  const box = map.nodes.map((n) => ({ id: n.id, w: Math.min(18, n.name.length) * fs * 0.7 + 18, h: node + fs * 1.4 + 4 }));
  for (let round = 0; round < 60; round++) {
    let moved = false;
    for (let i = 0; i < box.length; i++) {
      for (let j = i + 1; j < box.length; j++) {
        const a = out.get(box[i]!.id), b = out.get(box[j]!.id);
        if (!a || !b) continue;
        const ox = (box[i]!.w + box[j]!.w) / 2 - Math.abs(a.x - b.x), oy = (box[i]!.h + box[j]!.h) / 2 - Math.abs(a.y - b.y);
        if (ox <= 0 || oy <= 0) continue;
        moved = true;
        // Separate along the cheaper axis; ties (same spot) go sideways by index.
        const horiz = ox / box[i]!.w < oy / box[i]!.h;
        const sx = a.x === b.x ? (i < j ? -1 : 1) : Math.sign(a.x - b.x), sy = a.y === b.y ? -1 : Math.sign(a.y - b.y);
        const d = (horiz ? ox : oy) / 2 + 0.5;
        const na = inner(a.x + (horiz ? sx * d : 0), a.y + (horiz ? 0 : sy * d)), nb = inner(b.x - (horiz ? sx * d : 0), b.y - (horiz ? 0 : sy * d));
        if (map.nodes[i]!.type !== "Coordinator") out.set(box[i]!.id, na);
        if (map.nodes[j]!.type !== "Coordinator") out.set(box[j]!.id, nb);
      }
    }
    if (!moved) break;
  }
}

