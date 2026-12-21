// The original runs `[[[ javascript ]]]` templates with `new Function`. A plugin can't evaluate code, so this is a
// small expression interpreter for the common shapes: `return a.b.c`, string/number literals, `+ - * /`, parentheses,
// `?:` and a few methods (`toFixed`, `toUpperCase`, `toLowerCase`, `trim`, `toString`, `round` via Math.round).
type Tok = { t: "num" | "str" | "id" | "op"; v: string };

const tokenize = (src: string): Tok[] => {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i]!;
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(src[i + 1] ?? ""))) { let j = i + 1; while (j < src.length && /[0-9.]/.test(src[j]!)) j++; out.push({ t: "num", v: src.slice(i, j) }); i = j; continue; }
    if (c === "'" || c === '"' || c === "`") {
      let j = i + 1, s = "";
      while (j < src.length && src[j] !== c) { if (src[j] === "\\") j++; s += src[j] ?? ""; j++; }
      if (j >= src.length) throw new Error("string");
      out.push({ t: "str", v: s }); i = j + 1; continue;
    }
    if (/[A-Za-z_$]/.test(c)) { let j = i + 1; while (j < src.length && /[A-Za-z0-9_$]/.test(src[j]!)) j++; out.push({ t: "id", v: src.slice(i, j) }); i = j; continue; }
    const two = src.slice(i, i + 2);
    if (["==", "!=", "<=", ">=", "&&", "||", "??"].includes(two)) { out.push({ t: "op", v: two }); i += 2; continue; }
    if ("+-*/%()[].,?:<>!".includes(c)) { out.push({ t: "op", v: c }); i++; continue; }
    throw new Error("char");
  }
  return out;
};

type Val = unknown;
const FORBIDDEN = new Set(["__proto__", "constructor", "prototype"]);

export function evalExpression(src: string, scope: Record<string, Val>): Val {
  const toks = tokenize(src);
  let p = 0;
  const peek = () => toks[p];
  const isOp = (v: string) => peek()?.t === "op" && peek()!.v === v;
  const eat = (v: string) => { if (!isOp(v)) throw new Error(`expected ${v}`); p++; };
  const num = (v: Val) => Number(v);
  const ternary = (): Val => {
    const c = or();
    if (isOp("?")) { p++; const a = ternary(); eat(":"); const b = ternary(); return c ? a : b; }
    return c;
  };
  const or = (): Val => { let l = and(); while (isOp("||") || isOp("??")) { const op = toks[p++]!.v; const r = and(); l = op === "||" ? l || r : l ?? r; } return l; };
  const and = (): Val => { let l = eq(); while (isOp("&&")) { p++; const r = eq(); l = l && r; } return l; };
  const eq = (): Val => { let l = rel(); while (isOp("==") || isOp("!=")) { const op = toks[p++]!.v; const r = rel(); l = op === "==" ? l == r : l != r; } return l; };
  const rel = (): Val => { let l = add(); while (isOp("<") || isOp(">") || isOp("<=") || isOp(">=")) { const op = toks[p++]!.v; const r = add(); l = op === "<" ? num(l) < num(r) : op === ">" ? num(l) > num(r) : op === "<=" ? num(l) <= num(r) : num(l) >= num(r); } return l; };
  const add = (): Val => {
    let l = mul();
    while (isOp("+") || isOp("-")) { const op = toks[p++]!.v; const r = mul(); l = op === "+" ? (typeof l === "string" || typeof r === "string" ? `${l ?? ""}${r ?? ""}` : num(l) + num(r)) : num(l) - num(r); }
    return l;
  };
  const mul = (): Val => { let l = unary(); while (isOp("*") || isOp("/") || isOp("%")) { const op = toks[p++]!.v; const r = unary(); l = op === "*" ? num(l) * num(r) : op === "/" ? num(l) / num(r) : num(l) % num(r); } return l; };
  const unary = (): Val => { if (isOp("-")) { p++; return -num(unary()); } if (isOp("!")) { p++; return !unary(); } return postfix(); };
  const args = (): Val[] => { const a: Val[] = []; eat("("); while (!isOp(")")) { a.push(ternary()); if (isOp(",")) p++; else break; } eat(")"); return a; };
  const method = (obj: Val, name: string, a: Val[]): Val => {
    if (typeof obj === "number") {
      if (name === "toFixed") return obj.toFixed(Math.max(0, Math.min(20, num(a[0] ?? 0))));
      if (name === "toString") return String(obj);
    }
    if (typeof obj === "string") {
      if (name === "toUpperCase") return obj.toUpperCase();
      if (name === "toLowerCase") return obj.toLowerCase();
      if (name === "trim") return obj.trim();
      if (name === "toString") return obj;
      if (name === "replace" && typeof a[0] === "string") return obj.replace(a[0], String(a[1] ?? ""));
      if (name === "substr" || name === "substring" || name === "slice") return obj.slice(num(a[0] ?? 0), a[1] === undefined ? undefined : name === "substr" ? num(a[0] ?? 0) + num(a[1]) : num(a[1]));
    }
    throw new Error("method");
  };
  const postfix = (): Val => {
    const t = toks[p++];
    if (!t) throw new Error("end");
    let v: Val;
    if (t.t === "num") v = Number(t.v);
    else if (t.t === "str") v = t.v;
    else if (t.t === "op" && t.v === "(") { v = ternary(); eat(")"); }
    else if (t.t === "id") {
      if (t.v === "true") v = true; else if (t.v === "false") v = false; else if (t.v === "null" || t.v === "undefined") v = undefined;
      else if (t.v === "Math" && isOp(".")) {
        p++; const fn = toks[p++]?.v ?? ""; const a = args();
        const x = num(a[0]);
        v = fn === "round" ? Math.round(x) : fn === "floor" ? Math.floor(x) : fn === "ceil" ? Math.ceil(x) : fn === "abs" ? Math.abs(x) : fn === "min" ? Math.min(...a.map(num)) : fn === "max" ? Math.max(...a.map(num)) : (() => { throw new Error("math"); })();
      } else if (t.v === "Number" || t.v === "parseFloat" || t.v === "parseInt") { const a = args(); v = t.v === "parseInt" ? parseInt(String(a[0]), 10) : Number(a[0]); }
      else if (t.v === "String") { v = String(args()[0]); }
      else if (Object.prototype.hasOwnProperty.call(scope, t.v)) v = scope[t.v];
      else throw new Error(`unknown ${t.v}`);
    } else throw new Error("token");
    for (;;) {
      if (isOp(".") || (isOp("?") && toks[p + 1]?.v === "." )) {
        if (isOp("?")) p++;
        p++;
        const name = toks[p++]?.v ?? "";
        if (FORBIDDEN.has(name)) throw new Error("forbidden");
        if (isOp("(")) v = method(v, name, args());
        else if (name === "length" && (typeof v === "string" || Array.isArray(v))) v = v.length;
        else v = v !== null && typeof v === "object" && Object.prototype.hasOwnProperty.call(v, name) ? (v as Record<string, Val>)[name] : undefined;
      } else if (isOp("[")) {
        p++; const k = ternary(); eat("]");
        const key = String(k);
        if (FORBIDDEN.has(key)) throw new Error("forbidden");
        v = v !== null && typeof v === "object" && (Array.isArray(v) ? /^\d+$/.test(key) : Object.prototype.hasOwnProperty.call(v, key)) ? (v as Record<string, Val>)[key] : undefined;
      } else break;
    }
    return v;
  };
  const r = ternary();
  if (p < toks.length) throw new Error("trailing");
  return r;
}

/** Fills each `[[[ ... ]]]` of `text` (the original's syntax); a block this interpreter can't run becomes `error`, like the original's. */
export function fillJs(text: string, scope: Record<string, Val>): string {
  return text.replace(/\[\[\[([\s\S]*?)\]\]\]/g, (_m, code: string) => {
    try {
      let c = code.trim().replace(/;\s*$/, "").trim();
      if (c.includes(";") || /\b(let|const|var|if|for|function|=>)\b/.test(c)) throw new Error("statements");
      c = c.replace(/^return\s+/, "");
      const v = evalExpression(c, scope);
      return v === undefined || v === null ? "" : typeof v === "number" ? String(v) : String(v);
    } catch { return "error"; }
  });
}
