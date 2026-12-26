// config-template-card's template rules on top of the interpreter: `${…}` in strings, variables (list or map,
// static and regular), `$! ` pass-through, and the overrides handed to the host for the child card.
// Written for this plugin from the original card's documentation; no third-party code.
import { Interpreter, JsError, matchBrace, type Budget } from "./js.ts";

export type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const PASS = "$! ";

/** The `${…}` segments of a string: [start, end] of each, end exclusive, or undefined when malformed. */
export function segments(s: string): [number, number][] | undefined {
  const out: [number, number][] = [];
  for (let i = s.indexOf("${"); i >= 0; i = s.indexOf("${", i)) {
    let end: number;
    try { end = matchBrace(s, i + 1); } catch { return undefined; }
    out.push([i, end + 1]);
    i = end + 1;
  }
  return out;
}
export const hasTemplate = (s: string) => s.includes("${");

const toText = (v: unknown): string => (v === null || v === undefined ? "" : typeof v === "object" ? (Array.isArray(v) ? v.map(toText).join(",") : JSON.stringify(v)) : String(v));

export interface Ctx { js: Interpreter; scope: Record<string, unknown>; errors: string[] }

/** One string value: a whole `${…}` keeps its type; text with templates joins them (errors read `<error>`). */
export function evalString(s: string, c: Ctx): unknown {
  if (s.startsWith(PASS)) return s.slice(PASS.length);
  const segs = segments(s);
  if (!segs || !segs.length) return s;
  if (segs.length === 1 && s.slice(0, segs[0]![0]).trim() === "" && s.slice(segs[0]![1]).trim() === "") {
    try { return c.js.run(s.slice(segs[0]![0] + 2, segs[0]![1] - 1), c.scope); } catch (e) { c.errors.push(msg(e)); return null; }
  }
  let out = "", at = 0;
  for (const [a, b] of segs) {
    out += s.slice(at, a);
    try { out += toText(c.js.run(s.slice(a + 2, b - 1), c.scope)); } catch (e) { c.errors.push(msg(e)); out += "<error>"; }
    at = b;
  }
  return out + s.slice(at);
}
const msg = (e: unknown) => (e instanceof JsError ? e.message : e instanceof Error ? e.message : String(e));

/** A variable's code: `$! text` stays text, `${code}` and bare code run; other values stay as they are. */
export function evalVariable(v: unknown, c: Ctx): unknown {
  if (typeof v !== "string") return v;
  if (v.startsWith(PASS)) return v.slice(PASS.length);
  const t = v.trim();
  const segs = segments(t);
  const code = segs && segs.length === 1 && segs[0]![0] === 0 && segs[0]![1] === t.length ? t.slice(2, -1) : t;
  try { return c.js.run(code, c.scope); } catch (e) { c.errors.push(msg(e)); return null; }
}

const IDENT = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
/** Evaluates `variables` (list → `vars[i]`, map → `vars.NAME` and bare `NAME`) in order into `c.scope`. */
export function evalVariables(def: unknown, c: Ctx, into: "vars" | "svars"): void {
  if (Array.isArray(def)) {
    const list: unknown[] = [];
    c.scope[into] = list;
    for (const v of def.slice(0, 64)) list.push(evalVariable(v, c));
    return;
  }
  const map: Obj = {};
  c.scope[into] = map;
  if (!isObj(def)) return;
  for (const [k, v] of Object.entries(def).slice(0, 64)) {
    const r = evalVariable(v, c);
    map[k] = r;
    if (IDENT.test(k)) c.scope[k] = r;
  }
}

/** JSON-safe copy of a template result (functions and undefined → null, dates → ISO), depth and size capped. */
export function jsonSafe(v: unknown, depth = 0): unknown {
  if (depth > 12) return null;
  if (v === undefined || typeof v === "function" || typeof v === "symbol" || typeof v === "bigint") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (v instanceof Date) return Number.isFinite(v.getTime()) ? v.toISOString() : null;
  if (Array.isArray(v)) return v.slice(0, 500).map((x) => jsonSafe(x, depth + 1));
  if (isObj(v)) return Object.fromEntries(Object.entries(v).slice(0, 200).map(([k, x]) => [k, jsonSafe(x, depth + 1)]));
  return v;
}

const KEY_STEP = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
const step = (k: string | number, first: boolean) => (typeof k === "number" ? `[${k}]` : KEY_STEP.test(k) ? (first ? k : `.${k}`) : `["${k}"]`);
const pathOk = (k: string) => KEY_STEP.test(k) || (k.length >= 1 && k.length <= 64 && !/["\\]/.test(k));

export interface Override { path: string; json: string }
const MAX_OVERRIDES = 128, MAX_JSON = 8192;

/**
 * Walks the child config: every string with `${` is evaluated (keys in order, so `output` sees what came before)
 * and becomes an override at its path. Returns the overrides and the config as the child will see it.
 */
export function templateTree(root: Obj, c: Ctx): { overrides: Override[]; output: Obj; dropped: number } {
  const overrides: Override[] = [];
  let dropped = 0;
  const output: Obj = {};
  c.scope.output = output;
  const walk = (v: unknown, path: string, depth: number): unknown => {
    if (typeof v === "string") {
      if (!hasTemplate(v)) return v;
      const r = jsonSafe(evalString(v, c));
      const json = JSON.stringify(r);
      if (overrides.length < MAX_OVERRIDES && json.length <= MAX_JSON && path) overrides.push({ path, json }); else dropped++;
      return r;
    }
    if (depth > 8) return v;
    if (Array.isArray(v)) {
      const out: unknown[] = [];
      v.forEach((x, i) => { out.push(walk(x, `${path}${step(i, false)}`, depth + 1)); });
      return out;
    }
    if (isObj(v)) {
      const out: Obj = depth === 0 ? output : {};
      for (const [k, x] of Object.entries(v)) {
        if (!pathOk(k)) { out[k] = x; continue; }
        out[k] = walk(x, `${path}${step(k, path === "")}`, depth + 1);
      }
      return out;
    }
    return v;
  };
  walk(root, "", 0);
  return { overrides, output, dropped };
}

export function newCtx(env: Record<string, unknown>, budget: Budget, now: () => number): Ctx {
  return { js: new Interpreter(env, budget, now), scope: {}, errors: [] };
}
