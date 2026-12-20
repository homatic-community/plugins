import { useState, type ReactNode } from "react";
import { HStack, Icon, Path, Pressable, Text, VStack, ZStack, entityIcon, useAction, useConfig, useEntities, useLayout, useLocale, useNow, useStatistics, type HomaticError } from "@homatic/sdk";
import { applyFilters, buildGraph, kwhOf, layoutGraph, nodeColor, parseTime, ribbonPath, splitUnit, withPrefix, type Ents, type Node } from "./model.ts";
import { strings } from "./strings.ts";
import { boolOf, clamp, isObj, numOf, objs, round2, str, type Obj } from "./util.ts";

const DAY = 86_400_000;
const GAS_UNITS = ["ft³", "m³", "CCF"];

export default function SankeyChart() {
  const raw = useConfig<Obj>();
  const cfg: Obj = isObj(raw) ? raw : {};
  const { language } = useLocale();
  const s = strings(language);
  const { width } = useLayout();
  const all = useEntities();
  const run = useAction();
  const now = useNow(60_000);
  const [zoom, setZoom] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const ents: Ents = Object.fromEntries(all.map((e) => [e.entity_id, e]));

  const defs = objs(cfg.nodes).filter((n) => str(n.id));
  const links = objs(cfg.links);
  const entityOf = (d: Obj) => str(d.entity_id) ?? str(d.id)!;

  // ---- time period: statistics instead of the live state ----
  const wantsPeriod = str(cfg.time_period_from) !== undefined || cfg.energy_date_selection === true;
  const from = parseTime(cfg.time_period_from ?? (cfg.energy_date_selection === true ? "now/d" : undefined), now);
  const to = parseTime(cfg.time_period_to ?? "now", now) ?? now;
  const capped = from !== undefined && to - from > 31 * DAY;
  const winFrom = from === undefined ? undefined : Math.max(from, to - 31 * DAY);
  const statIds = wantsPeriod ? [...new Set(defs.filter((d) => (str(d.type) ?? "entity") === "entity").flatMap((d) => [entityOf(d), ...(Array.isArray(d.add_entities) ? d.add_entities : []), ...(Array.isArray(d.subtract_entities) ? d.subtract_entities : [])].filter((x): x is string => typeof x === "string" && !!ents[x])))].slice(0, 16) : [];
  const stats = useStatistics(statIds, winFrom === undefined ? {} : { start: winFrom, end: to, period: to - winFrom > 2 * DAY ? "day" : "hour", types: ["change"] });
  const periodTotals = new Map<string, number>();
  for (const id of statIds) { const rows = stats.data?.[id]; if (rows) periodTotals.set(id, rows.reduce((a, r) => a + (r.change ?? 0), 0)); }

  const missing: string[] = [];
  const readEntity = (id: string, attribute?: string): number | undefined => {
    const e = ents[id];
    if (!e) { if (!missing.includes(id)) missing.push(id); return boolOf(cfg.ignore_missing_entities, false) ? 0 : undefined; }
    if (wantsPeriod && !attribute) return periodTotals.get(id);
    return numOf(attribute ? e.attributes[attribute] : e.state);
  };

  // ---- nodes ----
  const sectionOf = (d: Obj): number | undefined => numOf(d.section);
  const depth = new Map<string, number>();
  const idsAll = defs.map((d) => str(d.id)!);
  const depthOf = (id: string, seen = new Set<string>()): number => { if (depth.has(id)) return depth.get(id)!; if (seen.has(id)) return 0; seen.add(id); const d = Math.max(-1, ...links.filter((l) => str(l.target) === id && idsAll.includes(str(l.source) ?? "")).map((l) => depthOf(str(l.source)!, seen))) + 1; depth.set(id, d); return d; };
  const conv = str(cfg.convert_units_to);
  const ePrice = numOf(cfg.electricity_price), gPrice = numOf(cfg.gas_price), monetary = str(cfg.monetary_unit) ?? "";
  const co2 = numOf(ents[str(cfg.co2_intensity_entity) ?? "sensor.co2_signal_co2_intensity"]?.state) ?? 0;
  const gasCo2 = numOf(cfg.gas_co2_intensity) ?? 2352;
  const nodes: Node[] = defs.map((d, i) => {
    const id = str(d.id)!, type = ["passthrough", "remaining_parent_state", "remaining_child_state"].includes(String(d.type)) ? String(d.type) : "entity";
    const entity = entityOf(d), e = ents[entity];
    let unit = str(d.unit_of_measurement) ?? String(e?.attributes.unit_of_measurement ?? "");
    let v = 0;
    if (type === "entity") {
      const base = readEntity(entity, str(d.attribute));
      v = base ?? 0;
      for (const a of Array.isArray(d.add_entities) ? d.add_entities : []) v += typeof a === "string" ? readEntity(a) ?? 0 : 0;
      for (const a of Array.isArray(d.subtract_entities) ? d.subtract_entities : []) v -= typeof a === "string" ? readEntity(a) ?? 0 : 0;
      v = Math.max(0, applyFilters(v, d.filters));
      const kwh = kwhOf(v, unit);
      if (conv && kwh !== undefined) {
        if (conv === "energy") { v = kwh * 3.6; unit = "MJ"; }
        else if (conv === "cost" && ePrice !== undefined) { v = kwh * ePrice; unit = monetary; }
        else if (conv === "carbon") { v = kwh * co2; unit = "gCO2"; }
      } else if (conv && GAS_UNITS.includes(unit)) {
        if (conv === "cost" && gPrice !== undefined) { v = v * gPrice; unit = monetary; }
        else if (conv === "carbon") { v = v * gasCo2; unit = "gCO2"; }
      }
    }
    const section = sectionOf(d) ?? depthOf(id);
    return { id, entity, def: d, section, type, name: typeof d.name === "string" && d.name ? d.name : String(e?.attributes.friendly_name ?? id), icon: str(d.icon) ?? (e ? entityIcon(e) : undefined), unit, color: "accent", value: v, base: v, order: i };
  });
  const linkValues = new Map<string, number>();
  for (const l of links) { const id = str(l.value); if (id) { const v = readEntity(id); if (v !== undefined) linkValues.set(id, v); } }
  const graph = buildGraph(nodes, links, linkValues, cfg);
  for (const n of nodes) if (!n.unit && n.type !== "entity") { const nb = graph.links.find((l) => l.source === n.id || l.target === n.id); const other = nb ? nodes.find((x) => x.id === (nb.source === n.id ? nb.target : nb.source)) : undefined; n.unit = other?.unit ?? ""; }
  for (const n of nodes) n.color = nodeColor(n.def, n.value, n.id);

  // ---- zoom: only the tapped node with its ancestors and descendants ----
  let visible = new Set(nodes.map((n) => n.id));
  if (zoom && nodes.some((n) => n.id === zoom)) {
    const keep = new Set<string>([zoom]);
    const up = (id: string) => graph.links.filter((l) => l.target === id).forEach((l) => { if (!keep.has(l.source)) { keep.add(l.source); up(l.source); } });
    const down = (id: string) => graph.links.filter((l) => l.source === id).forEach((l) => { if (!keep.has(l.target)) { keep.add(l.target); down(l.target); } });
    up(zoom); down(zoom); visible = keep;
  }
  const g2 = { ...graph, nodes: graph.nodes.filter((n) => visible.has(n.id)), links: graph.links.filter((l) => visible.has(l.source) && visible.has(l.target)) };

  // ---- format ----
  const minState = Math.max(numOf(cfg.min_state) ?? 0, 0);
  for (const n of g2.nodes) if (n.value <= minState) n.value = n.value > 0 && minState === 0 ? n.value : 0;
  const decimals = clamp(Math.round(numOf(cfg.round) ?? 0), 0, 6);
  const prefix = str(cfg.unit_prefix);
  const fmtVal = (n: Node): string => {
    let v = n.value, u = n.unit;
    if (prefix) ({ value: v, unit: u } = withPrefix(v, u, prefix));
    const num = new Intl.NumberFormat(language, { maximumFractionDigits: decimals, minimumFractionDigits: 0 }).format(v);
    return cfg.show_units === false || !u ? (cfg.show_states === false ? "" : num) : `${cfg.show_states === false ? "" : num + " "}${u}`.trim();
  };
  void splitUnit;

  // ---- layout ----
  const W = Math.round(width - 8);
  const secCfg = objs(cfg.sections);
  const secs = [...new Set(g2.nodes.filter((n) => n.value > 0).map((n) => n.section))].sort((a, b) => a - b);
  const minWidth = secs.reduce((a, _x, i) => a + (numOf(secCfg[i]?.min_width) ?? 150), 0);
  const layoutOpt = str(cfg.layout) ?? "auto";
  const vertical = layoutOpt === "vertical" || (layoutOpt === "auto" && W < minWidth);
  const thickness = clamp(numOf(cfg.box_thickness) ?? 15, 2, 60);
  const flowLen = vertical ? Math.max(120, secs.length * 110) : W;
  const crossLen = vertical ? W : clamp(numOf(cfg.height) ?? 200, 60, 800);
  const lay = layoutGraph(g2, {
    flow: flowLen, cross: crossLen, thickness, minBox: numOf(cfg.min_box_size) ?? 3, gap: numOf(cfg.min_box_distance) ?? 5, margin: numOf(cfg.connection_margin) ?? 0,
    scale: numOf(cfg.static_scale), sortBy: str(cfg.sort_by), sortDir: str(cfg.sort_dir),
    sectionSort: (sec) => { const c = secCfg[secs.indexOf(sec)]; return { by: str(c?.sort_by), dir: str(c?.sort_dir), group: boolOf(c?.sort_group_by_parent, false) }; },
  });
  const canvasW = W, canvasH = vertical ? Math.round(flowLen) + 32 : Math.round(crossLen);
  const map = (u: number, v: number): string => (vertical ? `${round2(v)} ${round2(u)}` : `${round2(u)} ${round2(v)}`);
  const box = { viewBox: `0 0 ${canvasW} ${canvasH}`, width: canvasW, height: canvasH } as const;

  const go = (action: unknown, entity: string | undefined, id: string) => {
    setFailed(null);
    if (!isObj(action)) action = { action: "more-info" };
    const a = action as Obj;
    if (a.action === "none") return;
    if (a.action === "zoom") { setZoom((z) => (z === id ? null : id)); return; }
    void run(a, entity).catch((e: HomaticError) => setFailed(s.failed(e.code)));
  };

  const ribbonNodes: ReactNode[] = lay.ribbons.map((r, i) => {
    const src = g2.nodes.find((n) => n.id === r.link.source)!;
    return <Path key={`l${i}`} d={ribbonPath(r, map)} fill={src.color} opacity={0.4} {...box} />;
  });
  const boxByColor = new Map<string, string>();
  for (const b of lay.boxes.values()) {
    const n = g2.nodes.find((x) => x.id === b.id)!;
    const d = vertical ? `M${round2(b.v)} ${round2(b.u)}h${round2(b.size)}v${thickness}h${round2(-b.size)}Z` : `M${round2(b.u)} ${round2(b.v)}h${thickness}v${round2(b.size)}h${-thickness}Z`;
    boxByColor.set(n.color, (boxByColor.get(n.color) ?? "") + d);
  }
  const labels: ReactNode[] = [];
  const lastSec = secs[secs.length - 1];
  for (const b of lay.boxes.values()) {
    const n = g2.nodes.find((x) => x.id === b.id)!;
    const showName = cfg.show_names === true, showIcon = cfg.show_icons === true;
    const value = cfg.show_states === false && cfg.show_units === false ? "" : fmtVal(n);
    if (!showName && !showIcon && !value) continue;
    const secWidth = secs.length > 1 ? (flowLen - thickness) / (secs.length - 1) : flowLen - thickness;
    let left: number, top: number, w: number, h = Math.min(32, Math.max(14, b.size));
    let align: "leading" | "trailing" = "leading";
    if (vertical) { w = Math.max(90, Math.min(b.size, canvasW)); left = clamp(b.v, 0, canvasW - w); top = b.u + thickness + 1; h = 30; }
    else if (b.section === lastSec && secs.length > 1) { w = Math.max(40, secWidth - thickness - 6); left = b.u - w - 4; top = b.v + b.size / 2 - h / 2; align = "trailing"; }
    else { w = Math.max(40, secWidth - thickness - 6); left = b.u + thickness + 4; top = b.v + b.size / 2 - h / 2; }
    const entityId = ents[n.entity] ? n.entity : undefined;
    const body = (
      <VStack spacing={0} align={align} width={Math.round(w)} height={Math.round(h)}>
        <HStack spacing={3} align="center">{showIcon && n.icon ? <Icon name={n.icon} size={12} color="primary" /> : null}{showName ? <Text size={10} lineLimit={1}>{n.name}</Text> : null}</HStack>
        {value ? <Text size={10} weight="semibold" lineLimit={1} monospacedDigit>{value}</Text> : null}
      </VStack>
    );
    const def = n.def;
    labels.push(
      <VStack key={`t${n.id}`} spacing={0} align="leading" width={Math.round(w)} height={Math.round(h)} offsetX={Math.round(left + w / 2 - canvasW / 2)} offsetY={Math.round(top + h / 2 - canvasH / 2)}>
        <Pressable onPress={() => go(def.tap_action ?? { action: "more-info" }, entityId, n.id)} onLongPress={def.hold_action ? () => go(def.hold_action, entityId, n.id) : undefined} onDoubleTap={def.double_tap_action ? () => go(def.double_tap_action, entityId, n.id) : undefined}>{body}</Pressable>
      </VStack>,
    );
  }
  const title = str(cfg.title);
  const nothing = !nodes.length;
  if (nothing) return <Text color="error">{s.noNodes}</Text>;
  const err = !boolOf(cfg.ignore_missing_entities, false) && missing.length ? missing[0] : undefined;
  return (
    <VStack spacing={8} align="leading" fillWidth>
      {title ? <Text style="headline">{title}</Text> : null}
      {err ? <Text color="error" style="caption">{s.missing(err)}</Text> : null}
      {lay.boxes.size ? (
        <ZStack width={canvasW} height={canvasH}>
          {ribbonNodes}
          {[...boxByColor].map(([c, d]) => <Path key={`b${c}`} d={d} fill={c} backgroundOpacity={0} {...box} />)}
          {labels}
        </ZStack>
      ) : <Text color="secondary" style="caption">{stats.loading && wantsPeriod ? s.loading : s.noData}</Text>}
      {zoom ? <Text style="caption" color="secondary">{s.zoomed}</Text> : null}
      {graph.cyclic ? <Text style="caption" color="warning">{s.cycle}</Text> : null}
      {capped ? <Text style="caption" color="secondary">{s.capped}</Text> : null}
      {stats.error ? <Text style="caption" color="warning">{s.denied}</Text> : null}
      {failed ? <Text style="caption" color="error">{failed}</Text> : null}
    </VStack>
  );
}
