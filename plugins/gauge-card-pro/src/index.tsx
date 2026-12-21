import { useState, type ReactNode } from "react";
import { arcPath, HStack, Icon, Path, Picker, Pressable, Spacer, Text, VStack, ZStack, useAction, useConfig, useEntities, useLayout, useLocale, useService, useTemplate, useTheme, type HassEntity, type HomaticError, type JSONValue } from "@homatic/sdk";
import {
  MAX_TEMPLATES, arcD, at, clamp, colorAtPos, colourOf, entityUnit, isObj, isTemplate, mix, numOf, parseJson, round2, segmentsOf, stopsOf, str, templatePaths, themed, transformPath, withRendered, type Obj,
} from "./model.ts";
import { strings } from "./strings.ts";

const circle = (cx: number, cy: number, r: number) => arcPath(cx, cy, r, 0, 360);
const SHAPES: Record<string, string> = {
  main_needle: "M -28 0 L -27.5 -2 L -47.5 0 L -27.5 2.25 Z",
  main_needle_inner: "M -49 -2 L -40 0 L -49 2 Z",
  main_setpoint_needle: "M -49 -2 L -40 0 L -49 0 Z",
  inner_needle: "M -27.5 -1.5 L -32 0 L -27.5 1.5 Z",
  inner_needle_on_main: "M -30 -1.5 L -34.5 0 L -30 1.5 Z",
  inner_setpoint_needle: "M -27.5 -1.5 L -32 0 L -27.5 0 Z",
};
const RES: Record<string, number> = { very_low: 8, low: 16, medium: 32, auto: 28 };
const HVAC_ICON: Record<string, string> = { off: "mdi:power", heat: "mdi:fire", cool: "mdi:snowflake", heat_cool: "mdi:sun-snowflake-variant", auto: "mdi:thermostat-auto", dry: "mdi:water-percent", fan_only: "mdi:fan" };
const PAGE_ICON: Record<string, string> = { "adjust-temperature": "mdi:thermometer", "climate-hvac-modes": "mdi:thermostat", "climate-fan-modes": "mdi:fan", "climate-preset-modes": "mdi:cog", "climate-swing-modes": "mdi:arrow-oscillating" };

export default function GaugeCardPro() {
  const raw = useConfig<Obj>();
  const paths = templatePaths(raw).slice(0, MAX_TEMPLATES);
  const variables = { entity: str(raw.entity) ?? null, entity2: str(raw.entity2) ?? null };
  const rendered = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => useTemplate(paths[k] ?? null, { variables })); // eslint-disable-line react-hooks/rules-of-hooks
  const results: Record<string, string | undefined> = {};
  paths.forEach((p, k) => { results[p] = rendered[k]!.result ?? ""; });
  const config = withRendered(raw, results);
  /** A templated option that rendered to a list or dict (via tojson) is parsed. */
  const objectOf = (v: unknown): unknown => (typeof v === "string" ? parseJson(v) ?? v : v);

  const { language } = useLocale();
  const s = strings(language);
  const { width } = useLayout();
  const { colorScheme } = useTheme();
  const dark = colorScheme === "dark";
  const all = useEntities();
  const run = useAction();
  const call = useService();
  const [failed, setFailed] = useState<string | null>(null);
  const [page, setPage] = useState(0);

  const byId = new Map(all.map((x) => [x.entity_id, x]));
  const get = (id: string | undefined): HassEntity | undefined => (id ? byId.get(id) : undefined);
  const id = str(config.entity), id2 = str(config.entity2);
  const e = get(id), e2 = get(id2);

  const col = (v: unknown, fallback?: string): string | undefined => colourOf(themed(v, dark)) ?? fallback;
  const valueOf = (cfg: Obj, entity: HassEntity | undefined): number | undefined => {
    if (cfg.value !== undefined && cfg.value !== "") { const n = numOf(cfg.value); if (n !== undefined) return n; }
    const attr = str(cfg.attribute);
    return entity ? numOf(attr ? entity.attributes[attr] : entity.state) : undefined;
  };
  const inner = isObj(config.inner) ? config.inner : undefined;
  const min = numOf(config.min) ?? 0, max = numOf(config.max) ?? 100;
  const value = valueOf(config, e);
  const iMin = inner ? numOf(inner.min) ?? min : min, iMax = inner ? numOf(inner.max) ?? max : max;
  const innerValue = inner ? valueOf(inner, e2) : undefined;
  const hasInner = !!inner && ["severity", "static", "needle"].includes(str(inner.mode) ?? "severity");
  const onMain = !!inner && inner.mode === "on_main";

  if (!id && value === undefined && !id2) return <Text color="error">{s.noEntity}</Text>;
  if (id && !e && value === undefined) return <Text color="warning">{s.notFound(id)}</Text>;

  const S = Math.round(clamp(width - 16, 120, 320));
  const gh = Math.round(S * 0.56);
  const vb = "-50 -50 100 56";
  const common = { viewBox: vb, width: S, height: gh } as const;
  const k = S / 200;
  const equal = config.layout === "equal";
  const mainR = hasInner || onMain ? 44 : 40, mainW = hasInner || onMain ? (equal ? 7 : 7) : 15;
  const innerR = equal ? 35 : 32, innerW = equal ? 7 : 5;
  const roundOf = (v: unknown) => (v === "full" || v === "medium" || v === "small" ? "round" : "butt") as "round" | "butt";

  const go = (action: unknown, entity: string | undefined) => () => {
    setFailed(null);
    if (isObj(action) && action.action === "none") return;
    void run(isObj(action) ? action : { action: "more-info" }, entity).catch((err: HomaticError) => setFailed(s.failed(err.code)));
  };
  const act = (cfg: Obj, def: boolean) => ({
    onPress: isObj(cfg.tap_action) || def ? go(cfg.tap_action, id) : undefined,
    onLongPress: isObj(cfg.hold_action) ? go(cfg.hold_action, id) : undefined,
    onDoubleTap: isObj(cfg.double_tap_action) ? go(cfg.double_tap_action, id) : undefined,
  });

  const shape = (name: string, fallbackKey: string = name): string => {
    const sh = isObj(config.shapes) ? config.shapes : {};
    const custom = str(sh[name]);
    return custom ?? SHAPES[fallbackKey]!;
  };

  /** Resolves an indicator / setpoint object to a number. */
  const resolve = (cfg: unknown, owner: HassEntity | undefined): number | undefined => {
    if (!isObj(cfg)) return undefined;
    const v = cfg.value;
    switch (cfg.type) {
      case "number": return numOf(v);
      case "template": return numOf(v);
      case "attribute": return owner && typeof v === "string" ? numOf(owner.attributes[v]) : undefined;
      case "entity": return typeof v === "string" ? numOf(get(v)?.state) : undefined;
      default: return undefined;
    }
  };

  interface Ring { r: number; w: number; min: number; max: number; value: number | undefined; cfg: Obj; owner: HassEntity | undefined; kind: "main" | "inner" }
  const dials: ReactNode[] = [];
  const labels: ReactNode[] = [];

  function drawRing(ring: Ring, key: string): { color?: string } {
    const { r, w, cfg } = ring;
    const d = arcD(0, 0, r, -90, 180);
    const needle = ring.kind === "main" ? cfg.needle === true : cfg.mode === "needle";
    const staticMode = ring.kind === "inner" && cfg.mode === "static";
    const rawSegs = objectOf(cfg.segments);
    const { stops, froms } = stopsOf(rawSegs, ring.min, ring.max);
    const gradient = cfg.gradient === true;
    const gradBg = cfg.gradient_background === true;
    const resolution = clamp(numOf(cfg.gradient_resolution) ?? RES[str(cfg.gradient_resolution) ?? "auto"] ?? RES.auto!, 4, 60);
    const cap = roundOf(cfg.round);
    const frac = ring.value === undefined ? undefined : clamp((ring.value - ring.min) / (ring.max - ring.min || 1), 0, 1);
    const stepColor = (f: number) => colorAtPos(stops, f) ?? "accent";
    const slice = (a: number, b: number, color: string, opacity: number | undefined, kk: string, lineCap: "butt" | "round" = "butt") =>
      <Path key={kk} d={d} stroke={color} strokeWidth={w} trimStart={round2(a)} trimEnd={round2(b)} lineCap={lineCap} opacity={opacity} {...common} />;
    // Segment colours as solid blocks between the `from` values.
    const blocks = (opacity: number | undefined, tag: string) => {
      const edges = froms.map((x) => x.from);
      froms.forEach((sg, i) => {
        const a = clamp((sg.from - ring.min) / (ring.max - ring.min || 1), 0, 1);
        const b = clamp(((edges[i + 1] ?? ring.max) - ring.min) / (ring.max - ring.min || 1), 0, 1);
        if (b > a) dials.push(slice(a, b, sg.color, opacity, `${key}${tag}${i}`));
      });
      if (!froms.length) stops.forEach((st, i) => { const nxt = stops[i + 1]?.pos ?? 1; dials.push(slice(clamp(i ? st.pos : 0, 0, 1), clamp(nxt, 0, 1), st.color, opacity, `${key}${tag}${i}`)); });
    };
    const grad = (a: number, b: number, opacity: number | undefined, tag: string) => {
      const n = Math.max(2, Math.ceil(resolution * (b - a)));
      for (let i = 0; i < n; i++) { const f0 = a + ((b - a) * i) / n, f1 = a + ((b - a) * (i + 1)) / n; dials.push(slice(f0, Math.min(1, f1 + 0.003), stepColor((f0 + f1) / 2), opacity, `${key}${tag}${i}`)); }
    };
    let color: string | undefined;
    if (needle || staticMode) {
      if (!stops.length) dials.push(<Path key={`${key}bg`} d={d} stroke="secondary" strokeWidth={w} opacity={0.25} lineCap={cap} {...common} />);
      else if (gradient) grad(0, 1, undefined, "g");
      else blocks(undefined, "b");
    } else {
      // Severity gauge: a track, then the filled part.
      if (gradBg && stops.length) grad(0, 1, 0.35, "gb");
      else dials.push(<Path key={`${key}bg`} d={d} stroke="secondary" strokeWidth={w} opacity={0.25} lineCap={cap} {...common} />);
      if (frac !== undefined) {
        const from = cfg.severity_centered === true ? 0.5 : 0;
        const a = Math.min(from, frac), b = Math.max(from, frac);
        const mode = str(cfg.severity_color_mode) ?? "basic";
        const basic = [...froms].reverse().find((x) => ring.value! >= x.from)?.color;
        color = mode === "interpolation" ? colorAtPos(stops, frac) : mode === "gradient" ? undefined : basic ?? froms[0]?.color;
        if (b > a) {
          if (mode === "gradient" && stops.length) grad(a, b, undefined, "gf");
          else dials.push(slice(a, b, color ?? "accent", undefined, `${key}fg`, cap));
        }
        if (cfg.marker === true || (ring.kind === "main" && config.marker === true)) {
          const [x, y] = at(0, 0, r, -90 + frac * 180);
          dials.push(<Path key={`${key}mk`} d={circle(x, y, w * 0.28)} fill="primary" {...common} />);
        }
      }
    }
    if (needle && frac !== undefined) {
      const nc = col(cfg.needle_color, "primary")!;
      const kind = ring.kind === "main" ? (hasInner || onMain ? "main_needle_inner" : "main_needle") : "inner_needle";
      const path = config.needle_style === "ha" && ring.kind === "main"
        ? `M${round2(at(0, 0, r - w / 2 - 2, -90 + frac * 180)[0])} ${round2(at(0, 0, r - w / 2 - 2, -90 + frac * 180)[1])}L${round2(at(0, 0, r + w / 2, -90 + frac * 180)[0])} ${round2(at(0, 0, r + w / 2, -90 + frac * 180)[1])}`
        : transformPath(shape(ring.kind === "main" ? "main_needle" : "inner_needle", kind), frac * 180, 1, 0, 0);
      if (path) dials.push(<Path key={`${key}n`} d={path} fill={config.needle_style === "ha" ? "none" : nc} stroke={config.needle_style === "ha" ? nc : "none"} strokeWidth={config.needle_style === "ha" ? 2 : 0} lineCap="round" {...common} />);
    }
    // Min / max indicators and the setpoint.
    for (const which of ["min", "max"] as const) {
      const spec = cfg[`${which}_indicator`];
      const v = resolve(spec, ring.owner);
      if (v === undefined || !isObj(spec)) continue;
      const f = clamp((v - ring.min) / (ring.max - ring.min || 1), 0, 1);
      const c = col(spec.color, "#ffffff")!;
      const [x1, y1] = at(0, 0, r - w / 2, -90 + f * 180), [x2, y2] = at(0, 0, r + w / 2, -90 + f * 180);
      dials.push(<Path key={`${key}${which}`} d={`M${round2(x1)} ${round2(y1)}L${round2(x2)} ${round2(y2)}`} stroke={c} strokeWidth={2} opacity={numOf(spec.opacity) ?? 0.8} lineCap="round" {...common} />);
      if (spec.label === true && ring.kind === "main") {
        const [lx, ly] = at(0, 0, r - w / 2 - 6, -90 + f * 180);
        const p = numOf(spec.precision);
        labels.push(<Text key={`${key}${which}l`} size={Math.round(clamp(9 * S / 150, 8, 16))} color={col(spec.label_color, "#111111")} background={c} backgroundOpacity={0.9} cornerRadius={4} padding={2} offsetX={Math.round(lx * S / 100)} offsetY={Math.round((ly + 50) * S / 100 - gh + 8)}>{p !== undefined ? v.toFixed(clamp(p, 0, 6)) : String(round2(v))}</Text>);
      }
    }
    const sp = cfg.setpoint ?? (ring.kind === "main" ? config.setpoint : undefined);
    const spv = resolve(sp, ring.owner);
    if (spv !== undefined && isObj(sp)) {
      const f = clamp((spv - ring.min) / (ring.max - ring.min || 1), 0, 1);
      const c = col(sp.color, "error")!;
      const path = transformPath(shape(ring.kind === "main" ? "main_setpoint_needle" : "inner_setpoint_needle", ring.kind === "main" ? "main_setpoint_needle" : "inner_setpoint_needle"), f * 180, 1, 0, 0);
      if (path) dials.push(<Path key={`${key}sp`} d={path} fill={c} {...common} />);
      if (sp.label === true && ring.kind === "main") {
        const [lx, ly] = at(0, 0, r - w / 2 - 6, -90 + f * 180);
        const p = numOf(sp.precision);
        labels.push(<Text key={`${key}spl`} size={Math.round(clamp(9 * S / 150, 8, 16))} color={col(sp.label_color, "#ffffff")} background={c} backgroundOpacity={0.9} cornerRadius={4} padding={2} offsetX={Math.round(lx * S / 100)} offsetY={Math.round((ly + 50) * S / 100 - gh + 8)}>{p !== undefined ? spv.toFixed(clamp(p, 0, 6)) : String(round2(spv))}</Text>);
      }
    }
    return { color };
  }

  drawRing({ r: mainR, w: mainW, min, max, value, cfg: config, owner: e, kind: "main" }, "m");
  if (hasInner) drawRing({ r: innerR, w: innerW, min: iMin, max: iMax, value: innerValue, cfg: inner!, owner: e2, kind: "inner" }, "i");
  if (onMain && innerValue !== undefined) {
    const f = clamp((innerValue - iMin) / (iMax - iMin || 1), 0, 1);
    const path = transformPath(shape("inner_needle", "inner_needle_on_main"), f * 180, 1, 0, 0);
    if (path) dials.push(<Path key="onmain" d={path} fill={col(inner!.needle_color, "primary")} {...common} />);
  }

  // ---- texts ----
  const unitOf = (cfg: unknown, owner: HassEntity | undefined, attr?: unknown) => (isObj(cfg) && typeof cfg.unit_of_measurement === "string" ? cfg.unit_of_measurement : attr ? "" : entityUnit(owner));
  const texts = isObj(config.value_texts) ? config.value_texts : {};
  const tp = isObj(texts.primary) ? texts.primary : {}, ts = isObj(texts.secondary) ? texts.secondary : {};
  const textOf = (cfg: Obj, legacy: unknown, legacyUnit: unknown, fallback: string, owner: HassEntity | undefined, attr: unknown, numeric: boolean) => {
    const v = cfg.value !== undefined ? String(cfg.value) : legacy !== undefined ? String(legacy) : fallback;
    const unit = typeof legacyUnit === "string" && cfg.unit_of_measurement === undefined ? legacyUnit : unitOf(cfg, owner, attr);
    return { text: v, unit: numeric ? unit : "", before: cfg.unit_before_value === true };
  };
  const mainState = value !== undefined ? (typeof config.value === "string" && config.value !== "" ? config.value : e && !str(config.attribute) ? e.state : String(round2(value))) : e ? (e.state === "unavailable" ? s.unavailable : String(e.state)) : "";
  const prim = textOf(tp, config.primary, config.primary_unit, mainState, e, config.attribute, value !== undefined);
  const secState = inner ? (innerValue !== undefined ? (typeof inner.value === "string" && inner.value !== "" ? inner.value : e2 && !str(inner.attribute) ? e2.state : String(round2(innerValue))) : e2?.state ?? "") : e2 ? e2.state : "";
  const sec = textOf(ts, config.secondary, config.secondary_unit, secState, e2, inner?.attribute, innerValue !== undefined || (!inner && numOf(e2?.state) !== undefined));
  const iconText = (t: string) => /^icon\((.+)\)$/.exec(t.trim())?.[1];
  const reduce = clamp(numOf(tp.font_size_reduction) ?? 0, 0, 15);
  const primSize = Math.round(clamp(S * 0.16 - reduce * k, 12, 56));
  const secSize = Math.round(clamp(S * 0.085, 10, 28));
  const textNode = (t: { text: string; unit: string; before: boolean }, size: number, cfg: Obj, key: string): ReactNode => {
    if (t.text === "" && !t.unit) return null;
    const icon = iconText(t.text);
    const color = col(cfg.color, "primary")!;
    // Long texts ("unavailable") shrink to fit the middle of the gauge.
    size = Math.round(Math.max(9, Math.min(size, (S * 0.55) / (Math.max(1, t.text.length + (t.unit ? t.unit.length * 0.5 : 0)) * 0.56))));
    const body = icon
      ? <Icon key={key} name={icon} size={size} color={color} />
      : (
        <HStack key={key} spacing={2} align="bottom">
          {t.before && t.unit ? <Text size={Math.max(8, Math.round(size * 0.55))} color={color} lineLimit={1}>{t.unit}</Text> : null}
          <Text size={size} weight="semibold" color={color} lineLimit={1} monospacedDigit>{t.text}</Text>
          {!t.before && t.unit ? <Text size={Math.max(8, Math.round(size * 0.55))} color={color} lineLimit={1}>{t.unit}</Text> : null}
        </HStack>
      );
    const handlers = act(cfg, false);
    return handlers.onPress || handlers.onLongPress || handlers.onDoubleTap ? <Pressable key={key} {...handlers}>{body}</Pressable> : body;
  };
  const textLines: ReactNode[] = [];
  const secondaryAbove = hasInner;
  const secNode = textNode(sec, secSize, ts, "s");
  if (secondaryAbove && secNode) textLines.push(secNode);
  textLines.push(textNode(prim, primSize, tp, "p"));
  if (!secondaryAbove && secNode) textLines.push(secNode);

  // Icons on the left and right.
  const iconBox = (cfg: unknown, side: "left" | "right"): ReactNode => {
    if (!isObj(cfg)) return null;
    let name: string | undefined, color: string | undefined, label: string | undefined;
    const val = typeof cfg.value === "string" ? cfg.value : undefined;
    if (cfg.type === "battery") {
      const b = get(val);
      const level = numOf(b?.state);
      if (level === undefined) return null;
      const th = numOf(cfg.threshold);
      if (th !== undefined && level > th) return null;
      const charging = ["charging", "on"].includes(get(str(cfg.state))?.state ?? "");
      const step = Math.min(100, Math.max(0, Math.round(level / 10) * 10));
      name = charging ? (step >= 100 ? "mdi:battery-charging-100" : `mdi:battery-charging-${step}`) : step >= 100 ? "mdi:battery" : step === 0 ? "mdi:battery-outline" : `mdi:battery-${step}`;
      color = level <= 20 ? "error" : level <= 40 ? "warning" : "success";
      label = cfg.hide_label === true ? undefined : `${Math.round(level)}%`;
    } else if (cfg.type === "hvac-mode" || cfg.type === "swing-mode") {
      const c = get(val ?? str(config.feature_entity) ?? id);
      if (!c) return null;
      if (cfg.type === "hvac-mode") name = HVAC_ICON[c.state] ?? "mdi:thermostat";
      else name = c.attributes.swing_mode === "off" ? "mdi:arrow-oscillating-off" : "mdi:arrow-oscillating";
    } else if (cfg.type === "template") {
      const o = objectOf(cfg.value);
      if (!isObj(o) || typeof o.icon !== "string") return null;
      name = o.icon; color = col(o.color); label = typeof o.label === "string" ? o.label : undefined;
    }
    if (!name) return null;
    const body = (
      <VStack spacing={0} align="center">
        <Icon name={name} size={Math.round(clamp(S * 0.1, 14, 30))} color={color ?? "secondary"} />
        {label ? <Text size={Math.round(clamp(S * 0.05, 9, 14))} color={col(cfg.label_color, "primary")} lineLimit={1}>{label}</Text> : null}
      </VStack>
    );
    const h = act(cfg, false);
    const wrapped = h.onPress || h.onLongPress || h.onDoubleTap ? <Pressable key={side} {...h}>{body}</Pressable> : body;
    return <VStack key={`ic${side}`} offsetX={Math.round((side === "left" ? -1 : 1) * S * 0.27)}>{wrapped}</VStack>;
  };
  const icons = isObj(config.icons) ? config.icons : {};

  // Titles.
  const titles = isObj(config.titles) ? config.titles : {};
  const title = (cfg: unknown, def: number, key: string): ReactNode => {
    if (!isObj(cfg) || !str(cfg.value)) return null;
    const px = numOf(String(cfg.font_size ?? "").replace("px", "")) ?? def;
    return <Text key={key} size={Math.round(clamp(px * k * 1.2, 9, 30))} color={col(cfg.color, "primary")} lineLimit={1} alignment="center">{str(cfg.value)}</Text>;
  };

  // ---- features ----
  const featureEntityId = str(config.feature_entity) ?? id;
  const fe = get(featureEntityId);
  const features = (Array.isArray(config.features) ? config.features : []).filter(isObj);
  const pages = features.filter((f) => f.type !== "overview");
  const hasOverview = features.some((f) => f.type === "overview");
  const callSvc = (domain: string, service: string, data: Record<string, JSONValue>, target: string | undefined) => {
    setFailed(null);
    call(domain, service, data, target ? { entity_id: target } : undefined).catch((err: HomaticError) => setFailed(s.failed(err.code)));
  };
  const featureBody = (f: Obj): ReactNode => {
    switch (f.type) {
      case "adjust-temperature": {
        const t = numOf(fe?.attributes.temperature);
        if (!fe || t === undefined) return null;
        const step = numOf(fe.attributes.target_temp_step) ?? numOf(fe.attributes.target_temperature_step) ?? 0.5;
        const set = (v: number) => callSvc("climate", "set_temperature", { temperature: round2(v) }, fe.entity_id);
        return (
          <HStack spacing={14} align="center">
            <Pressable accessibilityLabel={s.down} padding={6} onPress={() => set(t - step)}><Icon name="mdi:minus" size={22} /></Pressable>
            <Text size={22} weight="semibold" monospacedDigit>{`${t}${entityUnit(fe) || "°"}`}</Text>
            <Pressable accessibilityLabel={s.up} padding={6} onPress={() => set(t + step)}><Icon name="mdi:plus" size={22} /></Pressable>
          </HStack>
        );
      }
      case "climate-hvac-modes": case "climate-fan-modes": case "climate-preset-modes": case "climate-swing-modes": {
        if (!fe) return null;
        const spec = { "climate-hvac-modes": ["hvac_modes", "hvac_modes", "set_hvac_mode", "hvac_mode"], "climate-fan-modes": ["fan_modes", "fan_modes", "set_fan_mode", "fan_mode"], "climate-preset-modes": ["preset_modes", "preset_modes", "set_preset_mode", "preset_mode"], "climate-swing-modes": ["swing_modes", "swing_modes", "set_swing_mode", "swing_mode"] }[f.type as string]!;
        const available = Array.isArray(fe.attributes[spec[1]!]) ? (fe.attributes[spec[1]!] as string[]) : [];
        const wanted = Array.isArray(f[spec[0]!]) ? (f[spec[0]!] as string[]) : available;
        const list = wanted.filter((m) => !available.length || available.includes(m)).map(String);
        const current = f.type === "climate-hvac-modes" ? fe.state : String(fe.attributes[spec[3]!] ?? "");
        if (!list.length) return null;
        return <Picker value={current} style={list.length <= 4 ? "segmented" : "menu"} accessibilityLabel={s.features[f.type as string]} options={list.map((m) => ({ value: m, label: s.modes[m] ?? m }))} onChange={({ value: v }: { value: string }) => callSvc("climate", spec[2]!, { [spec[3]!]: v }, fe.entity_id)} />;
      }
      case "custom": {
        const controls = (Array.isArray(f.controls) ? f.controls : []).filter(isObj).slice(0, 5);
        return (
          <HStack spacing={10} align="center">
            {controls.map((c, i) => {
              const target = str(c.entity) ?? featureEntityId;
              const ent = get(target);
              const attr = str(c.attribute);
              const cur = ent ? (attr ? ent.attributes[attr] : ent.state) : undefined;
              const want = c.active_state;
              let active = false;
              if (want !== undefined && cur !== undefined && cur !== null) {
                const a = numOf(cur), b = numOf(want);
                const op = String(c.active_operator ?? "eq");
                if (a !== undefined && b !== undefined) active = { eq: a === b, "==": a === b, ne: a !== b, "!=": a !== b, gt: a > b, ">": a > b, gte: a >= b, ">=": a >= b, lt: a < b, "<": a < b, lte: a <= b, "<=": a <= b }[op] ?? false;
                else active = op === "eq" || op === "==" ? String(cur) === String(want) : op === "ne" || op === "!=" ? String(cur) !== String(want) : false;
              }
              const act2 = typeof c.action === "string" ? c.action : "";
              const [dom, svc] = act2.split(".");
              const tgt = isObj(c.target) ? undefined : target;
              return (
                <Pressable key={i} accessibilityLabel={str(c.icon) ?? act2} padding={8} background={active ? col(c.icon_color, "accent") : "secondary"} backgroundOpacity={active ? 0.3 : 0.12} cornerRadius={10}
                  onPress={() => { if (dom && svc) callSvc(dom, svc, isObj(c.data) ? c.data : {}, isObj(c.target) ? (str(c.target.entity_id) ?? undefined) : tgt); }}>
                  <Icon name={str(c.icon) ?? "mdi:circle"} size={22} color={active ? col(c.icon_color, "accent") : "primary"} />
                </Pressable>
              );
            })}
          </HStack>
        );
      }
      default: return null;
    }
  };
  const pageIcon = (f: Obj) => (f.type === "custom" ? str(f.page_icon) ?? "mdi:tune" : PAGE_ICON[f.type as string] ?? "mdi:tune");
  const pageNow = Math.min(page, Math.max(0, pages.length - 1));
  const featureNode = pages.length ? (
    <VStack spacing={6} align="center" fillWidth>
      {hasOverview || pages.length > 1 ? (
        <HStack spacing={6} align="center">
          {pages.map((f, i) => (
            <Pressable key={i} accessibilityLabel={`${s.page} ${i + 1}: ${s.features[f.type as string] ?? ""}`} padding={6} background={i === pageNow ? "accent" : "none"} backgroundOpacity={0.2} cornerRadius={8} onPress={() => setPage(i)}>
              <Icon name={pageIcon(f)} size={18} color={i === pageNow ? col(f.page_icon_color, "accent") ?? "accent" : "secondary"} />
            </Pressable>
          ))}
        </HStack>
      ) : null}
      {featureBody(pages[pageNow]!)}
    </VStack>
  ) : null;

  const header = str(config.header);
  const accessibility = `${prim.text} ${prim.unit}`.trim();
  const dialHandlers = act(config, true);
  return (
    <VStack spacing={6} align="center" fillWidth>
      {header ? <Text style="headline" lineLimit={1}>{header}</Text> : null}
      <Pressable accessibilityLabel={accessibility || s.gauge} {...dialHandlers}>
        <ZStack width={S} height={gh} align="bottom">
          {dials}
          {labels}
          <VStack spacing={0} align="center" width={Math.round(S * 0.55)}>{textLines}</VStack>
          {iconBox(icons.left, "left")}
          {iconBox(icons.right, "right")}
        </ZStack>
      </Pressable>
      {title(titles.primary, 15, "t1")}
      {title(titles.secondary, 14, "t2")}
      {featureNode}
      {failed ? <Text style="caption" color="error">{failed}</Text> : null}
    </VStack>
  );
}
