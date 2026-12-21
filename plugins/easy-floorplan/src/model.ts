// Plan parsing, colours, geometry and entity state rules. No React here.
import type { HassEntity } from "@homatic/sdk";

export type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() !== "" ? v.trim() : typeof v === "number" ? String(v) : undefined);
export const num = (v: unknown): number | undefined => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.trim().replace(/px$/, "")) : NaN;
  return Number.isFinite(n) ? n : undefined;
};
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const list = (v: unknown): Obj[] => (Array.isArray(v) ? v.filter(isObj) : []);

export interface Pt { x: number; y: number }

// ---------- colours ----------

const NAMED: Record<string, string> = {
  black: "#000000", white: "#ffffff", red: "#f44336", green: "#4caf50", blue: "#2196f3", yellow: "#ffeb3b", orange: "#ff9800",
  purple: "#9c27b0", pink: "#e91e63", cyan: "#00bcd4", teal: "#009688", lime: "#cddc39", amber: "#ffc107", brown: "#795548",
  gray: "#9e9e9e", grey: "#9e9e9e", indigo: "#3f51b5", gold: "#ffd700", navy: "#000080", silver: "#c0c0c0", transparent: "#00000000",
};
const THEME: Record<string, string> = {
  "primary-color": "accent", "accent-color": "accent", "state-active-color": "accent", "error-color": "error", "warning-color": "warning",
  "success-color": "success", "primary-text-color": "primary", "secondary-text-color": "secondary", "disabled-text-color": "off",
};
const hex2 = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");

/** A CSS colour → `#rrggbb[aa]` or a theme token; `palette` resolves `var(--fp-color-<name>)`. */
export function colorOf(v: unknown, palette: Record<string, string> = {}): string | undefined {
  const s = str(v)?.toLowerCase();
  if (!s) return undefined;
  if (/^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(s)) return s;
  if (/^#[0-9a-f]{3}$/.test(s)) return "#" + [...s.slice(1)].map((c) => c + c).join("");
  if (NAMED[s]) return NAMED[s];
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/.exec(s);
  if (rgb) {
    const a = rgb[4] === undefined ? 1 : rgb[4].endsWith("%") ? Number(rgb[4].slice(0, -1)) / 100 : Number(rgb[4]);
    return `#${hex2(+rgb[1]!)}${hex2(+rgb[2]!)}${hex2(+rgb[3]!)}${a >= 1 ? "" : hex2(a * 255)}`;
  }
  const v2 = /^var\(\s*--([a-z0-9-]+)\s*(?:,\s*(.+))?\)$/.exec(s);
  if (v2) {
    const name = v2[1]!;
    if (name.startsWith("fp-color-") && palette[name.slice(9)]) return palette[name.slice(9)];
    return THEME[name] ?? (v2[2] ? colorOf(v2[2], palette) : undefined);
  }
  return undefined;
}

/** `palette: [{ name, color }]` → `name` (lowercased, letters and digits) → colour. */
export function paletteOf(v: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  for (const p of list(v)) {
    const name = str(p.name)?.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const c = colorOf(p.color);
    if (name && c) out[name] = c;
  }
  return out;
}

// ---------- entity state ----------

const OFFLINE = new Set(["unavailable", "unknown"]);
export const offline = (e: HassEntity | undefined) => !e || OFFLINE.has(e.state);

/** Whether an entity reads as open (openings): contacts on, covers open/partly open, unlocked locks. */
export function openFraction(e: HassEntity | undefined, invert = false): number {
  if (!e || OFFLINE.has(e.state)) return 0;
  let f = 0;
  const d = e.entity_id.split(".")[0];
  if (d === "cover") {
    const pos = num(e.attributes.current_position);
    f = pos !== undefined ? pos / 100 : e.state === "open" || e.state === "opening" ? 1 : 0;
  } else if (d === "lock") f = e.state === "unlocked" || e.state === "open" ? 1 : 0;
  else f = e.state === "on" || e.state === "open" || e.state === "tilted" ? 1 : 0;
  return invert ? 1 - f : f;
}

export interface StateRule { above?: number; below?: number; state?: string; color?: string; icon?: string }

/** The first `stateColor` rule that matches (exact state, or numeric value above / below), a bare rule last. */
export function ruleFor(rules: unknown, e: HassEntity | undefined, value: unknown): StateRule | undefined {
  if (!Array.isArray(rules) || !e || OFFLINE.has(e.state)) return undefined;
  const n = num(value);
  for (const r of rules) {
    if (!isObj(r)) continue;
    const st = r.state === undefined ? undefined : String(r.state);
    const above = num(r.above), below = num(r.below);
    const ok = (st === undefined || st === String(value)) && (above === undefined || (n !== undefined && n > above)) && (below === undefined || (n !== undefined && n < below));
    if (ok) return { above, below, state: st, color: str(r.color), icon: str(r.icon) };
  }
  return undefined;
}

/** HA-style display of a state or attribute with its unit. */
export function display(e: HassEntity | undefined, attribute?: string): string {
  if (!e || OFFLINE.has(e.state)) return "—";
  const v = attribute ? e.attributes[attribute] : e.state;
  if (v === undefined || v === null) return "—";
  const unit = !attribute ? str(e.attributes.unit_of_measurement) : undefined;
  const n = num(v);
  const text = n !== undefined && typeof v !== "boolean" && !Number.isInteger(n) ? String(Math.round(n * 10) / 10) : String(v);
  return unit ? `${text} ${unit}` : text;
}

export const name = (e: HassEntity | undefined, id: string) => str(e?.attributes.friendly_name) ?? id.split(".")[1]?.replace(/_/g, " ") ?? id;

const TOGGLE = new Set(["light", "switch", "fan", "input_boolean"]);
export const toggles = (id: string | undefined) => !!id && TOGGLE.has(id.split(".")[0]!);

// ---------- plan ----------

export interface Floor { id: string; name: string; short?: string; color?: string; image?: string; imageFit?: string; imageOpacity?: number; walls: Obj[]; openings: Obj[]; items: Obj[]; texts: Obj[]; furniture: Obj[]; trackers: Obj[]; areas: Obj[] }

const KINDS = ["walls", "openings", "items", "texts", "furniture", "trackers", "areas"] as const;

/** Floors: `floors[]` each with its own lists; top-level lists belong to the first floor (or are the only one). */
export function floorsOf(config: Obj): Floor[] {
  const top = Object.fromEntries(KINDS.map((k) => [k, list(config[k])])) as Record<(typeof KINDS)[number], Obj[]>;
  const fl = list(config.floors);
  if (!fl.length) return [{ id: "main", name: "", ...top }];
  return fl.map((f, i) => ({
    id: str(f.id) ?? `floor${i + 1}`, name: str(f.name) ?? `${i + 1}`, short: str(f.short), color: str(f.color),
    image: str(f.image), imageFit: str(f.imageFit), imageOpacity: num(f.imageOpacity),
    ...(Object.fromEntries(KINDS.map((k) => [k, [...(i === 0 ? top[k] : []), ...list(f[k])]])) as Record<(typeof KINDS)[number], Obj[]>),
  }));
}

/** Index of the floor `goToFloor` leads to from `current`. */
export function floorTarget(go: unknown, current: number, floors: Floor[], defaultFloor: unknown): number | undefined {
  const n = floors.length;
  if (go === "up") return current + 1 < n ? current + 1 : undefined;
  if (go === "down") return current > 0 ? current - 1 : undefined;
  if (go === "top") return n - 1;
  if (go === "bottom") return 0;
  if (go === "main") { const i = floors.findIndex((f) => f.id === str(defaultFloor)); return i >= 0 ? i : 0; }
  if (isObj(go) && str(go.floor)) { const i = floors.findIndex((f) => f.id === str(go.floor)); return i >= 0 ? i : undefined; }
  return undefined;
}

export const pt = (o: Obj): Pt | undefined => { const x = num(o.x), y = num(o.y); return x !== undefined && y !== undefined ? { x, y } : undefined; };
export const ptsOf = (v: unknown): Pt[] => (Array.isArray(v) ? v.flatMap((p) => (isObj(p) ? pt(p) ?? [] : Array.isArray(p) && num(p[0]) !== undefined && num(p[1]) !== undefined ? [{ x: num(p[0])!, y: num(p[1])! }] : [])) : []);

export function inPolygon(p: Pt, poly: readonly Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!, b = poly[j]!;
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
export const centroid = (poly: readonly Pt[]): Pt => {
  const xs = poly.map((p) => p.x), ys = poly.map((p) => p.y);
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
};
/** A rectangle centred at (x, y), `w` × `h`, turned by `angle` degrees. */
export function rectPoly(x: number, y: number, w: number, h: number, angle = 0): Pt[] {
  const a = (angle * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([dx, dy]) => ({ x: x + dx! * c - dy! * s, y: y + dx! * s + dy! * c }));
}

/** Rotation of the whole plan by quarter turns: canvas point → turned canvas point, and the turned size. */
export function rotator(deg: number, W: number, H: number): { f: (p: Pt) => Pt; w: number; h: number; deg: number } {
  const r = ((Math.round(deg / 90) % 4) + 4) % 4;
  if (r === 1) return { f: (p) => ({ x: H - p.y, y: p.x }), w: H, h: W, deg: 90 };
  if (r === 2) return { f: (p) => ({ x: W - p.x, y: H - p.y }), w: W, h: H, deg: 180 };
  if (r === 3) return { f: (p) => ({ x: p.y, y: W - p.x }), w: H, h: W, deg: 270 };
  return { f: (p) => p, w: W, h: H, deg: 0 };
}

const r1 = (v: number) => Math.round(v * 10) / 10;
export const lineD = (segs: readonly (readonly [Pt, Pt])[]) => segs.map(([a, b]) => `M${r1(a.x)} ${r1(a.y)}L${r1(b.x)} ${r1(b.y)}`).join("");
export const polyD = (polys: readonly (readonly Pt[])[]) => polys.filter((p) => p.length > 1).map((p) => p.map((q, i) => `${i ? "L" : "M"}${r1(q.x)} ${r1(q.y)}`).join("") + "Z").join("");
export const arcD = (c: Pt, r: number, from: number, to: number) => {
  const a = { x: c.x + r * Math.cos(from), y: c.y + r * Math.sin(from) }, b = { x: c.x + r * Math.cos(to), y: c.y + r * Math.sin(to) };
  const large = Math.abs(to - from) > Math.PI ? 1 : 0, sweep = to > from ? 1 : 0;
  return `M${r1(a.x)} ${r1(a.y)}A${r1(r)} ${r1(r)} 0 ${large} ${sweep} ${r1(b.x)} ${r1(b.y)}`;
};

/** Soft tints for `roomTints: auto`, different for neighbours in list order. */
export const TINTS = ["#ef9a9a", "#90caf9", "#a5d6a7", "#ffe082", "#ce93d8", "#80cbc4", "#ffab91", "#b0bec5"];
