import { useState, type ReactNode } from "react";
import { Button, HStack, Icon, Pressable, ScrollView, Text, VStack, ZStack, useAction, useConfig, useEntities, useLayout, useLocale, useNow, useStatistics, useTemplate, type HomaticError } from "@homatic/sdk";
import { flowLine, pathLength, placeAt, ring, type Canvas, type Pt } from "./flowkit.tsx";
import { colorsOf, computeFlows, conditionHolds, dotSpeed, entityId, flowDuration, formatPower, toWh, watts, type Ents, type Flows, type Fmt, type Topology } from "./model.ts";
import { strings } from "./strings.ts";
import { boolOf, clamp, colourOf, isObj, isTemplate, numOf, objs, str, type Obj } from "./util.ts";

const COL = { solar: "#ff9800", gridIn: "#488fc2", gridOut: "#8353d1", batIn: "#f06292", batOut: "#4db6ac", low: "#0f9d58" };
const PERIODS = ["today", "yesterday", "week", "month", "7d", "30d"] as const;
const DAY = 86_400_000;
const IND = ["#d0cc5b", "#964cb5", "#d0cc5b", "#964cb5"];
const MAX_TEMPLATES = 8;

interface Node { key: string; cx: number; cy: number; el: ReactNode }

export default function PowerFlowCardPlus() {
  const raw = useConfig<Obj>();
  const cfg: Obj = isObj(raw) ? raw : {};
  const { language } = useLocale();
  const s = strings(language);
  const { width, viewportWidth } = useLayout();
  const all = useEntities();
  const run = useAction();
  const [failed, setFailed] = useState<string | null>(null);
  const ents: Ents = Object.fromEntries(all.map((e) => [e.entity_id, e]));
  const E = isObj(cfg.entities) ? cfg.entities : {};
  const [pick, setPick] = useState<string | undefined>(undefined);
  const period = PERIODS.find((p) => p === (pick ?? cfg.period)) ?? "today";
  const now = useNow(60_000);
  const day0 = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const win = (() => {
    const t0 = day0(now);
    if (period === "yesterday") return { opts: { start: t0 - DAY, end: t0 }, hourly: true };
    if (period === "week") { const d = new Date(t0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return { opts: { start: d.getTime() }, hourly: false }; }
    if (period === "month") { const d = new Date(t0); d.setDate(1); return { opts: { start: Math.max(d.getTime(), now - 31 * DAY + 3_600_000) }, hourly: false }; }
    if (period === "7d") return { opts: { hours: 168 }, hourly: false };
    if (period === "30d") return { opts: { hours: 720 }, hourly: false };
    return { opts: { start: t0 }, hourly: true };
  })();
  // Every energy entity of the config: the period's total is the sum of its statistics' `change`.
  const idOf = (v: unknown): string[] => (typeof v === "string" ? [v] : isObj(v) ? [v.consumption, v.production].filter((x): x is string => typeof x === "string") : []);
  const ids = [...new Set([
    ...["grid", "solar", "battery", "home", "auxiliary"].flatMap((k) => (isObj(E[k]) ? idOf((E[k] as Obj).entity) : [])),
    ...(isObj(E.fossil_fuel_percentage) && E.fossil_fuel_percentage.state_type !== "percentage" ? idOf(E.fossil_fuel_percentage.entity) : []),
    ...(Array.isArray(E.individual) ? E.individual : []).flatMap((d) => (isObj(d) ? idOf(d.entity) : [])),
    ...(isObj(E.grid) && isObj(E.grid.power_outage) ? idOf(E.grid.power_outage.entity_generator) : []),
  ])].slice(0, 16);
  const stats = useStatistics(ids, { ...win.opts, period: win.hourly ? "hour" : "day", types: ["change"] });
  const totals = new Map<string, number>();
  for (const id of ids) { const rows = stats.data?.[id]; if (rows) totals.set(id, toWh(rows.reduce((a, r) => a + (r.change ?? 0), 0), String(ents[id]?.attributes.unit_of_measurement ?? "Wh"))); }
  const tot = (id: string | undefined): number | undefined => (id ? totals.get(id) : undefined);

  // ---- templates of secondary info (one hook slot each, at most 8) ----
  const tplPaths: string[] = [];
  const addTpl = (path: string, node: unknown) => { if (isObj(node) && isObj(node.secondary_info) && isTemplate(node.secondary_info.template) && tplPaths.length < MAX_TEMPLATES) tplPaths.push(`${path}.secondary_info.template`); };
  for (const k of ["grid", "solar", "battery", "home", "fossil_fuel_percentage", "auxiliary"]) addTpl(`entities.${k}`, E[k]);
  (Array.isArray(E.individual) ? E.individual : []).forEach((d, i) => addTpl(`entities.individual[${i}]`, d));
  const t = Array.from({ length: MAX_TEMPLATES }, (_, i) => useTemplate(tplPaths[i]));
  const tpl = (path: string): string | undefined => { const i = tplPaths.indexOf(`${path}.secondary_info.template`); return i >= 0 ? t[i]!.result : undefined; };

  const go = (action: unknown, entity: string | undefined) => {
    setFailed(null);
    if (!isObj(action) || action.action === "none") return;
    void run(action, entity).catch((e: HomaticError) => setFailed(s.failed(e.code)));
  };

  const gridDef = isObj(E.grid) ? E.grid : undefined, solarDef = isObj(E.solar) ? E.solar : undefined, batDef = isObj(E.battery) ? E.battery : undefined;
  const homeDef = isObj(E.home) ? E.home : {}, fossilDef = isObj(E.fossil_fuel_percentage) ? E.fossil_fuel_percentage : undefined, auxDef = isObj(E.auxiliary) ? E.auxiliary : undefined;
  const hasEntity = (d: Obj | undefined) => !!d && (typeof d.entity === "string" || (isObj(d.entity) && (typeof d.entity.consumption === "string" || typeof d.entity.production === "string")));
  const showGrid = hasEntity(gridDef), showSolar = hasEntity(solarDef), showBattery = hasEntity(batDef);
  if (!showGrid && !showSolar && !showBattery) return <Text color="error">{s.noEntities}</Text>;

  const fmt: Fmt = { kiloThreshold: numOf(cfg.kilo_threshold) ?? 0, baseDecimals: numOf(cfg.base_decimals) ?? 1, kiloDecimals: numOf(cfg.kilo_decimals) ?? 1, megaDecimals: 1, trailing: boolOf(cfg.keep_trailing_zeros, false) };
  const fp = (w: number, d: Obj | undefined, extra: { unit?: string } = {}) => formatPower(w, fmt, language, { unit: str(d?.unit_of_measurement) ?? extra.unit, space: d?.unit_white_space !== false, decimals: numOf(d?.decimals) });

  // ---- readings ----
  const sign = (d: Obj | undefined) => (boolOf(d?.invert_state, false) ? -1 : 1);
  const split = (d: Obj | undefined): { cons: number; prod: number; ok: boolean } => {
    if (!d) return { cons: 0, prod: 0, ok: false };
    if (isObj(d.entity)) {
      const c = tot(entityId(d.entity.consumption)), p = tot(entityId(d.entity.production));
      return sign(d) < 0 ? { cons: p ?? 0, prod: c ?? 0, ok: c !== undefined || p !== undefined } : { cons: c ?? 0, prod: p ?? 0, ok: c !== undefined || p !== undefined };
    }
    const v = tot(entityId(d.entity));
    if (v === undefined) return { cons: 0, prod: 0, ok: false };
    const x = v * sign(d);
    return { cons: Math.max(x, 0), prod: Math.max(-x, 0), ok: true };
  };
  const secondaryOf = (path: string, d: Obj | undefined): { text: string; icon?: string; sum: number; tap?: Obj; entity?: string } | undefined => {
    const si = isObj(d?.secondary_info) ? d!.secondary_info : undefined;
    if (!si) return undefined;
    const id = entityId(si.entity), e = id ? ents[id] : undefined;
    const sumNum = boolOf(si.sum_total, false) && e ? watts(e) ?? 0 : 0;
    if (isTemplate(si.template)) { const r = tpl(path); return r ? { text: r, icon: str(si.icon), sum: 0, entity: id } : undefined; }
    if (!e) return undefined;
    const n = numOf(e.state), tol = numOf(si.display_zero_tolerance);
    if (n === undefined) {
      if (e.state === "unavailable" || e.state === "unknown") return boolOf(si.display_zero, false) ? { text: e.state, icon: str(si.icon), sum: 0, entity: id } : undefined;
      return { text: e.state, icon: str(si.icon), sum: 0, entity: id };
    }
    const v = boolOf(si.accept_negative, false) ? n : Math.abs(n);
    if (n === 0 && !boolOf(si.display_zero, false) && (tol === undefined || 0 <= tol)) return undefined;
    if (tol !== undefined && Math.abs(n) <= tol && !boolOf(si.display_zero, false)) return undefined;
    const unit = str(si.unit_of_measurement) ?? String(e.attributes.unit_of_measurement ?? "");
    const dec = numOf(si.decimals) ?? 0;
    const num = new Intl.NumberFormat(language, { maximumFractionDigits: dec, minimumFractionDigits: 0 }).format(v);
    return { text: `${num}${unit ? (si.unit_white_space === false ? "" : " ") + unit : ""}`, icon: str(si.icon), sum: sumNum, entity: id, tap: isObj(si.tap_action) ? si.tap_action : undefined };
  };

  const grid = split(gridDef), bat = split(batDef);
  let gridCons = grid.cons, gridProd = grid.prod;
  const outage = isObj(gridDef?.power_outage) && gridDef!.power_outage.entity ? gridDef!.power_outage : undefined;
  const outageOn = !!outage && ents[entityId(outage.entity) ?? ""]?.state === (str(outage.state_alert) ?? "on");
  if (outageOn) { gridProd = 0; gridCons = tot(entityId(outage!.entity_generator)) ?? 0; }
  const solarSec = secondaryOf("entities.solar", solarDef);
  const solarRaw = showSolar ? Math.max(tot(entityId(solarDef!.entity)) ?? 0, 0) * sign(solarDef) : 0;
  const solar = Math.max(solarRaw, 0) + (solarSec?.sum ?? 0);
  const topology: Topology = cfg.topology === "battery_hub" || cfg.topology === "isolated_battery" ? cfg.topology : "standard";

  // individual devices
  const indRaw = (Array.isArray(E.individual) ? E.individual : []).map((d, i) => ({ d: isObj(d) ? d : undefined, i })).filter((x): x is { d: Obj; i: number } => !!x.d && !!entityId(x.d.entity));
  const devs = indRaw.filter(({ d }) => !Array.isArray(d.visibility) || objs(d.visibility).every((c) => conditionHolds(c, ents, viewportWidth))).map(({ d, i }) => {
    const e = ents[entityId(d.entity)!], sec = secondaryOf(`entities.individual[${i}]`, d);
    const w = tot(entityId(d.entity)), neg = boolOf(d.accept_negative, false);
    const v = w === undefined ? undefined : neg ? w : Math.max(w, 0);
    return { d, i, id: entityId(d.entity)!, v, total: (v ?? 0) + (sec?.sum ?? 0), sec };
  });
  const indShown = devs.filter(({ d, v }) => boolOf(d.display_zero, false) || (v !== undefined && Math.abs(v) > (numOf(d.display_zero_tolerance) ?? 0)));
  if (cfg.sort_individual_devices !== false) indShown.sort((a, b) => Math.abs(b.total) - Math.abs(a.total) || a.id.localeCompare(b.id));
  const W0 = Math.round(width);
  const maxDev = boolOf(cfg.allow_layout_break, false) || W0 >= 300 ? 4 : 2;
  const shownDevs = indShown.slice(0, maxDev);
  const indSum = devs.reduce((a, x) => a + Math.max(x.v ?? 0, 0), 0);

  const auxVal = auxDef && entityId(auxDef.entity) ? tot(entityId(auxDef.entity)) : undefined;
  const auxShown = !!auxDef && auxVal !== undefined && (boolOf(auxDef.display_zero, false) || Math.abs(auxVal) > (numOf(auxDef.display_zero_tolerance) ?? 0));

  // home
  const homeEntW = tot(entityId(homeDef.entity));
  const base = computeFlows({ gridIn: gridCons, gridOut: gridProd, solar, batIn: bat.cons, batOut: bat.prod }, topology, boolOf(homeDef.override_state, false) ? homeEntW : undefined);
  const flows: Flows = { ...base };
  const homeValue = Math.max(0, base.home - (boolOf(homeDef.subtract_individual, false) ? indSum : 0));

  // ---- low carbon ----
  const showLow = !!fossilDef && !!entityId(fossilDef.entity) && showGrid;
  let lowPower = 0;
  if (showLow) {
    const v = fossilDef!.state_type === "percentage" ? numOf(ents[entityId(fossilDef!.entity)!]?.state) ?? 0 : tot(entityId(fossilDef!.entity)) ?? 0;
    if (fossilDef!.state_type === "percentage") { const fossil = boolOf(fossilDef!.invert_state, false) ? 100 - v : v; lowPower = gridCons * (100 - clamp(fossil, 0, 100)) / 100; }
    else lowPower = boolOf(fossilDef!.invert_state, false) ? gridCons - v : v;
    lowPower = clamp(lowPower, 0, gridCons || lowPower);
  }
  const showLowNode = showLow && (lowPower > 0 || boolOf(fossilDef!.display_zero, false));

  // ---- geometry ----
  const compact = shownDevs.length > 2;
  const cols = compact ? [0.12, 0.37, 0.62, 0.88] : [0.17, 0.5, 0.83];
  const cX = (c: number) => Math.round(W0 * cols[c]!);
  const gridC = 0, mid = compact ? 1 : 1, homeC = compact ? 2 : 2;
  const d = Math.round(clamp(W0 / (compact ? 5.1 : 4.6), 54, 84)), r = d / 2;
  const need0 = showSolar || showLowNode || shownDevs.length > 0, need2 = showBattery || auxShown || shownDevs.length > 1;
  const rowsPresent = [need0, true, need2];
  const rowStep = d + 14 + 34;
  const yOf = (row: number) => { let n = 0; for (let k = 0; k < row; k++) if (rowsPresent[k]) n++; return 18 + n * rowStep + d / 2; };
  const Hh = Math.round(yOf(2) + (need2 ? r + 36 : 4 - (rowStep - d)));
  const canvas: Canvas = { W: W0, H: Math.max(Hh, Math.round(yOf(1) + r + 34)) };
  const P = { grid: [cX(gridC), yOf(1)] as Pt, home: [cX(homeC), yOf(1)] as Pt, solar: [cX(mid), yOf(0)] as Pt, bat: [cX(mid), yOf(2)] as Pt, low: [cX(0), yOf(0)] as Pt, aux: [cX(0), yOf(2)] as Pt, J: [cX(mid), yOf(1)] as Pt };
  const edge = (p: Pt, side: "t" | "b" | "l" | "r"): Pt => (side === "t" ? [p[0], p[1] - r] : side === "b" ? [p[0], p[1] + r] : side === "l" ? [p[0] - r, p[1]] : [p[0] + r, p[1]]);

  // ---- flow rate ----
  const rate = { min: numOf(cfg.min_flow_rate) ?? 0.75, max: numOf(cfg.max_flow_rate) ?? 6 };
  const totalLines = Object.entries(flows).filter(([k]) => k !== "home").reduce((a, [, v]) => a + v, 0);
  const speedOf = (v: number, fixed?: boolean | number): number => (typeof fixed === "number" ? dotSpeed(fixed) : fixed === false ? dotSpeed(3) : dotSpeed(flowDuration(v, rate, totalLines)));

  // ---- zero lines ----
  const zl = isObj(cfg.display_zero_lines) ? cfg.display_zero_lines : {};
  const zmode = str(zl.mode) ?? "show";
  const greyColor = colourOf(zl.grey_color) ?? "#808080";
  const idleOpacity = zmode === "hide" ? 0 : zmode === "transparency" || zmode === "custom" ? clamp(1 - (numOf(zl.transparency) ?? 50) / 100, 0, 1) : 0.3;
  const lines: ReactNode[] = [];
  const addLine = (key: string, pts: Pt[], value: number, color: string, opts: { fixed?: boolean | number; inverted?: boolean; threshold?: number } = {}) => {
    const active = value > (opts.threshold ?? 0);
    if (!active && zmode === "hide") return;
    lines.push(...flowLine(canvas, { key, points: pts, color, active, speed: (opts.inverted ? -1 : 1) * speedOf(value, opts.fixed), idleColor: zmode === "grey_out" || zmode === "custom" ? greyColor : color, idleOpacity: zmode === "grey_out" ? 0.6 : idleOpacity }));
  };
  void pathLength;

  // ---- colours ----
  const gc = colorsOf(gridDef?.color, COL.gridOut, COL.gridIn);
  const bc = colorsOf(batDef?.color, COL.batOut, COL.batIn);
  const solarColor = colourOf(solarDef?.color) ?? COL.solar;
  const lowColor = colourOf(fossilDef?.color) ?? COL.low;
  const dyn = (mode: unknown, cons: number, prod: number, c: { production: string; consumption: string }, def: "production" | "consumption") =>
    mode === "color_dynamically" ? (prod > cons ? c.production : c.consumption) : mode === "production" ? c.production : mode === "consumption" ? c.consumption : c[def];
  const homeSources = [{ v: gridCons, c: gc.consumption }, { v: solar, c: solarColor }, { v: bat.prod, c: bc.production }].sort((a, b) => b.v - a.v);
  const homeColor = (o: unknown): string | undefined => (o === true ? homeSources[0]!.c : o === "solar" ? solarColor : o === "grid" ? gc.consumption : o === "battery" ? bc.production : undefined);

  // ---- lines ----
  const fm = P.J;
  if (showSolar) {
    if (topology !== "battery_hub") { addLine("s-h", [edge(P.solar, "b"), fm, edge(P.home, "l")], flows.solarToHome, solarColor); if (showGrid) addLine("s-g", [edge(P.solar, "b"), fm, edge(P.grid, "r")], flows.solarToGrid, solarColor); }
    if (showBattery) addLine("s-b", [edge(P.solar, "b"), edge(P.bat, "t")], flows.solarToBattery, solarColor);
  }
  if (showGrid && topology !== "battery_hub") addLine("g-h", [edge(P.grid, "r"), edge(P.home, "l")], flows.gridToHome, gc.consumption);
  if (showGrid && showBattery && topology !== "isolated_battery") {
    addLine("g-b", [edge(P.grid, "r"), fm, edge(P.bat, "t")], flows.gridToBattery, gc.consumption);
    addLine("b-g", [edge(P.bat, "t"), fm, edge(P.grid, "r")], flows.batteryToGrid, bc.production);
  }
  if (showBattery) addLine("b-h", [edge(P.bat, "t"), fm, edge(P.home, "l")], flows.batteryToHome, bc.production);
  if (showLowNode) addLine("low", [edge(P.low, "b"), edge(P.grid, "t")], lowPower, lowColor, { fixed: fossilDef!.calculate_flow_rate as boolean | number | undefined });

  // ---- nodes ----
  const nodes: Node[] = [];
  // Names go below a circle when a line enters it from the top.
  const labelBelow = new Set<string>(["battery", ...(showLowNode ? ["grid"] : []), ...(auxShown ? ["aux"] : []), ...shownDevs.flatMap((_, k) => (k % 2 === 1 ? [`dev${k}`] : []))]);
  if (shownDevs.length === 1 && !compact) labelBelow.add("home");
  const press = (key: string, def: Obj | undefined, entity: string | undefined, inner: ReactNode): ReactNode => {
    const a = def?.tap_action, h = def?.hold_action, dd = def?.double_tap_action;
    const clickable = cfg.clickable_entities !== false;
    const tapA = a ?? (clickable && entity ? { action: "more-info" } : undefined);
    if (!tapA && !h && !dd) return inner;
    return <Pressable key={key} onPress={tapA ? () => go(tapA, entity) : undefined} onLongPress={h ? () => go(h, entity) : undefined} onDoubleTap={dd ? () => go(dd, entity) : undefined}>{inner}</Pressable>;
  };
  const tc = (c: string | undefined) => c ?? "primary";
  // A long value ("7,470.0 Wh") shrinks to the circle's inner chord instead of running into the ring.
  const fitSize = (text: string, extra: number) => clamp(Math.min(Math.round(d / 7.6), Math.floor((d * 0.78 - extra) / (0.62 * Math.max(1, text.length)))), 8, 11);
  const valueRow = (key: string, arrow: string | undefined, text: string, color?: string) => (
    <HStack key={key} spacing={1} align="center">{arrow ? <Icon name={arrow} size={9} color={tc(color)} /> : null}<Text size={fitSize(text, arrow ? 10 : 0)} weight="semibold" color={color} lineLimit={1} monospacedDigit>{text}</Text></HStack>
  );
  const circle = (key: string, p: Pt, color: string, content: ReactNode[], label: string | undefined, sec: { text: string; icon?: string } | undefined, def: Obj | undefined, entity: string | undefined, name?: string) => {
    const body = (
      <ZStack width={d} height={d}>
        {ring({ W: d, H: d }, "r", d / 2, d / 2, d / 2 - 1.5, color)}
        <VStack spacing={1} align="center" width={d - 8}>{content}</VStack>
      </ZStack>
    );
    const below = labelBelow.has(key);
    const labelEl = <Text size={10} color="secondary" lineLimit={1}>{name ?? label ?? ""}</Text>;
    const secEl = sec ? <HStack spacing={2} align="center">{sec.icon ? <Icon name={sec.icon} size={10} color="secondary" /> : null}<Text size={10} color="secondary" lineLimit={1}>{sec.text}</Text></HStack> : null;
    nodes.push({ key, cx: p[0], cy: p[1] + 7, el: (
      <VStack key={key} spacing={0} align="center" width={d + 16} height={d + 42}>
        <VStack spacing={0} align="center" height={14}>{below ? null : labelEl}</VStack>
        {press(`${key}p`, def, entity, body)}
        <VStack spacing={0} align="center" height={28}>{below ? labelEl : null}{secEl}</VStack>
      </VStack>
    ) });
  };
  const nm = (def: Obj | undefined, fallback: string, _e: string | undefined) => (typeof def?.name === "string" && def.name ? def.name : fallback);

  // grid
  if (showGrid) {
    const dsp = str(gridDef!.display_state) ?? "two_way";
    const cons = gridCons, prod = gridProd;
    const rows: ReactNode[] = [];
    const colorV = gridDef!.color_value !== false;
    const showProd = dsp === "two_way" || prod > 0, showCons = dsp === "two_way" || cons > 0 || (dsp === "one_way_no_zero" && prod === 0);
    if (!outageOn) {
      if (showProd) rows.push(valueRow("p", "mdi:arrow-left", fp(prod, gridDef), colorV ? gc.production : undefined));
      if (showCons) rows.push(valueRow("c", "mdi:arrow-right", fp(cons, gridDef), colorV ? gc.consumption : undefined));
    } else if (showCons) rows.push(valueRow("c", "mdi:arrow-right", fp(cons, gridDef), colorV ? gc.consumption : undefined));
    const iconColor = dyn(gridDef!.color_icon, cons, prod, gc, "consumption");
    const icon = outageOn ? str(outage!.icon_alert) ?? "mdi:transmission-tower-off" : str(gridDef!.icon) ?? "mdi:transmission-tower";
    const outColor = outageOn ? colourOf(outage!.color_alert) : undefined;
    const idle = cons <= (numOf(gridDef!.display_zero_tolerance) ?? 0) && prod <= (numOf(gridDef!.display_zero_tolerance) ?? 0);
    const circleColor = idle && gc.idle ? gc.idle : zmode === "grey_out" && idle && zl.grey_out_circles === true ? greyColor : dyn(gridDef!.color_circle, cons, prod, gc, "consumption");
    rows.unshift(<Icon key="i" name={icon} size={20} color={outColor ?? (gridDef!.color_icon && gridDef!.color_icon !== "no_color" ? iconColor : "primary")} />);
    if (outageOn && str(outage!.label_alert)) rows.push(<Text key="la" size={9} color={outColor ?? "error"} lineLimit={1}>{str(outage!.label_alert)!}</Text>);
    circle("grid", P.grid, outColor ?? circleColor, rows, undefined, secondaryOf("entities.grid", gridDef), gridDef, entityId(gridDef!.entity) ?? entityId(isObj(gridDef!.entity) ? gridDef!.entity.consumption : undefined), nm(gridDef, s.grid, undefined));
  }
  // solar
  if (showSolar && (boolOf(solarDef!.display_zero, true) || solar > 0)) {
    const rows: ReactNode[] = [<Icon key="i" name={str(solarDef!.icon) ?? "mdi:solar-power"} size={20} color={boolOf(solarDef!.color_icon, false) ? solarColor : "primary"} />];
    if (solar > 0 || boolOf(solarDef!.display_zero_state, true)) rows.push(valueRow("v", undefined, fp(solar, solarDef), boolOf(solarDef!.color_value, false) ? solarColor : undefined));
    circle("solar", P.solar, solarColor, rows, undefined, solarSec ? { text: solarSec.text, icon: solarSec.icon } : undefined, solarDef, entityId(solarDef!.entity), nm(solarDef, s.solar, undefined));
  }
  // battery
  if (showBattery) {
    const soc = numOf(ents[entityId(batDef!.state_of_charge) ?? ""]?.state);
    const dsp = str(batDef!.display_state) ?? "two_way";
    const colorV = batDef!.color_value !== false;
    const rows: ReactNode[] = [];
    const level = soc === undefined ? undefined : clamp(Math.round(soc / 10) * 10, 0, 100);
    const icon = str(batDef!.icon) ?? (level === undefined ? "mdi:battery" : level >= 95 ? "mdi:battery" : level <= 0 ? "mdi:battery-outline" : `mdi:battery-${level}`);
    rows.push(<HStack key="soc" spacing={1} align="center"><Icon name={icon} size={16} color={dyn(batDef!.color_icon, bat.cons, bat.prod, bc, "consumption") === "primary" || batDef!.color_icon === undefined || batDef!.color_icon === "no_color" ? "primary" : dyn(batDef!.color_icon, bat.cons, bat.prod, bc, "consumption")} />{soc !== undefined ? <Text size={11} weight="semibold" color={batDef!.color_state_of_charge_value && batDef!.color_state_of_charge_value !== "no_color" ? dyn(batDef!.color_state_of_charge_value, bat.cons, bat.prod, bc, "consumption") : undefined}>{`${new Intl.NumberFormat(language, { maximumFractionDigits: numOf(batDef!.state_of_charge_decimals) ?? 0 }).format(soc)}${batDef!.state_of_charge_unit_white_space === false ? "" : " "}${str(batDef!.state_of_charge_unit) ?? "%"}`}</Text> : null}</HStack>);
    const showOut = dsp === "two_way" || bat.prod > 0, showIn = dsp === "two_way" || bat.cons > 0 || (dsp === "one_way_no_zero" && bat.prod === 0);
    if (showOut) rows.push(valueRow("o", "mdi:arrow-up", fp(bat.prod, batDef), colorV ? bc.production : undefined));
    if (showIn) rows.push(valueRow("n", "mdi:arrow-down", fp(bat.cons, batDef), colorV ? bc.consumption : undefined));
    const idle = bat.cons === 0 && bat.prod === 0;
    const color = idle && bc.idle ? bc.idle : zmode === "grey_out" && idle && zl.grey_out_circles === true ? greyColor : dyn(batDef!.color_circle, bat.cons, bat.prod, bc, "consumption");
    circle("battery", P.bat, color, rows, undefined, secondaryOf("entities.battery", batDef), batDef, entityId(batDef!.entity) ?? entityId(batDef!.state_of_charge), nm(batDef, s.battery, undefined));
  }
  // home
  {
    const hc = homeSources[0]!.v > 0 ? homeSources[0]!.c : "accent";
    const sec = secondaryOf("entities.home", homeDef);
    const ic = homeColor(homeDef.color_icon), vc = homeColor(homeDef.color_value);
    circle("home", P.home, hc, [<Icon key="i" name={str(homeDef.icon) ?? "mdi:home"} size={20} color={ic ?? "primary"} />, valueRow("v", undefined, fp(homeValue, homeDef), vc)], undefined, sec, homeDef, entityId(homeDef.entity), nm(homeDef, s.home, undefined));
  }
  // low carbon
  if (showLowNode) circle("low", P.low, lowColor, [<Icon key="i" name={str(fossilDef!.icon) ?? "mdi:leaf"} size={20} color={boolOf(fossilDef!.color_icon, false) ? lowColor : "primary"} />, ...(lowPower > 0 || boolOf(fossilDef!.display_zero_state, true) ? [valueRow("v", undefined, formatPower(lowPower, fmt, language, { space: fossilDef!.unit_white_space !== false }))] : [])], undefined, secondaryOf("entities.fossil_fuel_percentage", fossilDef), fossilDef, entityId(fossilDef!.entity), nm(fossilDef, s.lowCarbon, undefined));
  // auxiliary
  if (auxShown && auxDef) {
    const color = colourOf(auxDef.color) ?? "#d0cc5b", v = Math.abs(auxVal!), toward = str(auxDef.connect_to) ?? "grid";
    circle("aux", P.aux, color, [<Icon key="i" name={str(auxDef.icon) ?? "mdi:gauge"} size={20} color={boolOf(auxDef.color_icon, false) ? color : "primary"} />, valueRow("v", undefined, fp(v, auxDef), boolOf(auxDef.color_value, false) ? color : undefined)], undefined, secondaryOf("entities.auxiliary", auxDef), auxDef, entityId(auxDef.entity), nm(auxDef, s.auxiliary, undefined));
    const inv = boolOf(auxDef.inverted_animation, false) !== (boolOf(auxDef.accept_negative, false) && auxVal! < 0);
    if (toward === "grid" && showGrid) addLine("aux", [edge(P.aux, "t"), edge(P.grid, "b")], v, color, { inverted: !inv });
    else if (toward === "battery" && showBattery) addLine("aux", [edge(P.aux, "r"), edge(P.bat, "l")], v, color, { inverted: inv });
  }
  // individual devices
  const slots: { c: number; row: number; via?: boolean }[] = compact ? [{ c: 2, row: 0 }, { c: 2, row: 2 }, { c: 3, row: 0, via: true }, { c: 3, row: 2, via: true }] : [{ c: 2, row: 0 }, { c: 2, row: 2 }];
  shownDevs.forEach((dv, k) => {
    const sl = slots[k]!, p: Pt = [cX(sl.c), yOf(sl.row)], def = dv.d;
    const color = colourOf(def.color) ?? IND[k]!;
    const defaultIcon = k % 2 === 0 ? "mdi:car-electric" : "mdi:motorbike-electric";
    const value = Math.abs(dv.total), idleDev = value <= (numOf(def.display_zero_tolerance) ?? 0);
    const circleColor = idleDev && colourOf(def.color_idle) ? colourOf(def.color_idle)! : color;
    circle(`dev${k}`, p, circleColor, [<Icon key="i" name={str(def.icon) ?? defaultIcon} size={20} color={boolOf(def.color_icon, false) ? color : "primary"} />, ...(value > 0 || boolOf(def.display_zero_state, true) ? [valueRow("v", dv.v !== undefined && dv.v < 0 ? "mdi:arrow-up" : undefined, fp(dv.total, def, { unit: str(def.unit_of_measurement) }), boolOf(def.color_value, false) ? color : undefined)] : [])], undefined, dv.sec ? { text: dv.sec.text, icon: dv.sec.icon } : undefined, def, dv.id, typeof def.name === "string" ? def.name : k % 2 === 0 ? s.car : s.motorcycle);
    const homeEdgeP = sl.via ? [edge(P.home, "r"), [p[0], P.home[1]] as Pt, edge(p, sl.row === 0 ? "b" : "t")] : [edge(P.home, sl.row === 0 ? "t" : "b"), edge(p, sl.row === 0 ? "b" : "t")];
    const neg = dv.v !== undefined && dv.v < 0;
    addLine(`dev${k}`, homeEdgeP, value, color, { inverted: boolOf(def.inverted_animation, false) !== neg, threshold: numOf(def.display_zero_tolerance) });
  });

  // ---- buttons ----
  const buttons: ReactNode[] = [];
  const mkBtn = (key: string, def: Obj, label: string | undefined, icon: string | undefined) => (
    <Pressable key={key} onPress={() => go(def.tap_action ?? (str(def.entity) ? { action: "more-info" } : undefined), str(def.entity))} onLongPress={def.hold_action ? () => go(def.hold_action, str(def.entity)) : undefined} onDoubleTap={def.double_tap_action ? () => go(def.double_tap_action, str(def.entity)) : undefined} padding={8} cornerRadius={10} background="accent" backgroundOpacity={0.15}>
      <HStack spacing={4} align="center">{icon ? <Icon name={icon} size={16} color="accent" /> : null}<Text size={12} color="accent" lineLimit={1}>{label ?? ""}</Text></HStack>
    </Pressable>
  );
  const link = (key: string, path: unknown, label: unknown) => { const p = str(path); if (p) buttons.push(mkBtn(key, { tap_action: { action: "navigate", navigation_path: p } }, str(label) ?? s.energyDashboard, "mdi:chart-bar")); };
  link("dl1", cfg.dashboard_link, cfg.dashboard_link_label); link("dl2", cfg.second_dashboard_link, cfg.second_dashboard_link_label);
  objs(cfg.buttons).forEach((b, i) => buttons.push(mkBtn(`b${i}`, b, str(b.name) ?? (!str(b.icon) && str(b.entity) ? String(ents[str(b.entity)!]?.attributes.friendly_name ?? b.entity) : undefined), str(b.icon))));

  return (
    <VStack spacing={8} align="leading" fillWidth>
      {str(cfg.title) ? <Text style="headline">{str(cfg.title)!}</Text> : null}
      {cfg.period_picker === false ? null : <ScrollView axis="horizontal" spacing={6}>{PERIODS.map((p) => <Pressable key={p} onPress={() => setPick(p)} padding={5} cornerRadius={8} background={period === p ? "accent" : "secondary"} backgroundOpacity={period === p ? 0.3 : 0.1}><Text size={11} lineLimit={1} weight={period === p ? "semibold" : "regular"}>{s.periods[p]}</Text></Pressable>)}</ScrollView>}
      <ZStack width={canvas.W} height={canvas.H}>
        {lines}
        {nodes.map((n) => placeAt(canvas, n.key, n.cx, n.cy, d + 16, d + 42, n.el))}
      </ZStack>
      {buttons.length ? <HStack spacing={8} align="center">{buttons}</HStack> : null}
      {stats.error ? <Text style="caption" color="warning">{s.denied}</Text> : null}
      {failed ? <Text style="caption" color="error">{failed}</Text> : null}
    </VStack>
  );
}
void Button;
