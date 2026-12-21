// Flex table logic: data selectors, formatters, sorting, footers and cell references. Pure functions.
import type { HassEntity } from "@homatic/sdk";

export type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v !== "" ? v : undefined);
export const num = (v: unknown, d: number): number => { const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN; return Number.isFinite(n) ? n : d; };
export const bool = (v: unknown, d: boolean): boolean => (typeof v === "boolean" ? v : d);

export interface Ctx { area: (id: string) => string | undefined; floor: (id: string) => string | undefined }
export type Cell = unknown;

const walk = (obj: unknown, path: string): unknown => {
  let cur: unknown = obj;
  for (const p of path.split(".")) {
    if (cur === null || cur === undefined) return undefined;
    if (Array.isArray(cur)) cur = cur[Number(p)];
    else if (isObj(cur)) cur = cur[p];
    else return undefined;
  }
  return cur;
};

/** One selector on an entity: `name`, `object_id`, `icon`, `_state`, an entity field, an attribute (dotted), `area`, `floor`, `platform`. */
export const select = (e: HassEntity, sel: string, c: Ctx): Cell => {
  const s = sel.trim();
  if (s === "name") return e.attributes.friendly_name ?? e.entity_id;
  if (s === "object_id") return e.entity_id.split(".").slice(1).join(".");
  if (s === "icon") return e.attributes.icon;
  if (s === "_state") return e.attributes.state;
  const first = s.split(".")[0];
  if (first in e.attributes) return walk(e.attributes, s);
  if (s in e) return (e as unknown as Obj)[s];
  if (first in e && first !== "attributes") return walk(e, s);
  if (s === "area") return c.area(e.entity_id);
  if (s === "floor") return c.floor(e.entity_id);
  if (s === "platform") return e.entity_id.split(".")[0];
  if (s === "attributes") return e.attributes;
  return undefined;
};
export const selectStatic = (row: Obj, sel: string): Cell => walk(row, sel.trim());

export interface Col { index: number; cfg: Obj; id: string; name: string; hidden: boolean; align: "leading" | "center" | "trailing" }
export const columnsOf = (v: unknown): Col[] =>
  (Array.isArray(v) ? v : []).filter(isObj).map((cfg, index) => {
    const data = str(cfg.data) ?? "";
    return { index, cfg, id: str(cfg.id) ?? str(cfg.name) ?? data, name: str(cfg.name) ?? (cfg.name === undefined ? data : ""), hidden: bool(cfg.hidden, false), align: cfg.align === "center" ? "center" : cfg.align === "right" ? "trailing" : "leading" };
  });

const ago = (ms: number): { v: number; neg: boolean } => ({ v: Math.abs(ms), neg: ms < 0 });
const UNITS: [string, number][] = [["week", 604_800_000], ["day", 86_400_000], ["hour", 3_600_000], ["minute", 60_000], ["second", 1000]];
const plural = (n: number, u: string) => `${n} ${u}${n === 1 ? "" : "s"}`;
const dur = (sec: number, days: boolean): string => {
  const s = Math.floor(sec % 60), m = Math.floor(sec / 60) % 60, h = Math.floor(sec / 3600) % (days ? 24 : 1e9), d = days ? Math.floor(sec / 86_400) : 0;
  const p2 = (n: number) => String(n).padStart(2, "0");
  if (days && d > 0) return `${d}d ${p2(h)}:${p2(m)}:${p2(s)}`;
  if (h > 0) return `${h}:${p2(m)}:${p2(s)}`;
  return `${m}:${p2(s)}`;
};
const connections = (v: unknown, pick: (k: string) => boolean, label: (k: string) => string): string => (Array.isArray(v) ? v.filter((x): x is [string, string] => Array.isArray(x) && x.length >= 2).filter(([k]) => pick(String(k))).map(([k, x]) => label(String(k)) + String(x)).join("\n") : "");

/** The predefined `fmt` formatters. */
export const format = (name: string, x: unknown, now: number): unknown => {
  switch (name) {
    case "full_datetime": { const t = Date.parse(String(x)); return Number.isNaN(t) ? x : t; }
    case "hours_passed": { const t = Date.parse(String(x)); return Number.isNaN(t) ? x : Math.round(((now - t) / 3_600_000) * 100) / 100; }
    case "hours_mins_passed": { const t = Date.parse(String(x)); if (Number.isNaN(t)) return x; const m = Math.floor((now - t) / 60_000); return `${Math.floor(m / 60)} hours ${m % 60} minutes`; }
    case "time_passed": {
      const t = Date.parse(String(x)); if (Number.isNaN(t)) return x;
      const { v, neg } = ago(now - t); let left = v; const parts: string[] = [];
      for (const [u, ms] of UNITS) { const n = Math.floor(left / ms); if (n > 0 && parts.length < 2) parts.push(plural(n, u)); left -= n * ms; }
      return `${neg ? "-" : ""}${parts.join(" ") || "0 seconds"}`;
    }
    case "number": { const n = parseFloat(String(x)); return Number.isNaN(n) ? x : n; }
    case "duration": { const n = Number(x); return Number.isFinite(n) ? dur(n, false) : x; }
    case "duration_h": { const n = Number(x); return Number.isFinite(n) ? dur(n, true) : x; }
    case "device_connections": return connections(x, () => true, (k) => `${k.toUpperCase()}: `);
    case "device_connections_bt": return connections(x, (k) => k === "bluetooth", () => "");
    case "device_connections_mac": return connections(x, (k) => k === "mac", () => "");
    case "device_identifiers": return connections(x, () => true, (k) => `${k}: `);
    default: return x;
  }
};

export const text = (v: unknown): string => (v === undefined || v === null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v));

export interface Source { entity?: HassEntity; stat?: Obj; id: string }
export interface Row { cells: Cell[]; raw: Cell[]; src: Source; ok: boolean[] }

/** A row (or several, when a selector yields a list) for a source: one cell per column. */
export const rowsFor = (src: Source, cols: Col[], ctx: Ctx, opts: { autoFormat: boolean; now: number }): Row[] => {
  const per = cols.map((col) => {
    const sels = String(col.cfg.data ?? "").split(",").filter((x) => x.trim() !== "");
    return sels.map((s) => (src.entity ? select(src.entity, s, ctx) : selectStatic(src.stat ?? {}, s)));
  });
  const length = Math.max(1, ...per.flat().map((v) => (Array.isArray(v) ? v.length : 1)));
  const rows: Row[] = [];
  for (let i = 0; i < length; i++) {
    const cells: Cell[] = [], raw: Cell[] = [], ok: boolean[] = [];
    cols.forEach((col, ci) => {
      const picked = per[ci].map((v) => (Array.isArray(v) ? v[i] : i === 0 || length === 1 ? v : v));
      const has = picked.length > 0 && picked.some((v) => v !== undefined && v !== null);
      ok.push(has);
      let value: Cell = picked.length > 1 ? picked.map((v) => text(v)).join(str(col.cfg.multi_delimiter) ?? " ") : picked[0];
      raw.push(value);
      if (opts.autoFormat && !bool(col.cfg.no_auto_format, false) && src.entity && picked.length === 1 && typeof value !== "object") {
        const unit = src.entity.attributes.unit_of_measurement;
        const sel = String(col.cfg.data ?? "").trim();
        if (sel === "state" && typeof unit === "string" && value !== undefined && value !== "") value = `${value} ${unit}`;
      }
      if (str(col.cfg.fmt)) value = format(String(col.cfg.fmt), value, opts.now);
      cells.push(value);
    });
    rows.push({ cells, raw, src, ok });
  }
  return rows;
};

export const sortRows = (rows: Row[], cols: Col[], key: string | undefined, dir: 1 | -1): Row[] => {
  if (!key) return rows;
  const ci = cols.findIndex((c) => c.id === key);
  if (ci < 0) return rows;
  const useRaw = bool(cols[ci].cfg.sort_unmodified, false);
  const val = (r: Row) => (useRaw ? r.raw[ci] : r.cells[ci]);
  return [...rows].sort((a, b) => {
    const x = val(a), y = val(b);
    const nx = typeof x === "number" ? x : Number(x), ny = typeof y === "number" ? y : Number(y);
    const both = x !== "" && y !== "" && !Number.isNaN(nx) && !Number.isNaN(ny) && x !== undefined && y !== undefined;
    const c = both ? nx - ny : text(x).localeCompare(text(y), undefined, { numeric: true });
    return c * dir;
  });
};

export const parseSort = (v: unknown): { key: string; dir: 1 | -1 } | undefined => {
  const s = str(v);
  if (!s) return undefined;
  if (s.endsWith("-")) return { key: s.slice(0, -1), dir: -1 };
  if (s.endsWith("+")) return { key: s.slice(0, -1), dir: 1 };
  return { key: s, dir: 1 };
};

export const footer = (col: Col, rows: Row[], ci: number): string | undefined => {
  const type = str(col.cfg.footer_type);
  if (!type) return undefined;
  if (type === "text") return str(col.cfg.footer_text) ?? "";
  const vals = rows.map((r) => (bool(col.cfg.sort_unmodified, false) ? r.raw[ci] : r.cells[ci])).map((v) => parseFloat(text(v))).filter((n) => !Number.isNaN(n));
  if (type === "count") return String(rows.length);
  if (!vals.length) return "";
  const n = type === "sum" ? vals.reduce((a, b) => a + b, 0) : type === "average" ? vals.reduce((a, b) => a + b, 0) / vals.length : type === "max" ? Math.max(...vals) : type === "min" ? Math.min(...vals) : NaN;
  return Number.isNaN(n) ? "" : String(Math.round(n * 100) / 100);
};

/** `cell[n]` and `col[n]` references inside the strings of an action config. */
export const substitute = <T,>(v: T, row: Row, visible: number[]): T => {
  const sub = (s: string) => s.replace(/\b(cell|col)\[(\d+)\]/g, (_m, kind: string, n: string) => {
    const idx = kind === "col" ? Number(n) : visible[Number(n)];
    return idx === undefined ? "" : text(row.raw[idx] ?? row.cells[idx]);
  });
  const go = (x: unknown): unknown => (typeof x === "string" ? sub(x) : Array.isArray(x) ? x.map(go) : isObj(x) ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, go(y)])) : x);
  return go(v) as T;
};
