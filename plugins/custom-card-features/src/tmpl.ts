// A small, local evaluator for the templates in action data and labels: variables (`value`, `checked`, `option`,
// `unit`, `hold_secs`, `stateObj`), filters, a few functions and `{% if %}` blocks. Anything else (`states()`, `now()`)
// is left to Home Assistant (useTemplate) where the field allows it. It never runs code from the config.

type V = string | number | boolean | null | undefined | V[] | { [k: string]: V };
export type Vars = Record<string, V>;

export class Unsupported extends Error {}

/** Whether a string holds a template. */
export const hasTemplate = (s: unknown): s is string => typeof s === "string" && (s.includes("{{") || s.includes("{%"));

type Tok = { t: "num" | "str" | "id" | "op"; v: string };

function lex(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i]!;
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(src[i + 1] ?? ""))) {
      const m = /^[0-9]*\.?[0-9]+(e[+-]?[0-9]+)?/i.exec(src.slice(i))!;
      out.push({ t: "num", v: m[0] }); i += m[0].length; continue;
    }
    if (c === "'" || c === '"') {
      let j = i + 1, s = "";
      while (j < src.length && src[j] !== c) { if (src[j] === "\\") j++; s += src[j] ?? ""; j++; }
      out.push({ t: "str", v: s }); i = j + 1; continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i))!;
      out.push({ t: "id", v: m[0] }); i += m[0].length; continue;
    }
    const two = src.slice(i, i + 2);
    if (["==", "!=", "<=", ">=", "//", "**"].includes(two)) { out.push({ t: "op", v: two }); i += 2; continue; }
    out.push({ t: "op", v: c }); i++;
  }
  return out;
}

const num = (v: V): number => { const n = typeof v === "number" ? v : typeof v === "boolean" ? Number(v) : parseFloat(String(v)); if (Number.isNaN(n)) throw new Unsupported("number"); return n; };
const truthy = (v: V): boolean => (Array.isArray(v) ? v.length > 0 : typeof v === "string" ? v !== "" && v.toLowerCase() !== "false" : Boolean(v));
const str = (v: V): string => (v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v));
const round = (n: number, d: number) => { const f = 10 ** d; return Math.round((n + Number.EPSILON) * f) / f; };

const FILTERS: Record<string, (v: V, a: V[]) => V> = {
  float: (v, a) => { const n = parseFloat(String(v)); return Number.isNaN(n) ? (a[0] ?? 0) : n; },
  int: (v, a) => { const n = parseInt(String(v), 10); return Number.isNaN(n) ? (a[0] ?? 0) : n; },
  round: (v, a) => round(num(v), a[0] === undefined ? 0 : num(a[0])),
  abs: (v) => Math.abs(num(v)),
  string: (v) => str(v),
  upper: (v) => str(v).toUpperCase(),
  lower: (v) => str(v).toLowerCase(),
  title: (v) => str(v).replace(/\w\S*/g, (w) => w[0]!.toUpperCase() + w.slice(1).toLowerCase()),
  capitalize: (v) => { const s = str(v); return s === "" ? s : s[0]!.toUpperCase() + s.slice(1).toLowerCase(); },
  trim: (v) => str(v).trim(),
  default: (v, a) => (v === undefined || v === null || v === "" ? (a[0] ?? "") : v),
  d: (v, a) => FILTERS.default!(v, a),
  replace: (v, a) => str(v).split(str(a[0])).join(str(a[1])),
  length: (v) => (Array.isArray(v) ? v.length : str(v).length),
  join: (v, a) => (Array.isArray(v) ? v.map(str).join(a[0] === undefined ? "" : str(a[0])) : str(v)),
  bool: (v) => truthy(v),
  min: (v) => Math.min(...(Array.isArray(v) ? v : [v]).map(num)),
  max: (v) => Math.max(...(Array.isArray(v) ? v : [v]).map(num)),
  lowercase: (v) => str(v).toLowerCase(),
};

const FUNCS: Record<string, (a: V[]) => V> = {
  iif: (a) => (truthy(a[0]) ? a[1] : (a[2] ?? "")),
  int: (a) => FILTERS.int!(a[0], a.slice(1)),
  float: (a) => FILTERS.float!(a[0], a.slice(1)),
  round: (a) => FILTERS.round!(a[0], a.slice(1)),
  abs: (a) => Math.abs(num(a[0])),
  min: (a) => Math.min(...(Array.isArray(a[0]) ? a[0] : a).map(num)),
  max: (a) => Math.max(...(Array.isArray(a[0]) ? a[0] : a).map(num)),
  string: (a) => str(a[0]),
  number_translated: (a) => { const n = num(a[0]); return a[1] === undefined ? n : n.toFixed(num(a[1])); },
  is_number: (a) => !Number.isNaN(parseFloat(String(a[0]))) && Number.isFinite(Number(a[0])),
  range: (a) => { const [s, e] = a.length > 1 ? [num(a[0]), num(a[1])] : [0, num(a[0])]; return Array.from({ length: Math.max(0, Math.min(1000, e - s)) }, (_, i) => s + i); },
};

class Parser {
  i = 0;
  constructor(private toks: Tok[], private vars: Vars) {}
  peek(): Tok | undefined { return this.toks[this.i]; }
  is(v: string): boolean { const t = this.peek(); return t !== undefined && t.t !== "str" && t.v === v; }
  eat(v: string): boolean { if (this.is(v)) { this.i++; return true; } return false; }
  expect(v: string) { if (!this.eat(v)) throw new Unsupported(`expected ${v}`); }
  done(): boolean { return this.i >= this.toks.length; }

  expr(): V {
    const v = this.or();
    if (this.is("if")) { // `a if cond else b`
      this.i++;
      const c = this.or();
      let other: V = "";
      if (this.eat("else")) other = this.expr();
      return truthy(c) ? v : other;
    }
    return v;
  }
  or(): V { let v = this.and(); while (this.eat("or")) { const r = this.and(); v = truthy(v) || truthy(r); } return v; }
  and(): V { let v = this.not(); while (this.eat("and")) { const r = this.not(); v = truthy(v) && truthy(r); } return v; }
  not(): V { return this.eat("not") ? !truthy(this.not()) : this.cmp(); }
  cmp(): V {
    let v = this.add();
    for (;;) {
      const t = this.peek();
      if (!t || t.t !== "op" || !["==", "!=", "<", ">", "<=", ">="].includes(t.v)) {
        if (this.is("in")) { this.i++; const r = this.add(); v = Array.isArray(r) ? r.map(str).includes(str(v)) : str(r).includes(str(v)); continue; }
        if (this.is("is")) { this.i++; const neg = this.eat("not"); const name = this.peek()?.v; this.i++; v = (name === "defined" ? v !== undefined : name === "none" ? v === null || v === undefined : name === "number" ? !Number.isNaN(parseFloat(String(v))) : (() => { throw new Unsupported("test"); })()) !== neg; continue; }
        return v;
      }
      this.i++;
      const r = this.add();
      const a = typeof v === "number" || typeof r === "number" ? [Number(v), Number(r)] : [str(v), str(r)];
      v = t.v === "==" ? (typeof v === "number" && typeof r === "string" ? str(v) === r : a[0] === a[1]) : t.v === "!=" ? !(typeof v === "number" && typeof r === "string" ? str(v) === r : a[0] === a[1])
        : t.v === "<" ? a[0]! < a[1]! : t.v === ">" ? a[0]! > a[1]! : t.v === "<=" ? a[0]! <= a[1]! : a[0]! >= a[1]!;
    }
  }
  add(): V {
    let v = this.mul();
    for (;;) {
      if (this.eat("+")) { const r = this.mul(); v = typeof v === "number" && typeof r === "number" ? v + r : Array.isArray(v) && Array.isArray(r) ? [...v, ...r] : typeof v === "string" || typeof r === "string" ? str(v) + str(r) : num(v) + num(r); }
      else if (this.eat("-")) v = num(v) - num(this.mul());
      else if (this.eat("~")) v = str(v) + str(this.mul());
      else return v;
    }
  }
  mul(): V {
    let v = this.unary();
    for (;;) {
      if (this.eat("*")) v = num(v) * num(this.unary());
      else if (this.eat("//")) v = Math.floor(num(v) / num(this.unary()));
      else if (this.eat("/")) v = num(v) / num(this.unary());
      else if (this.eat("%")) v = num(v) % num(this.unary());
      else return v;
    }
  }
  unary(): V { if (this.eat("-")) return -num(this.unary()); if (this.eat("+")) return num(this.unary()); return this.filtered(); }
  filtered(): V {
    let v = this.primary();
    while (this.is("|")) {
      this.i++;
      const name = this.peek();
      if (!name || name.t !== "id") throw new Unsupported("filter");
      this.i++;
      const args: V[] = [];
      if (this.eat("(")) { while (!this.is(")")) { args.push(this.expr()); if (!this.eat(",")) break; } this.expect(")"); }
      const f = FILTERS[name.v];
      if (!f) throw new Unsupported(`filter ${name.v}`);
      v = f(v, args);
    }
    return v;
  }
  primary(): V {
    const t = this.peek();
    if (!t) throw new Unsupported("end");
    this.i++;
    if (t.t === "num") return parseFloat(t.v);
    if (t.t === "str") return t.v;
    if (t.t === "op") {
      if (t.v === "(") { const v = this.expr(); this.expect(")"); return v; }
      if (t.v === "[") { const a: V[] = []; while (!this.is("]")) { a.push(this.expr()); if (!this.eat(",")) break; } this.expect("]"); return a; }
      throw new Unsupported(t.v);
    }
    if (["true", "True"].includes(t.v)) return true;
    if (["false", "False"].includes(t.v)) return false;
    if (["none", "None", "null"].includes(t.v)) return null;
    if (this.is("(")) {
      this.i++;
      const args: V[] = [];
      while (!this.is(")")) { args.push(this.expr()); if (!this.eat(",")) break; }
      this.expect(")");
      const f = FUNCS[t.v];
      if (!f) throw new Unsupported(`function ${t.v}`);
      return f(args);
    }
    if (!(t.v in this.vars)) throw new Unsupported(`variable ${t.v}`);
    let v: V = this.vars[t.v];
    for (;;) {
      if (this.is(".") && this.toks[this.i + 1]?.t === "id") { this.i++; v = this.member(v, this.toks[this.i++]!.v); }
      else if (this.is("[")) { this.i++; const k = this.expr(); this.expect("]"); v = this.member(v, typeof k === "number" ? k : str(k)); }
      else return v;
    }
  }
  member(v: V, k: string | number): V {
    if (v && typeof v === "object") return Array.isArray(v) ? v[Number(k)] : (v as Record<string, V>)[String(k)];
    return undefined;
  }
}

/** Evaluates one expression. Throws `Unsupported` for anything outside the subset. */
export function evalExpr(src: string, vars: Vars): V {
  const p = new Parser(lex(src), vars);
  const v = p.expr();
  if (!p.done()) throw new Unsupported("trailing");
  return v;
}

/** Renders `{{ }}` and simple `{% if %}` blocks. Returns undefined when something is outside the subset. */
export function renderLocal(src: string, vars: Vars): string | undefined {
  try { return renderOrThrow(src, vars); } catch (e) { if (e instanceof Unsupported) return undefined; throw e; }
}

function renderOrThrow(src: string, vars: Vars): string {
  let out = "";
  let i = 0;
  const stack: { taken: boolean; active: boolean; parent: boolean }[] = [];
  const on = () => stack.every((s) => s.active);
  const re = /\{\{([\s\S]*?)\}\}|\{%-?([\s\S]*?)-?%\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    if (on()) out += src.slice(i, m.index);
    i = m.index + m[0].length;
    if (m[1] !== undefined) {
      if (on()) { const v = evalExpr(m[1].trim(), vars); out += v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : typeof v === "boolean" ? (v ? "True" : "False") : String(v); }
      continue;
    }
    const tag = m[2]!.trim();
    const [kw, ...rest] = tag.split(/\s+/);
    const cond = rest.join(" ");
    if (kw === "if") { const parentOn = on(); const c = parentOn && truthy(evalExpr(cond, vars)); stack.push({ taken: c, active: c, parent: parentOn }); }
    else if (kw === "elif") { const s = stack[stack.length - 1]; if (!s) throw new Unsupported("elif"); const c = s.parent && !s.taken && truthy(evalExpr(cond, vars)); s.active = c; s.taken ||= c; }
    else if (kw === "else") { const s = stack[stack.length - 1]; if (!s) throw new Unsupported("else"); s.active = s.parent && !s.taken; s.taken = true; }
    else if (kw === "endif") { if (!stack.pop()) throw new Unsupported("endif"); }
    else throw new Unsupported(`tag ${kw}`);
  }
  if (stack.length) throw new Unsupported("unclosed");
  if (on()) out += src.slice(i);
  return out;
}

/** Renders a config value (strings inside objects and lists too). Undefined fields stay undefined. */
export function renderDeep<T>(v: T, vars: Vars): T {
  if (typeof v === "string") {
    if (!hasTemplate(v)) return v;
    const r = renderLocal(v, vars);
    if (r === undefined) throw new Unsupported("template");
    const t = r.trim();
    // A single expression that gave a number or boolean keeps its type (`{{ value | float }}`).
    if (/^\{\{[^{}]*\}\}$/.test(v.trim())) {
      if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t) as T;
      if (t === "True" || t === "False") return (t === "True") as T;
    }
    return r as T;
  }
  if (Array.isArray(v)) return v.map((x) => renderDeep(x, vars)) as T;
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, renderDeep(x, vars)])) as T;
  return v;
}
