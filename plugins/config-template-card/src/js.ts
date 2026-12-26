// A small JavaScript interpreter for config-template-card's `${…}` templates. Plugins can't `eval`, so templates are
// parsed and run here, over plain data only: no globals beyond a fixed list, no prototypes, a step budget.
// Supported: literals, template strings, arrays/objects (spread, shorthand, computed keys), arrow functions,
// `const`/`let`/`var`, `if`/`else`, `for…of`, `return`, member access (`?.`), calls, `new Date`, every
// unary/binary/logical/ternary operator, assignment (`=`, `+=`, …), `++`/`--`, `typeof`, `await` (a no-op).
// Written for this plugin; no third-party code.

export class JsError extends Error {}

type Node =
  | { t: "num"; v: number } | { t: "str"; v: string } | { t: "lit"; v: unknown } | { t: "id"; name: string }
  | { t: "tpl"; quasis: string[]; exprs: Node[] }
  | { t: "arr"; items: (Node | { t: "spread"; arg: Node })[] }
  | { t: "obj"; props: ({ key: Node | string; value: Node } | { t: "spread"; arg: Node })[] }
  | { t: "member"; obj: Node; prop: Node | string; optional: boolean }
  | { t: "call"; callee: Node; args: (Node | { t: "spread"; arg: Node })[]; optional: boolean }
  | { t: "new"; callee: Node; args: Node[] }
  | { t: "unary"; op: string; arg: Node } | { t: "update"; op: string; prefix: boolean; arg: Node }
  | { t: "bin"; op: string; l: Node; r: Node } | { t: "logic"; op: string; l: Node; r: Node }
  | { t: "cond"; test: Node; yes: Node; no: Node }
  | { t: "assign"; op: string; target: Node; value: Node }
  | { t: "fn"; params: string[]; rest?: string; body: Node | Stmt[]; expr: boolean }
  | { t: "seq"; list: Node[] };
type Stmt =
  | { t: "expr"; e: Node } | { t: "decl"; kind: string; decls: { name: string; init?: Node }[] }
  | { t: "ret"; e?: Node } | { t: "if"; test: Node; yes: Stmt; no?: Stmt } | { t: "block"; body: Stmt[] }
  | { t: "forof"; name: string; iter: Node; body: Stmt } | { t: "empty" };

// --- tokenizer ---------------------------------------------------------------------------------------------------

interface Tok { k: "num" | "str" | "tpl" | "id" | "p" | "eof"; v: string; nl: boolean; parts?: { quasis: string[]; exprs: string[] } }
const PUNCT = ["...", "===", "!==", "**=", "<<=", ">>=", ">>>", "??=", "||=", "&&=", "=>", "==", "!=", "<=", ">=", "&&", "||", "??", "?.", "++", "--", "+=", "-=", "*=", "/=", "%=", "**", "<<", ">>", "&=", "|=", "^=",
  "{", "}", "(", ")", "[", "]", ";", ",", "<", ">", "+", "-", "*", "/", "%", "&", "|", "^", "!", "~", "?", ":", "=", "."];

function readTemplate(src: string, i: number): { end: number; quasis: string[]; exprs: string[] } {
  const quasis: string[] = [], exprs: string[] = [];
  let cur = "";
  i++;
  while (i < src.length) {
    const ch = src[i]!;
    if (ch === "`") { quasis.push(cur); return { end: i + 1, quasis, exprs }; }
    if (ch === "\\") { cur += escape(src[i + 1] ?? ""); i += 2; continue; }
    if (ch === "$" && src[i + 1] === "{") {
      quasis.push(cur); cur = "";
      const end = matchBrace(src, i + 1);
      exprs.push(src.slice(i + 2, end));
      i = end + 1;
      continue;
    }
    cur += ch; i++;
  }
  throw new JsError("unterminated template");
}
const escape = (c: string) => ({ n: "\n", t: "\t", r: "\r", "0": "\0", b: "\b", f: "\f", v: "\v" } as Record<string, string>)[c] ?? c;

/** The index of the `}` closing the `{` at `open`, skipping strings, templates and comments. */
export function matchBrace(src: string, open: number): number {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const ch = src[i]!;
    if (ch === "'" || ch === '"') { i = skipString(src, i); continue; }
    if (ch === "`") { i = readTemplate(src, i).end - 1; continue; }
    if (ch === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
    if (ch === "/" && src[i + 1] === "*") { const e = src.indexOf("*/", i + 2); i = e < 0 ? src.length : e + 1; continue; }
    if (ch === "{") depth++;
    else if (ch === "}") { depth--; if (depth === 0) return i; }
  }
  throw new JsError("unbalanced braces");
}
function skipString(src: string, i: number): number {
  const q = src[i];
  for (let j = i + 1; j < src.length; j++) { if (src[j] === "\\") { j++; continue; } if (src[j] === q) return j; }
  throw new JsError("unterminated string");
}

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0, nl = false;
  while (i < src.length) {
    const ch = src[i]!;
    if (ch === "\n") { nl = true; i++; continue; }
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
    if (ch === "/" && src[i + 1] === "*") { const e = src.indexOf("*/", i + 2); if (e < 0) throw new JsError("unterminated comment"); nl ||= src.slice(i, e).includes("\n"); i = e + 2; continue; }
    if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(src[i + 1] ?? ""))) {
      const m = /^(0[xX][0-9a-fA-F]+|0[bB][01]+|(?:[0-9][0-9_]*)?\.?[0-9_]*(?:[eE][+-]?[0-9]+)?)/.exec(src.slice(i))!;
      out.push({ k: "num", v: m[0].replace(/_/g, ""), nl }); i += m[0].length; nl = false; continue;
    }
    if (ch === "'" || ch === '"') {
      const end = skipString(src, i);
      let v = "";
      for (let j = i + 1; j < end; j++) { if (src[j] === "\\") { v += escape(src[j + 1] ?? ""); j++; } else v += src[j]; }
      out.push({ k: "str", v, nl }); i = end + 1; nl = false; continue;
    }
    if (ch === "`") { const r = readTemplate(src, i); out.push({ k: "tpl", v: "", nl, parts: { quasis: r.quasis, exprs: r.exprs } }); i = r.end; nl = false; continue; }
    const id = /^[A-Za-z_$][A-Za-z0-9_$]*/.exec(src.slice(i));
    if (id) { out.push({ k: "id", v: id[0], nl }); i += id[0].length; nl = false; continue; }
    const p = PUNCT.find((x) => src.startsWith(x, i));
    if (!p) throw new JsError(`unexpected ${ch}`);
    // `?.` followed by a digit is `? .5`
    if (p === "?." && /[0-9]/.test(src[i + 2] ?? "")) { out.push({ k: "p", v: "?", nl }); i++; nl = false; continue; }
    out.push({ k: "p", v: p, nl }); i += p.length; nl = false;
  }
  out.push({ k: "eof", v: "", nl: true });
  return out;
}

// --- parser ---------------------------------------------------------------------------------------------------------

const BIN: Record<string, number> = {
  "??": 1, "||": 2, "&&": 3, "|": 4, "^": 5, "&": 6, "==": 7, "!=": 7, "===": 7, "!==": 7,
  "<": 8, ">": 8, "<=": 8, ">=": 8, in: 8, instanceof: 8, "<<": 9, ">>": 9, ">>>": 9, "+": 10, "-": 10, "*": 11, "/": 11, "%": 11, "**": 12,
};
const ASSIGN = new Set(["=", "+=", "-=", "*=", "/=", "%=", "**=", "<<=", ">>=", "&=", "|=", "^=", "??=", "||=", "&&="]);
const RESERVED = new Set(["const", "let", "var", "if", "else", "return", "for", "of", "new", "typeof", "void", "delete", "await", "async", "function", "true", "false", "null", "undefined", "in", "instanceof", "this", "while", "class"]);

class Parser {
  i = 0;
  constructor(private toks: Tok[]) {}
  peek(o = 0) { return this.toks[Math.min(this.i + o, this.toks.length - 1)]!; }
  next() { return this.toks[this.i++]!; }
  is(v: string, k: Tok["k"] = "p") { const t = this.peek(); return t.k === k && t.v === v; }
  isId(v: string) { return this.is(v, "id"); }
  eat(v: string, k: Tok["k"] = "p") { if (this.is(v, k)) { this.i++; return true; } return false; }
  expect(v: string) { if (!this.eat(v)) throw new JsError(`expected ${v} near ${this.peek().v || "end"}`); }

  program(): Stmt[] {
    const out: Stmt[] = [];
    while (this.peek().k !== "eof") out.push(this.statement());
    return out;
  }
  statement(): Stmt {
    if (this.eat(";")) return { t: "empty" };
    if (this.is("{")) {
      // A `{` at statement level is a block unless it parses as an object literal statement like `{ a: 1 }`.
      const save = this.i;
      try { const e = this.expression(); this.semi(); return { t: "expr", e }; } catch { this.i = save; }
      this.expect("{");
      const body: Stmt[] = [];
      while (!this.is("}")) { if (this.peek().k === "eof") throw new JsError("expected }"); body.push(this.statement()); }
      this.expect("}");
      return { t: "block", body };
    }
    if (this.isId("const") || this.isId("let") || this.isId("var")) {
      const kind = this.next().v;
      const decls: { name: string; init?: Node }[] = [];
      do {
        const name = this.ident();
        decls.push({ name, init: this.eat("=") ? this.assign() : undefined });
      } while (this.eat(","));
      this.semi();
      return { t: "decl", kind, decls };
    }
    if (this.isId("return")) {
      const tok = this.next();
      void tok;
      if (this.is(";") || this.is("}") || this.peek().k === "eof" || this.peek().nl) { this.eat(";"); return { t: "ret" }; }
      const e = this.expression(); this.semi(); return { t: "ret", e };
    }
    if (this.isId("if")) {
      this.next(); this.expect("(");
      const test = this.expression(); this.expect(")");
      const yes = this.statement();
      const no = this.isId("else") ? (this.next(), this.statement()) : undefined;
      return { t: "if", test, yes, no };
    }
    if (this.isId("for")) {
      this.next(); this.expect("(");
      if (this.isId("const") || this.isId("let") || this.isId("var")) this.next();
      const name = this.ident();
      if (!this.eat("of", "id")) throw new JsError("only for…of loops are supported");
      const iter = this.expression(); this.expect(")");
      return { t: "forof", name, iter, body: this.statement() };
    }
    const e = this.expression();
    this.semi();
    return { t: "expr", e };
  }
  semi() { if (this.eat(";")) return; const t = this.peek(); if (t.k === "eof" || t.nl || this.is("}")) return; throw new JsError(`unexpected ${t.v}`); }
  ident(): string { const t = this.next(); if (t.k !== "id" || RESERVED.has(t.v)) throw new JsError(`expected a name near ${t.v}`); return t.v; }

  expression(): Node {
    const first = this.assign();
    if (!this.is(",")) return first;
    const list = [first];
    while (this.eat(",")) list.push(this.assign());
    return { t: "seq", list };
  }
  assign(): Node {
    const arrow = this.tryArrow();
    if (arrow) return arrow;
    const l = this.cond();
    const t = this.peek();
    if (t.k === "p" && ASSIGN.has(t.v)) {
      if (l.t !== "id" && l.t !== "member") throw new JsError("invalid assignment target");
      this.next();
      return { t: "assign", op: t.v, target: l, value: this.assign() };
    }
    return l;
  }
  tryArrow(): Node | undefined {
    const save = this.i;
    this.eat("async", "id");
    let params: string[] = [], rest: string | undefined;
    const t = this.peek();
    if (t.k === "id" && !RESERVED.has(t.v) && this.peek(1).k === "p" && this.peek(1).v === "=>") { params = [this.next().v]; }
    else if (this.is("(")) {
      this.next();
      try {
        while (!this.is(")")) {
          if (this.eat("...")) { rest = this.ident(); break; }
          params.push(this.ident());
          if (!this.eat(",")) break;
        }
        this.expect(")");
      } catch { this.i = save; return undefined; }
      if (!this.is("=>")) { this.i = save; return undefined; }
    } else { this.i = save; return undefined; }
    if (!this.eat("=>")) { this.i = save; return undefined; }
    if (this.is("{")) {
      this.next();
      const body: Stmt[] = [];
      while (!this.is("}")) { if (this.peek().k === "eof") throw new JsError("expected }"); body.push(this.statement()); }
      this.expect("}");
      return { t: "fn", params, rest, body, expr: false };
    }
    return { t: "fn", params, rest, body: this.assign(), expr: true };
  }
  cond(): Node {
    const test = this.binary(1);
    if (!this.eat("?")) return test;
    const yes = this.assign(); this.expect(":");
    return { t: "cond", test, yes, no: this.assign() };
  }
  binary(min: number): Node {
    let l = this.unary();
    for (;;) {
      const t = this.peek();
      const op = t.k === "p" || (t.k === "id" && (t.v === "in" || t.v === "instanceof")) ? t.v : "";
      const prec = BIN[op];
      if (prec === undefined || prec < min) break;
      this.next();
      const r = this.binary(op === "**" ? prec : prec + 1);
      l = op === "&&" || op === "||" || op === "??" ? { t: "logic", op, l, r } : { t: "bin", op, l, r };
    }
    return l;
  }
  unary(): Node {
    const t = this.peek();
    if (t.k === "p" && ["!", "-", "+", "~"].includes(t.v)) { this.next(); return { t: "unary", op: t.v, arg: this.unary() }; }
    if (t.k === "p" && (t.v === "++" || t.v === "--")) { this.next(); return { t: "update", op: t.v, prefix: true, arg: this.unary() }; }
    if (t.k === "id" && (t.v === "typeof" || t.v === "void" || t.v === "delete")) { this.next(); return { t: "unary", op: t.v, arg: this.unary() }; }
    if (t.k === "id" && t.v === "await") { this.next(); return this.unary(); }
    const e = this.postfix();
    const n = this.peek();
    if (n.k === "p" && (n.v === "++" || n.v === "--") && !n.nl) { this.next(); return { t: "update", op: n.v, prefix: false, arg: e }; }
    return e;
  }
  postfix(): Node {
    let e: Node;
    if (this.isId("new")) {
      this.next();
      let callee: Node = { t: "id", name: this.ident() };
      while (this.eat(".")) callee = { t: "member", obj: callee, prop: this.propName(), optional: false };
      const args = this.is("(") ? this.args() : [];
      e = { t: "new", callee, args: args as Node[] };
    } else e = this.primary();
    for (;;) {
      const t = this.peek();
      if (t.k === "p" && t.v === ".") { this.next(); e = { t: "member", obj: e, prop: this.propName(), optional: false }; continue; }
      if (t.k === "p" && t.v === "?.") {
        this.next();
        if (this.is("(")) { e = { t: "call", callee: e, args: this.args(), optional: true }; continue; }
        if (this.eat("[")) { const p = this.expression(); this.expect("]"); e = { t: "member", obj: e, prop: p, optional: true }; continue; }
        e = { t: "member", obj: e, prop: this.propName(), optional: true }; continue;
      }
      if (t.k === "p" && t.v === "[" && !t.nl) { this.next(); const p = this.expression(); this.expect("]"); e = { t: "member", obj: e, prop: p, optional: false }; continue; }
      if (t.k === "p" && t.v === "(" && !t.nl) { e = { t: "call", callee: e, args: this.args(), optional: false }; continue; }
      if (t.k === "tpl" && !t.nl) throw new JsError("tagged templates are not supported");
      return e;
    }
  }
  propName(): string { const t = this.next(); if (t.k !== "id") throw new JsError(`expected a property name near ${t.v}`); return t.v; }
  args(): (Node | { t: "spread"; arg: Node })[] {
    this.expect("(");
    const out: (Node | { t: "spread"; arg: Node })[] = [];
    while (!this.is(")")) {
      out.push(this.eat("...") ? { t: "spread", arg: this.assign() } : this.assign());
      if (!this.eat(",")) break;
    }
    this.expect(")");
    return out;
  }
  primary(): Node {
    const t = this.next();
    switch (t.k) {
      case "num": return { t: "num", v: Number(t.v) };
      case "str": return { t: "str", v: t.v };
      case "tpl": return { t: "tpl", quasis: t.parts!.quasis, exprs: t.parts!.exprs.map((s) => parseExpression(s)) };
      case "id":
        if (t.v === "true") return { t: "lit", v: true };
        if (t.v === "false") return { t: "lit", v: false };
        if (t.v === "null") return { t: "lit", v: null };
        if (t.v === "undefined") return { t: "lit", v: undefined };
        if (t.v === "function" || t.v === "class" || t.v === "while") throw new JsError(`${t.v} is not supported (use an arrow function)`);
        return { t: "id", name: t.v };
      case "p":
        if (t.v === "(") { const e = this.expression(); this.expect(")"); return e; }
        if (t.v === "[") {
          const items: (Node | { t: "spread"; arg: Node })[] = [];
          while (!this.is("]")) { items.push(this.eat("...") ? { t: "spread", arg: this.assign() } : this.assign()); if (!this.eat(",")) break; }
          this.expect("]");
          return { t: "arr", items };
        }
        if (t.v === "{") {
          const props: ({ key: Node | string; value: Node } | { t: "spread"; arg: Node })[] = [];
          while (!this.is("}")) {
            if (this.eat("...")) props.push({ t: "spread", arg: this.assign() });
            else {
              const k = this.next();
              let key: Node | string;
              if (k.k === "id" || k.k === "str") key = k.v;
              else if (k.k === "num") key = String(Number(k.v));
              else if (k.k === "p" && k.v === "[") { key = this.assign(); this.expect("]"); }
              else throw new JsError(`unexpected ${k.v} in object`);
              if (this.eat(":")) props.push({ key, value: this.assign() });
              else if (typeof key === "string" && k.k === "id") props.push({ key, value: { t: "id", name: key } });
              else throw new JsError("expected :");
            }
            if (!this.eat(",")) break;
          }
          this.expect("}");
          return { t: "obj", props };
        }
    }
    throw new JsError(`unexpected ${t.v || "end"}`);
  }
}

const cache = new Map<string, Stmt[]>();
const exprCache = new Map<string, Node>();
/** Parses statements (the value of the last expression statement is the result, like `eval`). */
export function parseProgram(src: string): Stmt[] {
  let p = cache.get(src);
  if (!p) { p = new Parser(tokenize(src)).program(); if (cache.size > 500) cache.clear(); cache.set(src, p); }
  return p;
}
export function parseExpression(src: string): Node {
  let p = exprCache.get(src);
  if (!p) {
    const ps = new Parser(tokenize(src));
    p = ps.expression();
    if (ps.peek().k !== "eof") throw new JsError(`unexpected ${ps.peek().v}`);
    if (exprCache.size > 500) exprCache.clear();
    exprCache.set(src, p);
  }
  return p;
}

// --- evaluator --------------------------------------------------------------------------------------------------------

const BLOCKED = new Set(["__proto__", "constructor", "prototype", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__"]);
const STRING_METHODS = new Set(["at", "charAt", "charCodeAt", "codePointAt", "concat", "endsWith", "includes", "indexOf", "lastIndexOf", "localeCompare", "normalize", "padEnd", "padStart", "repeat", "replace", "replaceAll", "slice", "split", "startsWith", "substring", "substr", "toLocaleLowerCase", "toLocaleUpperCase", "toLowerCase", "toUpperCase", "toString", "trim", "trimEnd", "trimStart", "valueOf"]);
const NUMBER_METHODS = new Set(["toFixed", "toPrecision", "toString", "toLocaleString", "valueOf"]);
const ARRAY_METHODS = new Set(["at", "concat", "entries", "every", "fill", "filter", "find", "findIndex", "findLast", "findLastIndex", "flat", "flatMap", "forEach", "includes", "indexOf", "join", "keys", "lastIndexOf", "map", "pop", "push", "reduce", "reduceRight", "reverse", "shift", "slice", "some", "sort", "splice", "toReversed", "toSorted", "toSpliced", "unshift", "values", "with"]);
const DATE_METHODS = new Set(["getDate", "getDay", "getFullYear", "getHours", "getMilliseconds", "getMinutes", "getMonth", "getSeconds", "getTime", "getTimezoneOffset", "getUTCDate", "getUTCDay", "getUTCFullYear", "getUTCHours", "getUTCMinutes", "getUTCMonth", "getUTCSeconds", "toDateString", "toISOString", "toJSON", "toLocaleDateString", "toLocaleString", "toLocaleTimeString", "toString", "toTimeString", "valueOf"]);
const MAX_STR = 100_000;

class Return { constructor(public value: unknown) {} }
/** A function defined in a template: callable by the interpreter and by native array methods. */
interface Closure { (...a: unknown[]): unknown; __ct: true }

export interface Budget { steps: number }
interface Scope { vars: Map<string, { v: unknown; c: boolean }>; parent?: Scope }

const NOW_HOLDER: { now: () => number } = { now: () => Date.now() };
function makeDate(...a: unknown[]): Date {
  if (a.length === 0) return new Date(NOW_HOLDER.now());
  return new Date(...(a.map((x) => (x instanceof Date ? x.getTime() : x)) as [number]));
}

function globals(): Record<string, unknown> {
  const DateFn = Object.assign((..._a: unknown[]) => new Date(NOW_HOLDER.now()).toString(), { now: () => NOW_HOLDER.now(), parse: (s: unknown) => Date.parse(String(s)), UTC: (...a: number[]) => Date.UTC(...(a as [number])) });
  return {
    Math, JSON: { stringify: (v: unknown, _r?: unknown, sp?: number) => JSON.stringify(v, null, sp), parse: (s: unknown) => JSON.parse(String(s)) },
    Number: Object.assign((v: unknown) => Number(v), { isFinite: Number.isFinite, isInteger: Number.isInteger, isNaN: Number.isNaN, parseFloat, parseInt, MAX_SAFE_INTEGER: Number.MAX_SAFE_INTEGER, EPSILON: Number.EPSILON }),
    String: Object.assign((v: unknown) => String(v), {}), Boolean: (v: unknown) => Boolean(v),
    parseFloat, parseInt, isNaN, isFinite, NaN, Infinity,
    Object: { keys: (o: object) => Object.keys(o ?? {}), values: (o: object) => Object.values(o ?? {}), entries: (o: object) => Object.entries(o ?? {}), assign: (t: object, ...s: object[]) => { if (t === null || typeof t !== "object" || t === Math || Object.isFrozen(t)) throw new JsError("cannot assign to that"); return Object.assign(t, ...s); }, fromEntries: (e: Iterable<[string, unknown]>) => Object.fromEntries(e) },
    Array: { isArray: Array.isArray, from: (v: unknown, f?: (x: unknown, i: number) => unknown) => (f ? Array.from(v as ArrayLike<unknown>, f) : Array.from(v as ArrayLike<unknown>)), of: (...a: unknown[]) => a },
    Date: DateFn, Intl: { NumberFormat: Intl.NumberFormat, DateTimeFormat: Intl.DateTimeFormat },
    encodeURIComponent, decodeURIComponent,
    console: { log: () => undefined, warn: () => undefined, error: () => undefined },
  };
}
const NEWABLE = new Set(["Date", "Intl.NumberFormat", "Intl.DateTimeFormat"]);

export class Interpreter {
  private g = Object.fromEntries(Object.entries(globals()).map(([k, v]) => [k, v && typeof v === "object" && v !== Math ? Object.freeze(v) : v]));
  constructor(private env: Record<string, unknown>, private budget: Budget = { steps: 200_000 }, now?: () => number) {
    if (now) NOW_HOLDER.now = now;
  }

  /** Runs a program (statements); the result is the last expression statement's value, or a `return`. */
  run(src: string, extra: Record<string, unknown> = {}): unknown {
    const scope: Scope = { vars: new Map(Object.entries(extra).map(([k, v]) => [k, { v, c: false }])) };
    let last: unknown;
    try {
      for (const st of parseProgram(src)) last = this.exec(st, scope, last);
    } catch (e) {
      if (e instanceof Return) return e.value;
      throw e;
    }
    return last;
  }

  private tick() { if (--this.budget.steps < 0) throw new JsError("template too slow"); }

  private exec(st: Stmt, scope: Scope, last: unknown): unknown {
    this.tick();
    switch (st.t) {
      case "empty": return last;
      case "expr": return this.ev(st.e, scope);
      case "decl":
        for (const d of st.decls) scope.vars.set(d.name, { v: d.init ? this.ev(d.init, scope) : undefined, c: st.kind === "const" });
        return last;
      case "ret": throw new Return(st.e ? this.ev(st.e, scope) : undefined);
      case "if": return this.truthy(this.ev(st.test, scope)) ? this.exec(st.yes, scope, last) : st.no ? this.exec(st.no, scope, last) : last;
      case "block": { const inner: Scope = { vars: new Map(), parent: scope }; let v = last; for (const s of st.body) v = this.exec(s, inner, v); return v; }
      case "forof": {
        const it = this.ev(st.iter, scope);
        const list = Array.isArray(it) ? it : typeof it === "string" ? [...it] : it instanceof Map || it instanceof Set ? [...it] : undefined;
        if (!list) throw new JsError("for…of needs an array");
        let v = last;
        for (const item of list) { const inner: Scope = { vars: new Map([[st.name, { v: item, c: false }]]), parent: scope }; v = this.exec(st.body, inner, v); }
        return v;
      }
    }
  }
  private truthy(v: unknown) { return Boolean(v); }

  private lookup(name: string, scope: Scope): unknown {
    for (let s: Scope | undefined = scope; s; s = s.parent) if (s.vars.has(name)) return s.vars.get(name)!.v;
    if (Object.hasOwn(this.env, name)) return this.env[name];
    if (Object.hasOwn(this.g, name)) return this.g[name];
    throw new JsError(`${name} is not defined`);
  }
  private setVar(name: string, v: unknown, scope: Scope) {
    for (let s: Scope | undefined = scope; s; s = s.parent) {
      const cell = s.vars.get(name);
      if (cell) { if (cell.c) throw new JsError(`${name} is a constant`); cell.v = v; return; }
    }
    throw new JsError(`${name} is not declared`);
  }

  private key(p: Node | string, scope: Scope): PropertyKey {
    const k = typeof p === "string" ? p : this.ev(p, scope);
    const s = typeof k === "number" ? k : String(k);
    if (typeof s === "string" && BLOCKED.has(s)) throw new JsError(`${s} is not allowed`);
    return s;
  }

  /** Reads `obj[key]`: own data of plain values, `length`, and the allowed methods bound to their receiver. */
  private get(obj: unknown, key: PropertyKey): unknown {
    if (obj === null || obj === undefined) throw new JsError(`cannot read ${String(key)} of ${obj}`);
    if (typeof obj === "string") {
      if (key === "length") return obj.length;
      if (typeof key === "number" || /^\d+$/.test(String(key))) return obj[Number(key)];
      if (STRING_METHODS.has(String(key))) return this.native((obj as never as Record<string, (...a: unknown[]) => unknown>)[String(key)]!, obj, true);
      return undefined;
    }
    if (typeof obj === "number") return NUMBER_METHODS.has(String(key)) ? this.native((Number.prototype as unknown as Record<string, (...a: unknown[]) => unknown>)[String(key)]!, obj) : undefined;
    if (typeof obj === "boolean") return key === "toString" ? () => String(obj) : undefined;
    if (Array.isArray(obj)) {
      if (key === "length") return obj.length;
      if (typeof key === "number" || /^\d+$/.test(String(key))) return obj[Number(key)];
      if (ARRAY_METHODS.has(String(key))) return this.native((Array.prototype as unknown as Record<string, (...a: unknown[]) => unknown>)[String(key)]!, obj);
      return undefined;
    }
    if (obj instanceof Date) return DATE_METHODS.has(String(key)) ? this.native((Date.prototype as unknown as Record<string, (...a: unknown[]) => unknown>)[String(key)]!, obj) : undefined;
    if (obj instanceof Intl.NumberFormat || obj instanceof Intl.DateTimeFormat) return key === "format" ? (v: unknown) => (obj as Intl.NumberFormat).format(v as number) : undefined;
    if (typeof obj === "function") return Object.hasOwn(obj, key) ? (obj as unknown as Record<PropertyKey, unknown>)[key] : undefined;
    if (typeof obj === "object") return Object.hasOwn(obj, key) ? (obj as Record<PropertyKey, unknown>)[key] : obj === Math ? (Math as unknown as Record<PropertyKey, unknown>)[key] : undefined;
    return undefined;
  }
  private native(fn: (...a: unknown[]) => unknown, self: unknown, isString = false) {
    return (...a: unknown[]) => {
      this.tick();
      const r = fn.apply(self, a);
      if (isString && typeof r === "string" && r.length > MAX_STR) throw new JsError("string too long");
      if (Array.isArray(r) && r.length > 50_000) throw new JsError("array too long");
      return r;
    };
  }
  private set(obj: unknown, key: PropertyKey, v: unknown) {
    if (obj === null || typeof obj !== "object" || obj === Math || Object.isFrozen(obj)) throw new JsError(`cannot set ${String(key)}`);
    (obj as Record<PropertyKey, unknown>)[key] = v;
  }

  private closure(fn: Extract<Node, { t: "fn" }>, scope: Scope): Closure {
    const self = this;
    const f = function (...args: unknown[]) {
      self.tick();
      const vars = new Map<string, { v: unknown; c: boolean }>(fn.params.map((p, i) => [p, { v: args[i], c: false }]));
      if (fn.rest) vars.set(fn.rest, { v: args.slice(fn.params.length), c: false });
      const inner: Scope = { vars, parent: scope };
      if (fn.expr) return self.ev(fn.body as Node, inner);
      try { for (const st of fn.body as Stmt[]) self.exec(st, inner, undefined); } catch (e) { if (e instanceof Return) return e.value; throw e; }
      return undefined;
    } as Closure;
    f.__ct = true;
    return f;
  }

  private spreadList(items: (Node | { t: "spread"; arg: Node })[], scope: Scope): unknown[] {
    const out: unknown[] = [];
    for (const it of items) {
      if (it.t === "spread") { const v = this.ev((it as { arg: Node }).arg, scope); if (!Array.isArray(v) && typeof v !== "string") throw new JsError("can only spread arrays"); out.push(...v); }
      else out.push(this.ev(it as Node, scope));
    }
    return out;
  }

  ev(n: Node, scope: Scope): unknown {
    this.tick();
    switch (n.t) {
      case "num": case "str": case "lit": return n.v;
      case "id": return this.lookup(n.name, scope);
      case "tpl": {
        let s = n.quasis[0] ?? "";
        n.exprs.forEach((e, i) => { s += str(this.ev(e, scope)) + (n.quasis[i + 1] ?? ""); });
        if (s.length > MAX_STR) throw new JsError("string too long");
        return s;
      }
      case "arr": return this.spreadList(n.items, scope);
      case "obj": {
        const o: Record<string, unknown> = {};
        for (const p of n.props) {
          if ("t" in p && p.t === "spread") { const v = this.ev(p.arg, scope); if (v && typeof v === "object") Object.assign(o, v); continue; }
          const pp = p as { key: Node | string; value: Node };
          const k = String(this.key(pp.key, scope));
          o[k] = this.ev(pp.value, scope);
        }
        return o;
      }
      case "member": {
        const obj = this.ev(n.obj, scope);
        if (n.optional && (obj === null || obj === undefined)) return undefined;
        return this.get(obj, this.key(n.prop, scope));
      }
      case "call": {
        let fn: unknown, self: unknown;
        if (n.callee.t === "member") {
          self = this.ev(n.callee.obj, scope);
          if (n.callee.optional && (self === null || self === undefined)) return undefined;
          fn = this.get(self, this.key(n.callee.prop, scope));
        } else fn = this.ev(n.callee, scope);
        if (n.optional && (fn === null || fn === undefined)) return undefined;
        if (typeof fn !== "function") throw new JsError("not a function");
        const args = this.spreadList(n.args, scope);
        return (fn as (...a: unknown[]) => unknown)(...args);
      }
      case "new": {
        const name = n.callee.t === "id" ? n.callee.name : n.callee.t === "member" && n.callee.obj.t === "id" && typeof n.callee.prop === "string" ? `${n.callee.obj.name}.${n.callee.prop}` : "";
        if (!NEWABLE.has(name)) throw new JsError(`new ${name || "?"} is not supported`);
        const args = n.args.map((a) => this.ev(a, scope));
        if (name === "Date") return makeDate(...args);
        if (name === "Intl.NumberFormat") return new Intl.NumberFormat(...(args as [string]));
        return new Intl.DateTimeFormat(...(args as [string]));
      }
      case "unary": {
        if (n.op === "typeof") { if (n.arg.t === "id") { try { return typeOf(this.lookup(n.arg.name, scope)); } catch { return "undefined"; } } return typeOf(this.ev(n.arg, scope)); }
        if (n.op === "delete") { if (n.arg.t !== "member") return true; const o = this.ev(n.arg.obj, scope); if (o && typeof o === "object" && !Object.isFrozen(o)) delete (o as Record<PropertyKey, unknown>)[this.key(n.arg.prop, scope)]; return true; }
        const v = this.ev(n.arg, scope);
        switch (n.op) { case "!": return !v; case "-": return -(v as number); case "+": return +(v as number); case "~": return ~(v as number); default: return undefined; }
      }
      case "update": {
        const old = Number(this.ev(n.arg, scope));
        const nv = n.op === "++" ? old + 1 : old - 1;
        this.store(n.arg, nv, scope);
        return n.prefix ? nv : old;
      }
      case "logic": {
        const l = this.ev(n.l, scope);
        if (n.op === "&&") return l ? this.ev(n.r, scope) : l;
        if (n.op === "||") return l ? l : this.ev(n.r, scope);
        return l === null || l === undefined ? this.ev(n.r, scope) : l;
      }
      case "bin": return binop(n.op, this.ev(n.l, scope), this.ev(n.r, scope));
      case "cond": return this.truthy(this.ev(n.test, scope)) ? this.ev(n.yes, scope) : this.ev(n.no, scope);
      case "assign": {
        let v: unknown;
        if (n.op === "=") v = this.ev(n.value, scope);
        else if (n.op === "??=" || n.op === "||=" || n.op === "&&=") {
          const cur = this.ev(n.target, scope);
          if (n.op === "??=" ? cur !== null && cur !== undefined : n.op === "||=" ? cur : !cur) return cur;
          v = this.ev(n.value, scope);
        } else v = binop(n.op.slice(0, -1), this.ev(n.target, scope), this.ev(n.value, scope));
        this.store(n.target, v, scope);
        return v;
      }
      case "fn": return this.closure(n, scope);
      case "seq": { let v: unknown; for (const e of n.list) v = this.ev(e, scope); return v; }
    }
  }
  private store(target: Node, v: unknown, scope: Scope) {
    if (target.t === "id") this.setVar(target.name, v, scope);
    else if (target.t === "member") this.set(this.ev(target.obj, scope), this.key(target.prop, scope), v);
    else throw new JsError("invalid assignment target");
  }
}

const typeOf = (v: unknown) => (v === null ? "object" : typeof v);
function str(v: unknown): string {
  if (v === null) return "null";
  if (v === undefined) return "undefined";
  if (typeof v === "object" && !(v instanceof Date)) return Array.isArray(v) ? v.map((x) => (x === null || x === undefined ? "" : str(x))).join(",") : "[object Object]";
  return String(v);
}
function binop(op: string, a: unknown, b: unknown): unknown {
  const x = a as number, y = b as number;
  switch (op) {
    case "+": { const r = typeof a === "string" || typeof b === "string" || (typeof a === "object" && a !== null) || (typeof b === "object" && b !== null) ? str(a) + str(b) : x + y; if (typeof r === "string" && r.length > MAX_STR) throw new JsError("string too long"); return r; }
    case "-": return x - y; case "*": return x * y; case "/": return x / y; case "%": return x % y; case "**": return x ** y;
    case "==": return a == b; case "!=": return a != b; case "===": return a === b; case "!==": return a !== b;
    case "<": return x < y; case ">": return x > y; case "<=": return x <= y; case ">=": return x >= y;
    case "&": return x & y; case "|": return x | y; case "^": return x ^ y; case "<<": return x << y; case ">>": return x >> y; case ">>>": return x >>> y;
    case "in": return b !== null && typeof b === "object" && Object.hasOwn(b, String(a));
    case "instanceof": return false;
    default: throw new JsError(`operator ${op} is not supported`);
  }
}
