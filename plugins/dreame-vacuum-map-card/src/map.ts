// Map geometry: calibration (vacuum ↔ map image pixels), rooms, polygons and Path strings. No React.

export type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() !== "" ? v.trim() : typeof v === "number" ? String(v) : undefined);
export const num = (v: unknown): number | undefined => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.trim().replace(/px$/, "")) : NaN;
  return Number.isFinite(n) ? n : undefined;
};
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export interface Pt { x: number; y: number }
export interface CalPoint { vacuum: Pt; map: Pt }

const pt = (v: unknown): Pt | undefined => {
  if (Array.isArray(v) && v.length >= 2) { const x = num(v[0]), y = num(v[1]); return x !== undefined && y !== undefined ? { x, y } : undefined; }
  if (!isObj(v)) return undefined;
  const x = num(v.x), y = num(v.y);
  return x !== undefined && y !== undefined ? { x, y } : undefined;
};

/** `[{ vacuum: {x, y}, map: {x, y} }]` (3 or 4 points), as in the camera attribute or the card config. */
export function calibrationPoints(v: unknown): CalPoint[] {
  let list = v;
  if (typeof list === "string") { try { list = JSON.parse(list); } catch { return []; } }
  if (!Array.isArray(list)) return [];
  return list.flatMap((c) => {
    if (!isObj(c)) return [];
    const vacuum = pt(c.vacuum), map = pt(c.map);
    return vacuum && map ? [{ vacuum, map }] : [];
  }).slice(0, 8);
}

export interface Calibration { toMap(p: Pt): Pt; toVacuum(p: Pt): Pt }

/** Solves a 3×3 system (Cramer's rule); undefined when singular. */
function solve3(m: number[][], b: number[]): number[] | undefined {
  const det = (a: number[][]) => a[0]![0]! * (a[1]![1]! * a[2]![2]! - a[1]![2]! * a[2]![1]!) - a[0]![1]! * (a[1]![0]! * a[2]![2]! - a[1]![2]! * a[2]![0]!) + a[0]![2]! * (a[1]![0]! * a[2]![1]! - a[1]![1]! * a[2]![0]!);
  const d = det(m);
  // The normal matrix is positive semi-definite, so |det| ≤ the product of its diagonal (Hadamard).
  const bound = Math.abs(m[0]![0]! * m[1]![1]! * m[2]![2]!);
  if (!Number.isFinite(d) || bound === 0 || Math.abs(d) < 1e-9 * bound) return undefined;
  return [0, 1, 2].map((c) => det(m.map((row, i) => row.map((v, j) => (j === c ? b[i]! : v)))) / d);
}

/** An affine fit (least squares for 4+ points, exact for 3), on centred coordinates for a well-conditioned system. */
function affine(src: Pt[], dst: Pt[]): [number, number, number, number, number, number] | undefined {
  const cx = src.reduce((s, p) => s + p.x, 0) / src.length, cy = src.reduce((s, p) => s + p.y, 0) / src.length;
  const m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], bx = [0, 0, 0], by = [0, 0, 0];
  src.forEach((p, i) => {
    const v = [p.x - cx, p.y - cy, 1];
    for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) m[r]![c]! += v[r]! * v[c]!; bx[r]! += v[r]! * dst[i]!.x; by[r]! += v[r]! * dst[i]!.y; }
  });
  const a = solve3(m, bx), b = solve3(m, by);
  if (!a || !b) return undefined;
  // Back from centred coordinates: f(x) = a0 (x - cx) + a1 (y - cy) + a2.
  return [a[0]!, a[1]!, a[2]! - a[0]! * cx - a[1]! * cy, b[0]!, b[1]!, b[2]! - b[0]! * cx - b[1]! * cy];
}

export function calibrate(points: CalPoint[]): Calibration | undefined {
  if (points.length < 3) return undefined;
  const f = affine(points.map((p) => p.vacuum), points.map((p) => p.map));
  const g = affine(points.map((p) => p.map), points.map((p) => p.vacuum));
  if (!f || !g) return undefined;
  return {
    toMap: (p) => ({ x: f[0] * p.x + f[1] * p.y + f[2], y: f[3] * p.x + f[4] * p.y + f[5] }),
    toVacuum: (p) => ({ x: g[0] * p.x + g[1] * p.y + g[2], y: g[3] * p.x + g[4] * p.y + g[5] }),
  };
}

/** The identity: map pixels are vacuum coordinates. */
export const IDENTITY: Calibration = { toMap: (p) => p, toVacuum: (p) => p };

export interface Room { id: string; name?: string; x0?: number; y0?: number; x1?: number; y1?: number; x?: number; y?: number; icon?: string }

/** Rooms from `{ id: {...} }`, `[{ id, ... }]` or Dreame's `{ "Map name": [...] }`, as the profile returns them. */
export function roomList(v: unknown): Room[] {
  const out: Room[] = [];
  const add = (key: string, r: unknown) => {
    if (Array.isArray(r)) { r.forEach((x) => add(str(isObj(x) ? x.id ?? x.room_id : undefined) ?? "", x)); return; }
    const o = isObj(r) ? r : typeof r === "string" ? { name: r } : undefined;
    if (!o) return;
    const id = str(o.id) ?? str(o.room_id) ?? key;
    if (!id) return;
    const room: Room = { id, name: str(o.name), icon: str(o.icon) };
    for (const k of ["x0", "y0", "x1", "y1", "x", "y"] as const) { const n = num(o[k]); if (n !== undefined) room[k] = n; }
    out.push(room);
  };
  if (Array.isArray(v)) v.forEach((r) => add(str(isObj(r) ? r.id ?? r.room_id : undefined) ?? "", r));
  else if (isObj(v)) for (const [k, r] of Object.entries(v)) add(k, r);
  const seen = new Set<string>();
  return out.filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true))).slice(0, 64);
}

export const hasBox = (r: Room) => r.x0 !== undefined && r.y0 !== undefined && r.x1 !== undefined && r.y1 !== undefined;

/** A room's rectangle (vacuum coordinates) as four corners. */
export const roomCorners = (r: Room): Pt[] => [{ x: r.x0!, y: r.y0! }, { x: r.x1!, y: r.y0! }, { x: r.x1!, y: r.y1! }, { x: r.x0!, y: r.y1! }];

export function inPolygon(p: Pt, poly: readonly Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!, b = poly[j]!;
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

export const centroid = (poly: readonly Pt[]): Pt => ({ x: poly.reduce((s, p) => s + p.x, 0) / poly.length, y: poly.reduce((s, p) => s + p.y, 0) / poly.length });

const r1 = (v: number) => Math.round(v * 10) / 10;
/** Closed polygons as one Path `d` (display points), cut before 8 KB. */
export function polygonsPath(polys: readonly (readonly Pt[])[], max = 8000): string {
  let d = "";
  for (const poly of polys) {
    if (poly.length < 2) continue;
    const part = poly.map((p, i) => `${i ? "L" : "M"}${r1(p.x)} ${r1(p.y)}`).join("") + "Z";
    if (d.length + part.length > max) break;
    d += part;
  }
  return d;
}

/** A zone `[x1, y1, x2, y2]` (vacuum, rounded, ordered) from two vacuum points. */
export const zoneOf = (a: Pt, b: Pt): [number, number, number, number] =>
  [Math.round(Math.min(a.x, b.x)), Math.round(Math.min(a.y, b.y)), Math.round(Math.max(a.x, b.x)), Math.round(Math.max(a.y, b.y))];
