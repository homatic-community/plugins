import { useState, type ReactNode } from "react";
import { HStack, Icon, Path, Pressable, Text, VStack, ZStack, entityIcon, useAction, useConfig, useEntities, useLayout, useLocale, type HassEntity, type HomaticError } from "@homatic/sdk";
import { EM as EMS, arcD, at, circle, clamp, colourOf, entityUnit, fontSizeOf, indexOf, isObj, numOf, round2, stopColor, stopsOf, str, type Obj } from "./model.ts";
import { resolveConfig } from "./resolve.ts";
import { Control, Sparkline, type Ctx, type Ent } from "./tools.tsx";
import { strings } from "./strings.ts";

const list = (v: unknown): Obj[] => (Array.isArray(v) ? v.filter(isObj) : []);
const ZPOS: Record<string, number> = { arcs: 100, rectangles: 200, polygons: 250, circles: 300, horseshoes: 400, lines: 500, icons: 600, sparklines: 650, areas: 700, names: 800, states: 900, texts: 1000, controls: 1100 };

export default function FlexHorseshoeCard() {
  const raw = useConfig<Obj>();
  const config = resolveConfig(raw);
  const { language } = useLocale();
  const s = strings(language);
  const { width } = useLayout();
  const all = useEntities();
  const run = useAction();
  const [failed, setFailed] = useState<string | null>(null);
  const [locals, setLocals] = useState<Record<string, string>>({});

  const byId = new Map(all.map((x) => [x.entity_id, x]));
  const defs = (Array.isArray(config.entities) ? config.entities : []).map((x) => (typeof x === "string" ? { entity: x } : isObj(x) ? x : undefined)).filter((x): x is Obj => !!x && !!str(x.entity));
  if (!defs.length) return <Text color="error">{s.noEntities}</Text>;
  if (config.layout !== undefined && !isObj(config.layout)) return <Text color="error">{s.badLayout}</Text>;
  const layout: Obj = isObj(config.layout) ? config.layout : {};

  const ar = (() => { const t = str(String(layout.aspectratio ?? "")); if (!t) return 1; const m = /^(\d*\.?\d+)\s*(?:\/|:)\s*(\d*\.?\d+)$/.exec(t); const r = m ? Number(m[1]) / Number(m[2]) : numOf(t); return r && r > 0 ? clamp(r, 0.2, 5) : 1; })();
  const S = Math.round(clamp(width - 8, 120, 420)), H = Math.round(S / ar), u = H / 100; // u: points per card unit; the card is 100 * ar units wide and 100 high
  const common = { viewBox: `0 0 ${round2(100 * ar)} 100`, width: S, height: H } as const;
  const X = (x: number) => x * ar;
  const placed = (x: number, y: number) => ({ offsetX: Math.round((x / 100) * S - S / 2), offsetY: Math.round(y * u - H / 2) });

  const localEnt = (def: Obj): Ent => {
    const id = str(def.entity)!;
    const kind = id.split(".")[0]!;
    const state = locals[id] ?? (def.initial !== undefined ? String(def.initial) : kind === "fhs_input_boolean" ? "off" : kind === "fhs_input_select" && Array.isArray(def.options) ? String(def.options[0]) : "0");
    const e: HassEntity = { entity_id: id, state, attributes: { friendly_name: str(def.name) ?? id, min: numOf(def.min) ?? 0, max: numOf(def.max) ?? 100, step: numOf(def.step) ?? 1, unit_of_measurement: str(def.unit) ?? "", options: Array.isArray(def.options) ? def.options : [] }, last_changed: "", last_updated: "" };
    return { def, e, value: numOf(state), state, unit: str(def.unit) ?? "", name: e.attributes.friendly_name as string, local: true, id };
  };
  const entOf = (ref: unknown): Ent | undefined => {
    const i = indexOf(ref, defs);
    const def = i === undefined ? undefined : defs[i];
    if (!def) return undefined;
    const id = str(def.entity)!;
    if (id.startsWith("fhs_input_")) return localEnt(def);
    const e = byId.get(id);
    const attr = str(def.attribute);
    const raw2 = e ? (attr ? e.attributes[attr] : e.state) : undefined;
    const value = numOf(raw2);
    const dec = numOf(def.decimals) ?? (isObj(def.format) ? numOf(def.format.decimals_max) ?? numOf(def.format.decimals) : undefined);
    const state = raw2 === undefined || raw2 === null ? "" : value !== undefined && dec !== undefined ? value.toFixed(clamp(Math.round(dec), 0, 8)) : String(raw2);
    return { def, e, value, state, unit: typeof def.unit === "string" ? def.unit : attr ? "" : entityUnit(e), name: str(def.name) ?? String(e?.attributes.friendly_name ?? id), local: false, id };
  };
  const go = (action: unknown, entity: string | undefined) => {
    setFailed(null);
    if (!isObj(action) || action.action === "none") return;
    void run(action, entity).catch((err: HomaticError) => setFailed(s.failed(err.code)));
  };
  const sc = (t: Obj) => numOf(t._s) ?? 1;
  const ctx: Ctx = {
    S, H, u, ar, placed, entOf,
    setLocal: (id, v) => setLocals((l) => ({ ...l, [id]: v })),
    fail: (code) => setFailed(s.failed(code)),
    run: go,
    size: (v, def) => (numOf(v) ?? def) * u,
  };
  const tappable = (node: ReactNode, key: string, ent: Ent | undefined, tool: Obj): ReactNode => {
    const a = tool.tap_action ?? ent?.def.tap_action, h = tool.hold_action ?? ent?.def.hold_action, d = tool.double_tap_action ?? ent?.def.double_tap_action;
    return a || h || d ? <Pressable key={key} onPress={a ? () => go(a, ent?.id) : undefined} onLongPress={h ? () => go(h, ent?.id) : undefined} onDoubleTap={d ? () => go(d, ent?.id) : undefined}>{node}</Pressable> : node;
  };
  const styleOf = (tool: Obj) => (isObj(tool.styles) ? tool.styles : {});
  const colorFor = (tool: Obj, ent: Ent | undefined, key: "fill" | "color", def: string): string => {
    const st = styleOf(tool);
    const stops = stopsOf(tool.color_stops);
    const showStyle = isObj(tool.show) ? str(tool.show.item_style) ?? str(tool.show.style) : undefined;
    if (stops.length && ent && (showStyle === undefined || showStyle.startsWith("colorstop"))) {
      const c = stopColor(stops, ent.value, ent.state, showStyle === "colorstopinterpolated");
      if (c) return c;
    }
    return colourOf(st[key] ?? st.color ?? st.fill) ?? def;
  };

  const items: { z: number; node: ReactNode }[] = [];
  let n = 0;
  const add = (section: string, tool: Obj, node: ReactNode) => items.push({ z: (numOf(tool.zpos) ?? ZPOS[section]!) + (numOf(tool.dzpos) ?? 0) + n++ * 1e-6, node });
  const key = (p: string) => `${p}${n}`;

  // ---- shapes ----
  for (const r of list(layout.rectangles)) {
    const k = sc(r), st = styleOf(r), ent = r.entity_index !== undefined ? entOf(r.entity_index) : undefined;
    const w = (numOf(r.width) ?? 20) * k, h = (numOf(r.height) ?? 10) * k, x = X(numOf(r.xpos) ?? 50), y = numOf(r.ypos) ?? 50, rad = clamp((numOf(r.radius) ?? 0) * k, 0, Math.min(w, h) / 2);
    const x0 = x - w / 2, y0 = y - h / 2;
    const d = rad > 0 ? `M${round2(x0 + rad)} ${round2(y0)}L${round2(x0 + w - rad)} ${round2(y0)}A${rad} ${rad} 0 0 1 ${round2(x0 + w)} ${round2(y0 + rad)}L${round2(x0 + w)} ${round2(y0 + h - rad)}A${rad} ${rad} 0 0 1 ${round2(x0 + w - rad)} ${round2(y0 + h)}L${round2(x0 + rad)} ${round2(y0 + h)}A${rad} ${rad} 0 0 1 ${round2(x0)} ${round2(y0 + h - rad)}L${round2(x0)} ${round2(y0 + rad)}A${rad} ${rad} 0 0 1 ${round2(x0 + rad)} ${round2(y0)}Z` : `M${round2(x0)} ${round2(y0)}L${round2(x0 + w)} ${round2(y0)}L${round2(x0 + w)} ${round2(y0 + h)}L${round2(x0)} ${round2(y0 + h)}Z`;
    const fillStr = str(st.fill);
    const fill = fillStr === "none" ? undefined : colorFor(r, ent, "fill", colourOf(fillStr) ?? "none");
    add("rectangles", r, <Path key={key("rect")} d={d} fill={fill === "none" ? undefined : fill} stroke={colourOf(st.stroke)} strokeWidth={numOf(st["stroke-width"])} opacity={numOf(st.opacity)} {...common} />);
  }
  for (const c of list(layout.circles)) {
    const k = sc(c), st = styleOf(c), ent = c.entity_index !== undefined ? entOf(c.entity_index) : undefined;
    const rad = (numOf(c.radius_percent) ?? (numOf(c.radius) !== undefined ? numOf(c.radius)! / 2 : 10)) * k;
    const fillStr = str(st.fill);
    const fill = fillStr === "none" ? undefined : colorFor(c, ent, "fill", colourOf(fillStr) ?? "none");
    add("circles", c, <Path key={key("circ")} d={circle(X(numOf(c.xpos) ?? 50), numOf(c.ypos) ?? 50, rad)} fill={fill === "none" ? undefined : fill} stroke={colourOf(st.stroke)} strokeWidth={numOf(st["stroke-width"])} opacity={numOf(st.opacity)} {...common} />);
  }
  for (const l of list(layout.lines)) {
    const k = sc(l), st = styleOf(l);
    let x1 = X(numOf(l.xpos) ?? 50), y1 = numOf(l.ypos) ?? 50, x2 = x1, y2 = y1;
    const len = (numOf(l.length) ?? 20) * k;
    if (l.orientation === "vertical") { y1 += len / 2; y2 -= len / 2; }
    else if (l.orientation === "fromto") { const a = isObj(l.start) ? l.start : {}, b = isObj(l.end) ? l.end : {}; x1 = X(numOf(a.x) ?? numOf(l.x1) ?? 0); y1 = numOf(a.y) ?? numOf(l.y1) ?? 0; x2 = X(numOf(b.x) ?? numOf(l.x2) ?? 0); y2 = numOf(b.y) ?? numOf(l.y2) ?? 0; }
    else if (l.orientation === "horizontal") { x1 -= len / 2; x2 += len / 2; }
    else continue;
    add("lines", l, <Path key={key("line")} d={`M${round2(x1)} ${round2(y1)}L${round2(x2)} ${round2(y2)}`} stroke={colourOf(st.stroke) ?? "secondary"} strokeWidth={(numOf(st["stroke-width"]) ?? 1) * k} lineCap={st["stroke-linecap"] === "round" ? "round" : "butt"} opacity={numOf(st.opacity)} {...common} />);
  }
  for (const a of list(layout.arcs)) {
    const k = sc(a), st = styleOf(a);
    const r = clamp((numOf(a.radius) ?? 30) * k, 1, 200), start = numOf(a.start_angle) ?? numOf(a.start) ?? 0, end = numOf(a.end_angle) ?? numOf(a.end) ?? 180;
    const d = arcD(X(numOf(a.xpos) ?? 50), numOf(a.ypos) ?? 50, r, start, end - start);
    add("arcs", a, <Path key={key("arc")} d={d} stroke={colourOf(st.stroke) ?? "secondary"} strokeWidth={(numOf(st["stroke-width"]) ?? 2) * k} lineCap={st["stroke-linecap"] === "round" ? "round" : "butt"} opacity={numOf(st.opacity)} {...common} />);
  }
  for (const p of list(layout.polygons)) {
    const k = sc(p), st = styleOf(p);
    const pts = (Array.isArray(p.points) ? p.points : []).map((q) => (Array.isArray(q) ? q : isObj(q) ? [q.x, q.y] : [])).map((q) => [numOf(q[0]), numOf(q[1])] as const).filter((q): q is readonly [number, number] => q[0] !== undefined && q[1] !== undefined);
    if (pts.length < 3) continue;
    const cx = X(numOf(p.xpos) ?? 50) - 50 * ar * k + 0, cy = (numOf(p.ypos) ?? 50) - 50 * k;
    const d = pts.map(([px, py], i) => `${i ? "L" : "M"}${round2(cx + X(px) * k)} ${round2(cy + py * k)}`).join("") + "Z";
    const fillStr = str(st.fill);
    add("polygons", p, <Path key={key("poly")} d={d} fill={fillStr === "none" ? undefined : colourOf(fillStr) ?? "secondary"} stroke={colourOf(st.stroke)} strokeWidth={numOf(st["stroke-width"])} opacity={numOf(st.opacity)} {...common} />);
  }

  // ---- horseshoes ----
  for (const h of list(layout.horseshoes)) {
    const k = sc(h);
    const ent = entOf(h.entity_index);
    const cx = X(numOf(h.xpos) ?? 50), cy = numOf(h.yposc) ?? numOf(h.ypos) ?? 50;
    const r = clamp((numOf(h.radius) ?? 45) * k, 2, 200);
    const arc = clamp(numOf(h.arc_degrees) ?? 260, 10, 360);
    const start = numOf(h.start_angle) ?? 180 + (360 - arc) / 2;
    const sc2 = isObj(h.horseshoe_scale) ? h.horseshoe_scale : {};
    const min = numOf(sc2.min) ?? 0, maxRaw = numOf(sc2.max) ?? 100, max = maxRaw === min ? min + 1 : maxRaw;
    const stt = isObj(h.horseshoe_state) ? h.horseshoe_state : {};
    const wScale = clamp((numOf(sc2.width) ?? 6) * k, 0.5, 40), wState = clamp((numOf(stt.width) ?? numOf(sc2.width) ?? 6) * k, 0.5, 40);
    const show = isObj(h.show) ? h.show : {};
    const frac = (v: number) => clamp((v - min) / (max - min), 0, 1);
    const d = arcD(cx, cy, r, start, arc);
    const tag = key("hs");
    const parts: ReactNode[] = [];
    if (show.scale !== false) parts.push(<Path key={`${tag}s`} d={d} stroke={colourOf(sc2.color) ?? "secondary"} strokeWidth={wScale} opacity={numOf(sc2.opacity) ?? 0.25} lineCap="round" {...common} />);
    const stops = stopsOf(h.color_stops);
    const style = str(show.style) ?? (stops.length ? "colorstop" : "fixedcolor");
    const fixed = colourOf(stt.color) ?? colourOf(styleOf(h).stroke) ?? "accent";
    if (show.horseshoe !== false && ent?.value !== undefined) {
      const v = ent.value;
      const mode = str(h.bar_mode) ?? "normal";
      const zero = numOf(h.zero_ratio) ?? (mode === "bidirectional_symmetrical" ? 0.5 : frac(0));
      let a = 0, b = frac(v);
      if (mode === "absolute") b = clamp(Math.abs(v) / (max - 0 || 1), 0, 1);
      else if (mode === "bidirectional" || mode === "bidirectional_symmetrical" || mode === "bidirectional_linear") { a = Math.min(zero, frac(v)); b = Math.max(zero, frac(v)); }
      const color = style === "fixedcolor" ? fixed : stopColor(stops, v, ent.state, style === "colorstopinterpolated") ?? fixed;
      if (b > a) {
        if (style === "colorstopgradient" && stops.length) {
          const steps = Math.max(2, Math.ceil((b - a) * 40));
          for (let i = 0; i < steps; i++) {
            const f0 = a + ((b - a) * i) / steps, f1 = a + ((b - a) * (i + 1)) / steps;
            parts.push(<Path key={`${tag}g${i}`} d={d} stroke={stopColor(stops, min + ((f0 + f1) / 2) * (max - min), "", true) ?? fixed} strokeWidth={wState} trimStart={round2(f0)} trimEnd={round2(Math.min(1, f1 + 0.002))} lineCap="butt" {...common} />);
          }
        } else parts.push(<Path key={`${tag}f`} d={d} stroke={color} strokeWidth={wState} trimStart={round2(a)} trimEnd={round2(b)} lineCap="round" {...common} />);
      }
    }
    const tm = isObj(h.horseshoe_tickmarks) ? h.horseshoe_tickmarks : {};
    const showTm = isObj(show.tickmarks) ? show.tickmarks : show.tickmarks === true ? { major: true, minor: true } : {};
    const tr = (numOf(h.tickmarks_radius) ?? 43) * k;
    const ticks = (kind: "ticks_major" | "ticks_minor", on: boolean) => {
      const t = isObj(tm[kind]) ? tm[kind] : {};
      const step = numOf(t.ticksize) ?? (kind === "ticks_major" ? (max - min) / 10 : (max - min) / 50);
      if (!on || step <= 0) return [];
      const out: number[] = [];
      for (let v = min; v <= max + 1e-9 && out.length < 120; v += step) out.push(v);
      return out.map((v) => ({ v, len: (numOf(t.width) ?? (kind === "ticks_major" ? 4 : 2)) * k, thick: (numOf(t.thickness) ?? (kind === "ticks_major" ? 1 : 0.5)) * k, off: (numOf(t.offset) ?? 0) * k }));
    };
    const majorTicks = ticks("ticks_major", showTm.major === true), minorTicks = ticks("ticks_minor", showTm.minor === true);
    for (const [kind, list2] of [["minor", minorTicks], ["major", majorTicks]] as const) {
      if (!list2.length) continue;
      let dd = "";
      for (const t of list2) {
        const ang = start + frac(t.v) * arc;
        const [x1, y1] = at(cx, cy, tr + t.off, ang), [x2, y2] = at(cx, cy, tr + t.off + t.len, ang);
        dd += `M${round2(x1)} ${round2(y1)}L${round2(x2)} ${round2(y2)}`;
      }
      parts.push(<Path key={`${tag}t${kind}`} d={dd.slice(0, 8000)} stroke={colourOf(tm.color) ?? "secondary"} strokeWidth={list2[0]!.thick} {...common} />);
    }
    const labelsAt = str(show.labels_at) ?? "none";
    if (labelsAt !== "none") {
      const lb = isObj(h.horseshoe_labels) ? h.horseshoe_labels : {};
      const off = (numOf(lb.offset) ?? 10) * k;
      let vals: number[] = [];
      if (labelsAt === "minmax") vals = [min, max];
      else if (labelsAt === "minmax0") vals = [min, ...(min < 0 && max > 0 ? [0] : []), max];
      else if (labelsAt === "ticks_major") vals = ticks("ticks_major", true).map((t) => t.v);
      else if (labelsAt === "ticks_minor") vals = ticks("ticks_minor", true).map((t) => t.v);
      const size = Math.round(clamp(fontSizeOf(styleOf(lb)["font-size"], S, S * EMS), 8, 24));
      vals.slice(0, 40).forEach((v, i) => { const [x, y] = at(cx, cy, r - off, start + frac(v) * arc); parts.push(<Text key={`${tag}l${i}`} size={size} color={colourOf(lb.color) ?? "secondary"} lineLimit={1} {...placed((x / ar), y)}>{String(round2(v))}</Text>); });
    }
    add("horseshoes", h, <ZStack key={tag} width={S} height={H}>{parts}</ZStack>);
  }

  // ---- entity tools ----
  const textNode = (section: string, k: string, text: string, tool: Obj, ent: Ent | undefined, defEm: number, unit?: string) => {
    const st = styleOf(tool);
    const size = Math.round(clamp(fontSizeOf(st["font-size"], S, S * EMS * defEm) * sc(tool), 8, 96));
    const color = colorFor(tool, ent, "fill", colourOf(st.fill) ?? "primary");
    const x = numOf(tool.xpos) ?? 50, y = numOf(tool.ypos) ?? 50;
    const body = (
      <HStack spacing={1} align="bottom" {...placed(x, y)}>
        <Text size={size} weight={st["font-weight"] === "bold" ? "bold" : "regular"} color={color} opacity={numOf(st.opacity)} lineLimit={1} monospacedDigit>{text}</Text>
        {unit ? <Text size={Math.round(size * 0.5)} color={color} lineLimit={1}>{unit}</Text> : null}
      </HStack>
    );
    add(section, tool, tappable(body, k, ent, tool));
  };
  for (const t of list(layout.states)) {
    const ent = entOf(t.entity_index);
    if (!ent) continue;
    const show = isObj(t.show) ? t.show : {};
    const unitMode = str(show.uom) ?? "end";
    const dec = isObj(t.format) ? numOf(t.format.decimals) ?? numOf(t.format.decimals_max) : undefined;
    const text = ent.value !== undefined && dec !== undefined ? ent.value.toFixed(clamp(Math.round(dec), 0, 8)) : ent.e?.state === "unavailable" ? s.unavailable : ent.state;
    const maxLen = numOf(t.ellipsis);
    textNode("states", key("st"), maxLen !== undefined && text.length > maxLen ? text.slice(0, Math.max(1, maxLen - 1)) + "…" : text, t, ent, 2, unitMode === "none" || ent.value === undefined ? undefined : ent.unit);
  }
  for (const t of list(layout.names)) { const ent = entOf(t.entity_index); if (ent) textNode("names", key("nm"), ent.name, t, ent, 1); }
  for (const t of list(layout.areas)) { const ent = entOf(t.entity_index); if (ent) textNode("areas", key("ar"), String(ent.def.area ?? ""), t, ent, 0.8); }
  for (const t of list(layout.texts)) {
    const parts = Array.isArray(t.text) ? t.text : [t.text];
    const out = parts.map((p) => {
      if (isObj(p)) {
        if (typeof p.value === "string") return p.value;
        const ent = entOf(p.entity_index);
        if (!ent) return "";
        return p.type === "name" ? ent.name : `${ent.state}${isObj(p.show) && p.show.uom === "end" && ent.unit ? ` ${ent.unit}` : ""}`;
      }
      return p === undefined || p === null ? "" : String(p);
    }).join("");
    textNode("texts", key("tx"), out, t, undefined, 1);
  }
  for (const t of list(layout.icons)) {
    const ent = entOf(t.entity_index);
    const st = styleOf(t);
    const size = Math.round(clamp((numOf(t.icon_size) ?? 2) * S * EMS * sc(t), 10, 96));
    const name = str(t.icon) ?? (ent?.e ? entityIcon(ent.e) : "mdi:help-circle-outline");
    const color = colorFor(t, ent, "color", colourOf(st.color) ?? "primary");
    add("icons", t, tappable(<Icon name={name} size={size} color={color} opacity={numOf(st.opacity)} {...placed(numOf(t.xpos) ?? 50, numOf(t.ypos) ?? 50)} />, key("ic"), ent, t));
  }

  // ---- history and controls ----
  list(layout.sparklines).forEach((t, i) => add("sparklines", t, <Sparkline key={`sp${i}`} tool={t} ctx={ctx} />));
  list(layout.controls).forEach((t, i) => add("controls", t, <Control key={`ct${i}`} tool={t} ctx={ctx} />));

  const card = <ZStack width={S} height={H}>{items.sort((a, b) => a.z - b.z).map((i) => i.node)}</ZStack>;
  return (
    <VStack spacing={4} align="center" fillWidth>
      {config.tap_action || config.hold_action || config.double_tap_action ? (
        <Pressable accessibilityLabel={s.card} onPress={config.tap_action ? () => go(config.tap_action, entOf(0)?.id) : undefined} onLongPress={config.hold_action ? () => go(config.hold_action, entOf(0)?.id) : undefined} onDoubleTap={config.double_tap_action ? () => go(config.double_tap_action, entOf(0)?.id) : undefined}>{card}</Pressable>
      ) : card}
      {failed ? <Text style="caption" color="error">{failed}</Text> : null}
    </VStack>
  );
}
