import type { HassEntity } from "@homatic/sdk";
import { clamp, colourOf, isObj, numOf, objs, str, type Obj } from "./util.ts";

export type Ents = Record<string, HassEntity>;

// ---- time period (Grafana style: now-1d/d+7h) ---------------------------------------------------------------------

const startOf = (t: number, u: string): number => {
  const d = new Date(t);
  if (u === "d") d.setHours(0, 0, 0, 0);
  else if (u === "w") { d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); }
  else if (u === "M") { d.setHours(0, 0, 0, 0); d.setDate(1); }
  else if (u === "y") { d.setHours(0, 0, 0, 0); d.setMonth(0, 1); }
  return d.getTime();
};
const shift = (t: number, n: number, u: string): number => {
  const d = new Date(t);
  if (u === "M") d.setMonth(d.getMonth() + n); else if (u === "y") d.setFullYear(d.getFullYear() + n);
  else if (u === "w") d.setDate(d.getDate() + 7 * n); else if (u === "d") d.setDate(d.getDate() + n);
  else return t + n * ({ s: 1000, m: 60_000, h: 3_600_000 } as Record<string, number>)[u]!;
  return d.getTime();
};
/** `now`, `now-5m`, `now/d`, `now-1d/d+23h` ...; undefined for anything else. */
export function parseTime(text: unknown, now: number): number | undefined {
  const s = str(text);
  if (!s || !s.startsWith("now")) return undefined;
  let t = now, rest = s.slice(3);
  while (rest) {
    const m = /^([+-])(\d+)([smhdwMy])/.exec(rest), r = /^\/([dwMy])/.exec(rest);
    if (m) { t = shift(t, (m[1] === "-" ? -1 : 1) * Number(m[2]), m[3]!); rest = rest.slice(m[0].length); }
    else if (r) { t = startOf(t, r[1]!); rest = rest.slice(r[0].length); }
    else return undefined;
  }
  return t;
}

// ---- units -----------------------------------------------------------------------------------------------------------

const PREFIX: Record<string, number> = { m: 1e-3, "": 1, k: 1e3, M: 1e6, G: 1e9, T: 1e12 };
const BASES = /^(Wh|W|J|L|g|B|V|A|VA|var|Pa|bar|l|m³)$/;
export function splitUnit(unit: string): { prefix: string; base: string } {
  const m = /^(m|k|M|G|T)(Wh|W|J|L|g|B|V|A|VA|var|Pa|bar|l|m³)$/.exec(unit);
  return m ? { prefix: m[1]!, base: m[2]! } : { prefix: "", base: unit };
}
/** A value with its unit moved to `target` prefix (`auto` picks it per value). */
export function withPrefix(value: number, unit: string, target: string): { value: number; unit: string } {
  const { prefix, base } = splitUnit(unit);
  if (!BASES.test(base) || !(prefix in PREFIX)) return { value, unit };
  const baseValue = value * PREFIX[prefix]!;
  if (target === "auto") {
    const abs = Math.abs(baseValue);
    const p = abs >= 1e12 ? "T" : abs >= 1e9 ? "G" : abs >= 1e6 ? "M" : abs >= 1e3 ? "k" : abs > 0 && abs < 1 ? "m" : "";
    return { value: baseValue / PREFIX[p]!, unit: `${p}${base}` };
  }
  if (target in PREFIX) return { value: baseValue / PREFIX[target]!, unit: `${target}${base}` };
  return { value, unit };
}
export const kwhOf = (value: number, unit: string): number | undefined => (unit === "kWh" ? value : unit === "Wh" ? value / 1000 : unit === "MWh" ? value * 1000 : unit === "GWh" ? value * 1e6 : undefined);

// ---- nodes ---------------------------------------------------------------------------------------------------------------

export interface Node {
  id: string; entity: string; def: Obj; section: number; type: string; name: string; icon?: string; unit: string; color: string;
  value: number; base: number; order: number;
}
export interface Link { source: string; target: string; value?: string; flow: number }

export function hashColor(id: string): string {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const hue = h % 360, s = 0.55, l = 0.5, a = s * Math.min(l, 1 - l);
  const f = (n: number) => { const k = (n + hue / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); };
  return `#${f(0)}${f(8)}${f(4)}`;
}
export function nodeColor(def: Obj, value: number, id: string): string {
  const c = def.color;
  if (isObj(c)) {
    for (const [name, r] of Object.entries(c)) {
      if (!isObj(r)) continue;
      const from = numOf(r.from), to = numOf(r.to);
      if ((from === undefined || value >= from) && (to === undefined || value <= to)) return colourOf(name) ?? "accent";
    }
    return "accent";
  }
  if (str(c) === "random") return hashColor(id);
  return colourOf(c) ?? "accent";
}

export function applyFilters(v: number, filters: unknown): number {
  let x = v;
  for (const f of objs(filters)) {
    const m = numOf(f.multiply), d = numOf(f.divide), o = numOf(f.offset);
    if (m !== undefined) x *= m; else if (d !== undefined && d !== 0) x /= d; else if (o !== undefined) x += o;
  }
  return x;
}

export interface Graph { nodes: Node[]; links: Link[]; cyclic: boolean }
/** Resolves links (drops loops), assigns flows from the nodes' values and handles the special node types. */
export function buildGraph(nodes: Node[], rawLinks: Obj[], linkValues: Map<string, number>, config: Obj): Graph {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  let cyclic = false;
  const links: Link[] = [];
  // Drop links to unknown nodes, backwards links and loops.
  const reach = (from: string, to: string, seen = new Set<string>()): boolean => from === to || (!seen.has(from) && (seen.add(from), links.filter((l) => l.source === from).some((l) => reach(l.target, to, seen))));
  for (const l of rawLinks) {
    const s = str(l.source), t = str(l.target);
    if (!s || !t || !byId.has(s) || !byId.has(t)) continue;
    if (reach(t, s)) { cyclic = true; continue; }
    links.push({ source: s, target: t, value: str(l.value), flow: 0 });
  }
  const parents = (id: string) => links.filter((l) => l.target === id), children = (id: string) => links.filter((l) => l.source === id);
  const order = [...nodes].sort((a, b) => a.section - b.section || a.order - b.order);
  const reconcile = (n: Node, side: "children" | "parents") => {
    const r = isObj(n.def[`${side}_sum`]) ? (n.def[`${side}_sum`] as Obj) : undefined;
    if (!r) return;
    const others = (side === "children" ? children(n.id) : parents(n.id)).map((l) => byId.get(side === "children" ? l.target : l.source)!);
    const sum = others.reduce((a, o) => a + o.base, 0);
    const be = str(r.should_be) ?? "equal", to = str(r.reconcile_to) ?? "max";
    const bad = be === "equal" ? sum !== n.base : be === "equal_or_less" ? sum > n.base : sum < n.base;
    if (!bad) return;
    const target = to === "min" ? Math.min(sum, n.base) : to === "mean" ? (sum + n.base) / 2 : to === "latest" ? n.base : Math.max(sum, n.base);
    n.value = target;
    if (sum > 0 && sum !== target) for (const o of others) o.value = o.base * (target / sum);
  };
  for (const n of nodes) { n.value = n.base; }
  for (const n of order) { reconcile(n, "children"); reconcile(n, "parents"); }
  // The remaining-state nodes only need their neighbours' own values.
  for (const n of order) {
    if (n.type === "remaining_parent_state") {
      const p = parents(n.id)[0], parent = p ? byId.get(p.source) : undefined;
      if (parent) n.value = Math.max(0, parent.value - children(parent.id).filter((l) => l.target !== n.id).reduce((a, l) => a + byId.get(l.target)!.value, 0));
    } else if (n.type === "remaining_child_state") {
      const kids = children(n.id).map((l) => byId.get(l.target)!);
      n.value = Math.max(0, kids.reduce((a, k) => a + k.value - parents(k.id).filter((l) => l.source !== n.id).reduce((x, l) => x + byId.get(l.source)!.value, 0), 0));
    }
  }
  for (const n of order) {
    if (n.type === "passthrough") n.value = parents(n.id).reduce((a, l) => a + l.flow, 0);
    else if (n.type === "remaining_parent_state") {
      const p = parents(n.id)[0];
      const parent = p ? byId.get(p.source) : undefined;
      if (parent) n.value = Math.max(0, parent.value - children(parent.id).filter((l) => l.target !== n.id).reduce((a, l) => a + byId.get(l.target)!.value, 0));
    } else if (n.type === "remaining_child_state") {
      const kids = children(n.id).map((l) => byId.get(l.target)!);
      n.value = Math.max(0, kids.reduce((a, k) => a + k.value - parents(k.id).filter((l) => l.source !== n.id).reduce((s, l) => s + byId.get(l.source)!.value, 0), 0));
    }
    // allocate this node's value to its children
    const out = children(n.id);
    // What a child wants: its value; a passthrough wants what its own children want.
    const want = (k: Node, seen = new Set<string>()): number => (k.type === "passthrough" && !seen.has(k.id) ? (seen.add(k.id), children(k.id).reduce((a, l) => a + (l.value && linkValues.has(l.value) ? linkValues.get(l.value)! : want(byId.get(l.target)!, seen)), 0)) : k.value);
    const demand = out.map((l) => {
      if (l.value && linkValues.has(l.value)) return Math.max(0, linkValues.get(l.value)!);
      const kid = byId.get(l.target)!;
      const ps = parents(kid.id).map((p) => byId.get(p.source)!).reduce((a, p) => a + Math.max(p.value, 0), 0);
      return ps > 0 ? want(kid) * (n.value / ps) : 0;
    });
    const total = demand.reduce((a, b) => a + b, 0), k = total > n.value && total > 0 ? n.value / total : 1;
    out.forEach((l, i) => { l.flow = demand[i]! * k; });
  }
  void config;
  return { nodes, links, cyclic };
}

// ---- layout (flow axis u, cross axis v) ---------------------------------------------------------------------------

export interface Box { id: string; section: number; u: number; v: number; size: number }
export interface Ribbon { link: Link; u0: number; u1: number; vs: number; vt: number; w: number }
export interface LayoutOpts { flow: number; cross: number; thickness: number; minBox: number; gap: number; margin: number; scale?: number; sortBy?: string; sortDir?: string; sectionSort: (s: number) => { by?: string; dir?: string; group?: boolean } }

export function layoutGraph(g: Graph, o: LayoutOpts): { boxes: Map<string, Box>; ribbons: Ribbon[]; k: number } {
  const shown = g.nodes.filter((n) => n.value > 0);
  const secs = [...new Set(shown.map((n) => n.section))].sort((a, b) => a - b);
  const bySec = new Map<number, Node[]>();
  for (const s of secs) {
    let list = shown.filter((n) => n.section === s).sort((a, b) => a.order - b.order);
    const cfg = o.sectionSort(s);
    const by = cfg.by ?? o.sortBy;
    if (by === "state") {
      const dir = (cfg.dir ?? o.sortDir ?? "desc") === "asc" ? 1 : -1;
      if (cfg.group) { const pos = (n: Node) => g.links.filter((l) => l.target === n.id).map((l) => shown.findIndex((x) => x.id === l.source)).reduce((a, b) => Math.min(a, b), 1e9); list = list.sort((a, b) => pos(a) - pos(b) || dir * (a.value - b.value)); }
      else list = list.sort((a, b) => dir * (a.value - b.value));
    }
    bySec.set(s, list);
  }
  const dynamic = Math.min(...secs.map((s) => { const l = bySec.get(s)!; const sum = l.reduce((a, n) => a + n.value, 0); return sum > 0 ? (o.cross - o.gap * (l.length - 1)) / sum : Infinity; }));
  let k = Number.isFinite(dynamic) ? dynamic : 1;
  if (o.scale && o.scale > 0) { const st = o.cross / o.scale; k = Math.min(st, k); }
  const boxes = new Map<string, Box>();
  const n = secs.length;
  secs.forEach((s, i) => {
    const u = n > 1 ? (i * (o.flow - o.thickness)) / (n - 1) : 0;
    let v = 0;
    for (const nd of bySec.get(s)!) { const size = Math.max(o.minBox, nd.value * k); boxes.set(nd.id, { id: nd.id, section: s, u, v, size }); v += size + o.gap; }
  });
  const outOff = new Map<string, number>(), inOff = new Map<string, number>();
  const live = g.links.filter((l) => l.flow > 0 && boxes.has(l.source) && boxes.has(l.target));
  const ribbons: Ribbon[] = [];
  const tmp = live.map((l) => ({ l, w: Math.max(0.5, l.flow * k) }));
  const startV = new Map<Link, number>();
  for (const { l, w } of [...tmp].sort((a, b) => boxes.get(a.l.target)!.v - boxes.get(b.l.target)!.v)) { const b = boxes.get(l.source)!; const off = outOff.get(l.source) ?? 0; outOff.set(l.source, off + w); startV.set(l, b.v + off); }
  for (const { l, w } of [...tmp].sort((a, b) => boxes.get(a.l.source)!.v - boxes.get(b.l.source)!.v)) {
    const s = boxes.get(l.source)!, t = boxes.get(l.target)!; const off = inOff.get(l.target) ?? 0; inOff.set(l.target, off + w);
    ribbons.push({ link: l, u0: s.u + o.thickness + o.margin, u1: t.u - o.margin, vs: startV.get(l)!, vt: t.v + off, w });
  }
  return { boxes, ribbons, k };
}

export const ribbonPath = (r: Ribbon, map: (u: number, v: number) => string): string => {
  const um = (r.u0 + r.u1) / 2;
  return `M${map(r.u0, r.vs)}C${map(um, r.vs)} ${map(um, r.vt)} ${map(r.u1, r.vt)}L${map(r.u1, r.vt + r.w)}C${map(um, r.vt + r.w)} ${map(um, r.vs + r.w)} ${map(r.u0, r.vs + r.w)}Z`;
};
export const clampNum = clamp;
