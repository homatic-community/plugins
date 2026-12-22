// Config-level reuse in the original card: card templates (`[[variable]]`), `constants` with `ref()` and `calc()`,
// `same_as` (with deltas and replacements) and groups. All of it runs once on the config, no JavaScript is evaluated.
import type { JSONValue } from "@homatic/sdk";
import { isObj, numOf, type Obj } from "./model.ts";

type V = JSONValue;
const clone = <T extends V>(v: T): T => JSON.parse(JSON.stringify(v ?? null)) as T;

/** Maps are merged, everything else (lists, scalars) is replaced. */
export function deepMerge(base: V, over: V): V {
  if (isObj(base) && isObj(over)) {
    const out: Obj = { ...base };
    for (const [k, v] of Object.entries(over)) out[k] = k in base ? deepMerge(base[k]!, v) : clone(v);
    return out;
  }
  return clone(over);
}

// ---- card templates ----------------------------------------------------------------------------------------

function fill(node: V, vars: Obj): V {
  if (typeof node === "string") {
    const m = /^\[\[([A-Za-z0-9_]+)\]\]$/.exec(node.trim());
    if (m) return m[1]! in vars ? clone(vars[m[1]!]!) : node;
    return node.replace(/\[\[([A-Za-z0-9_]+)\]\]/g, (all, k: string) => (k in vars ? String(vars[k]) : all));
  }
  if (Array.isArray(node)) return node.map((x) => fill(x, vars));
  if (isObj(node)) { const o: Obj = {}; for (const [k, v] of Object.entries(node)) o[k] = fill(v, vars); return o; }
  return node;
}
const listToMap = (l: V | undefined): Obj => {
  const out: Obj = {};
  if (Array.isArray(l)) for (const x of l) if (isObj(x)) Object.assign(out, x);
  else if (isObj(l)) Object.assign(out, l);
  return out;
};

/** Applies `template:` (a name or `{ name, variables }`) from `fhs_user_templates.templates`. */
export function applyTemplate(config: Obj): Obj {
  const t = config.template;
  const name = typeof t === "string" ? t : isObj(t) && typeof t.name === "string" ? t.name : undefined;
  if (!name) return config;
  const store = isObj(config.fhs_user_templates) && isObj(config.fhs_user_templates.templates) ? config.fhs_user_templates.templates : {};
  const def = store[name];
  if (!isObj(def) || !isObj(def.card)) return config;
  const defaults = isObj(def.template) ? listToMap(def.template.defaults) : {};
  const vars: Obj = { ...defaults, ...(isObj(t) ? listToMap(t.variables) : {}) };
  const rest: Obj = { ...config };
  delete rest.template; delete rest.fhs_user_templates;
  const body = fill(def.card, vars);
  return deepMerge(body, rest) as Obj;
}

// ---- constants, ref() and calc() --------------------------------------------------------------------------

function lookup(constants: Obj, path: string): V | undefined {
  let n: V | undefined = constants;
  for (const p of path.split(".")) { if (!isObj(n) || !(p in n)) return undefined; n = n[p]; }
  return n;
}

const FUNCS: Record<string, (...a: number[]) => number> = { sin: Math.sin, cos: Math.cos, tan: Math.tan, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil, min: Math.min, max: Math.max, sqrt: Math.sqrt };

/** Evaluates `+ - * / **`, parentheses, the functions of the original and numeric constants. Returns undefined when it is not a finite number. */
export function calc(expr: string, constants: Obj): number | undefined {
  const tokens = expr.match(/\*\*|[A-Za-z_][A-Za-z0-9_.]*|\d*\.?\d+(?:e[-+]?\d+)?|[-+*/(),]/gi);
  if (!tokens || tokens.join("").length < expr.replace(/\s+/g, "").length) return undefined;
  let i = 0;
  const peek = () => tokens[i];
  const fail = (): never => { throw new Error("calc"); };
  function primary(): number {
    const t = tokens![i++];
    if (t === undefined) return fail();
    if (t === "(") { const v = sum(); if (tokens![i++] !== ")") fail(); return v; }
    if (t === "-") return -power();
    if (t === "+") return power();
    if (/^\d|^\./.test(t)) return Number(t);
    if (t === "PI") return Math.PI;
    if (peek() === "(") {
      i++;
      const args: number[] = [];
      if (peek() !== ")") { args.push(sum()); while (peek() === ",") { i++; args.push(sum()); } }
      if (tokens![i++] !== ")") fail();
      const f = FUNCS[t];
      return f ? f(...args) : fail();
    }
    const c = lookup(constants, t);
    const n = numOf(c);
    return n === undefined ? fail() : n;
  }
  function power(): number { const b = primary(); if (peek() === "**") { i++; return b ** power(); } return b; }
  function product(): number { let v = power(); while (peek() === "*" || peek() === "/") { const op = tokens![i++]; const r = power(); v = op === "*" ? v * r : v / r; } return v; }
  function sum(): number { let v = product(); while (peek() === "+" || peek() === "-") { const op = tokens![i++]; const r = product(); v = op === "+" ? v + r : v - r; } return v; }
  try { const v = sum(); return i === tokens.length && Number.isFinite(v) ? v : undefined; } catch { return undefined; }
}

export function resolveRefs(config: Obj): Obj {
  const constants: Obj = isObj(config.constants) ? { ...config.constants } : {};
  const sub = (node: V, depth: number): V => {
    if (typeof node === "string") {
      const t = node.trim();
      let m = /^ref\(\s*([A-Za-z_][A-Za-z0-9_.-]*)\s*\)$/.exec(t);
      if (m) { const v = lookup(constants, m[1]!); return v === undefined || depth > 8 ? node : sub(clone(v), depth + 1); }
      m = /^calc\((.*)\)$/s.exec(t);
      if (m) { const v = calc(m[1]!, constants); return v === undefined ? node : v; }
      return node;
    }
    if (Array.isArray(node)) return node.map((x) => sub(x, depth));
    if (isObj(node)) { const o: Obj = {}; for (const [k, v] of Object.entries(node)) o[k] = sub(v, depth); return o; }
    return node;
  };
  // Constants may use earlier constants.
  for (const [k, v] of Object.entries(constants)) constants[k] = sub(v, 0);
  const out: Obj = {};
  for (const [k, v] of Object.entries(config)) if (k !== "constants") out[k] = sub(v, 0);
  return out;
}

// ---- same_as ---------------------------------------------------------------------------------------------

export const SECTIONS = ["groups", "arcs", "rectangles", "polygons", "circles", "horseshoes", "lines", "icons", "sparklines", "areas", "names", "states", "texts", "controls"] as const;

function deletePath(o: Obj, path: string) {
  const parts = path.split(".");
  let n: V | undefined = o;
  for (const p of parts.slice(0, -1)) { if (!isObj(n)) return; n = n[p]; }
  if (isObj(n)) delete n[parts[parts.length - 1]!];
}

export function resolveSameAs(layout: Obj): Obj {
  const out: Obj = { ...layout };
  for (const sec of SECTIONS) {
    const list = layout[sec];
    if (!Array.isArray(list)) continue;
    const done = new Map<string, Obj>();
    out[sec] = list.map((raw, idx) => {
      if (!isObj(raw)) return raw;
      let item: Obj = raw;
      const ref = typeof raw.same_as === "string" ? raw.same_as : undefined;
      if (ref !== undefined) {
        const base = done.get(ref);
        if (base) {
          const b = clone(base) as Obj;
          for (const [k, v] of Object.entries(raw)) if (k.startsWith("same_as_d")) {
            const field = k.slice("same_as_d".length);
            const d = numOf(v), cur = numOf(b[field]);
            if (d !== undefined && cur !== undefined) b[field] = cur + d;
          }
          if (Array.isArray(raw.same_as_replace)) for (const p of raw.same_as_replace) if (typeof p === "string") deletePath(b, p);
          const own: Obj = {};
          for (const [k, v] of Object.entries(raw)) if (k !== "same_as" && k !== "same_as_replace" && !k.startsWith("same_as_d")) own[k] = v;
          item = deepMerge(b, own) as Obj;
        }
      }
      if (typeof raw.id === "string") item = { ...item, id: raw.id }; else if (ref !== undefined && "id" in item) { item = { ...item }; delete item.id; }
      done.set(typeof raw.id === "string" ? raw.id : String(idx), item);
      return item;
    });
  }
  return out;
}

// ---- groups ----------------------------------------------------------------------------------------------

interface Frame { cx: number; cy: number; sx: number; sy: number }
const scaleOf = (v: unknown): { x: number; y: number } => { if (isObj(v)) return { x: numOf(v.x) ?? 1, y: numOf(v.y) ?? 1 }; const n = numOf(v) ?? 1; return { x: n, y: n }; };

/** Moves every item that names a `group` into card coordinates and gives it `_s`, the group's scale. */
export function applyGroups(layout: Obj): Obj {
  const groups = (Array.isArray(layout.groups) ? layout.groups : []).filter(isObj);
  if (!groups.length) return layout;
  const byId = new Map<string, Obj>();
  groups.forEach((g, i) => byId.set(typeof g.id === "string" ? g.id : String(i), g));
  const frames = new Map<string, Frame | null>();
  const frameOf = (id: string, depth = 0): Frame | null => {
    if (frames.has(id)) return frames.get(id)!;
    const g = byId.get(id);
    if (!g || depth > 10) return null;
    const own = scaleOf(g.scale);
    const x = numOf(g.xpos) ?? 50, y = numOf(g.ypos) ?? 50;
    let f: Frame;
    if (typeof g.parent === "string") {
      const p = frameOf(g.parent, depth + 1);
      f = p ? { cx: p.cx + (x - 50) * p.sx, cy: p.cy + (y - 50) * p.sy, sx: p.sx * own.x, sy: p.sy * own.y } : { cx: x, cy: y, sx: own.x, sy: own.y };
    } else f = { cx: x, cy: y, sx: own.x, sy: own.y };
    frames.set(id, f);
    return f;
  };
  const out: Obj = { ...layout };
  for (const sec of SECTIONS) {
    if (sec === "groups" || !Array.isArray(layout[sec])) continue;
    out[sec] = (layout[sec] as V[]).map((it) => {
      if (!isObj(it) || typeof it.group !== "string") return it;
      const f = frameOf(it.group);
      if (!f) return it;
      const c: Obj = { ...it };
      c.xpos = f.cx + ((numOf(it.xpos) ?? 50) - 50) * f.sx;
      c.ypos = f.cy + ((numOf(it.yposc ?? it.ypos) ?? 50) - 50) * f.sy;
      delete c.yposc;
      c._s = (f.sx + f.sy) / 2;
      return c;
    });
  }
  return out;
}

/** The whole pipeline: template, constants, same_as, groups. */
export function resolveConfig(raw: Obj): Obj {
  let c = applyTemplate(raw);
  c = resolveRefs(c);
  if (isObj(c.layout)) c = { ...c, layout: applyGroups(resolveSameAs(c.layout)) };
  return c;
}
