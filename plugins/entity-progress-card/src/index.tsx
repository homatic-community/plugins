import { useState, type ReactNode } from "react";
import { HStack, Icon, Path, Pressable, Spacer, Text, VStack, ZStack, entityIcon, useAction, useConfig, useEntities, useHistory, useLayout, useLocale, useNow, useTemplate, type HassEntity, type HomaticError } from "@homatic/sdk";
import {
  MAX_TEMPLATES, SIZES, THEME_ICON, THEME_RANGE, clamp, colourOf, entityUnit, isObj, isTemplate, mix, numOf, relativeTime, round2, str, templatePaths, withRendered, zoneAt, zonesOf, type Obj, type Zone,
} from "./model.ts";
import { strings } from "./strings.ts";

type Kind = "card" | "badge" | "feature";
const TYPES: Record<string, { kind: Kind; template: boolean; multi: boolean }> = {
  "custom:entity-progress-card": { kind: "card", template: false, multi: false },
  "custom:entity-progress-card-template": { kind: "card", template: true, multi: false },
  "custom:entity-progress-badge": { kind: "badge", template: false, multi: false },
  "custom:entity-progress-badge-template": { kind: "badge", template: true, multi: false },
  "custom:entity-progress-feature": { kind: "feature", template: false, multi: false },
  "custom:entity-progress-multi-card": { kind: "card", template: false, multi: true },
  "custom:entity-progress-multi-feature": { kind: "feature", template: false, multi: true },
};
const compact = (n: number) => { const a = Math.abs(n); return a >= 1e9 ? `${round2(n / 1e9)}G` : a >= 1e6 ? `${round2(n / 1e6)}M` : a >= 1e3 ? `${round2(n / 1e3)}k` : String(round2(n)); };
const asList = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : typeof v === "string" ? v.split(",").map((x) => x.trim()).filter(Boolean) : []);

export default function EntityProgressCard() {
  const raw = useConfig<Obj>();
  const paths = templatePaths(raw).slice(0, MAX_TEMPLATES);
  const rendered = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => useTemplate(paths[k] ?? null)); // eslint-disable-line react-hooks/rules-of-hooks
  const results: Record<string, string | undefined> = {};
  paths.forEach((p, k) => { results[p] = rendered[k]!.result ?? ""; });
  const config = withRendered(raw, results);

  const { language } = useLocale();
  const s = strings(language);
  const { width } = useLayout();
  const now = useNow(60_000);
  const run = useAction();
  const all = useEntities();
  const [failed, setFailed] = useState<string | null>(null);
  const byId = new Map(all.map((x) => [x.entity_id, x]));
  const get = (id: string | undefined): HassEntity | undefined => (id ? byId.get(id) : undefined);

  const kindInfo = TYPES[str(config.type) ?? ""] ?? TYPES["custom:entity-progress-card"]!;
  const { kind, multi } = kindInfo;
  const rowsRaw: Obj[] = multi
    ? (Array.isArray(config.entities) ? config.entities : []).map((x) => (typeof x === "string" ? { entity: x } : isObj(x) ? x : undefined)).filter((x): x is Obj => !!x && !!str(x.entity))
    : [config];
  const rows = rowsRaw.slice(0, 16).map((r) => (multi ? { ...config, ...r } as Obj : r));

  // History for trend and peak markers (a single entity, or the rows of a multi card).
  const histIds = rows.filter((r) => r.trend_indicator || r.peak_marker).map((r) => str(r.entity)).filter((x): x is string => !!x);
  const windowS = Math.max(60, numOf(isObj(rows[0]?.peak_marker) ? (rows[0]!.peak_marker as Obj).window : undefined) ?? numOf(isObj(rows[0]?.trend_indicator) ? (rows[0]!.trend_indicator as Obj).window : undefined) ?? 7200);
  const history = useHistory(histIds.length ? histIds : null, { hours: Math.max(1, Math.ceil(windowS / 3600)), maxPoints: 120 });

  if (multi && !rows.length) return <Text color="error">{s.noEntities}</Text>;
  if (!multi && !str(config.entity) && !(kindInfo.template && config.percent !== undefined)) return <Text color="error">{s.noEntity}</Text>;

  const W = Math.round(clamp(width, 80, 600));
  const go = (action: unknown, entity: string | undefined, def: boolean) => () => {
    setFailed(null);
    if (isObj(action) ? action.action === "none" : !def) return;
    void run(isObj(action) ? action : { action: "more-info" }, entity).catch((err: HomaticError) => setFailed(s.failed(err.code)));
  };

  const resolve = (v: unknown): number | undefined => {
    if (isObj(v)) {
      if (typeof v.entity === "string") { const e = get(v.entity); const a = str(v.attribute); return e ? numOf(a ? e.attributes[a] : e.state) : undefined; }
      return numOf(v.jinja);
    }
    return numOf(v);
  };

  function renderRow(r: Obj, idx: number): ReactNode {
    const id = str(r.entity);
    const e = get(id);
    const attr = str(r.attribute);
    const domain = id?.split(".")[0];
    const hide = new Set(asList(r.hide).concat(multi && kind === "feature" && r.hide === undefined ? ["icon", "name"] : kind === "badge" && r.hide === undefined ? [] : []));
    if (kind !== "card" && r.hide === undefined && !multi) hide.delete("");
    const unavailable = !!id && (!e || e.state === "unavailable");
    const unknown = e?.state === "unknown";
    const centered = r.center_zero === true;
    // Value and range.
    let value: number | undefined, min = resolve(r.min_value), max = resolve(r.max_value);
    const rawState = e ? (attr ? e.attributes[attr] : e.state) : undefined;
    let percentMode = false;
    if (kindInfo.template && r.percent !== undefined && r.percent !== "") { const p = numOf(r.percent); if (p !== undefined) { value = p; min = 0; max = 100; percentMode = true; } }
    else if (e && !attr && domain === "light") { value = e.state === "off" ? 0 : numOf(e.attributes.brightness) !== undefined ? (numOf(e.attributes.brightness)! / 255) * 100 : 100; min = 0; max = 100; percentMode = true; }
    else if (e && !attr && domain === "cover") { value = numOf(e.attributes.current_position); min = 0; max = 100; percentMode = true; }
    else if (e && !attr && domain === "fan") { value = e.state === "off" ? 0 : numOf(e.attributes.percentage) ?? 100; min = 0; max = 100; percentMode = true; }
    else if (e && !attr && domain === "timer") {
      const d = String(e.attributes.duration ?? "0:00:00").split(":").map(Number); const dur = (d[0] ?? 0) * 3600 + (d[1] ?? 0) * 60 + (d[2] ?? 0);
      const fin = typeof e.attributes.finishes_at === "string" ? Date.parse(e.attributes.finishes_at) : undefined;
      const left = e.state === "active" && fin ? Math.max(0, (fin - now) / 1000) : 0;
      value = dur > 0 ? (left / dur) * 100 : 0; min = 0; max = 100; percentMode = true;
    } else {
      value = numOf(rawState);
      if (domain === "counter" || domain === "number" || domain === "input_number") { min ??= numOf(e?.attributes.min); max ??= numOf(e?.attributes.max); }
    }
    const range = typeof r.theme === "string" ? THEME_RANGE[r.theme] : undefined;
    if (range && !Array.isArray(r.custom_theme)) { min ??= range[0]; max ??= range[1]; }
    max ??= 100;
    min ??= centered ? -max : 0;
    if (max === min) max = min + 1;
    let pct = value === undefined ? undefined : clamp(((value - min) / (max - min)) * 100, 0, 100);
    if (r.reverse === true && pct !== undefined) pct = 100 - pct;
    // Colour zones.
    const zones: Zone[] | undefined = zonesOf(r.theme, r.custom_theme);
    const realUnit = Array.isArray(r.custom_theme) || (typeof r.theme === "string" && r.theme in THEME_RANGE);
    const zoneValue = realUnit ? value : pct === undefined ? undefined : centered ? (pct - 50) * 2 : pct;
    const zone = zones && zoneValue !== undefined ? zoneAt(zones, zoneValue) : undefined;
    const themeKey = typeof r.theme === "string" ? r.theme : "";
    const barColor = colourOf(r.bar_color) ?? zone?.color ?? colourOf(r.color) ?? "accent";
    const iconColor = colourOf(r.color) ?? zone?.color ?? "accent";
    const color = zones && !Array.isArray(r.custom_theme) ? zones : zones;
    void color;
    // Text.
    const dec = numOf(r.decimal);
    let valueText = "";
    if (unavailable) valueText = e ? s.unavailable : "";
    else if (unknown) valueText = s.unknown;
    else if (value !== undefined) {
      const shown = percentMode ? value : value;
      let t = r.value_compact === true ? compact(shown) : dec !== undefined ? shown.toFixed(clamp(Math.round(dec), 0, 6)) : String(percentMode ? Math.round(shown) : round2(shown));
      if (r.value_sign === true && shown > 0) t = "+" + t;
      valueText = t;
    } else valueText = rawState === undefined || rawState === null ? "" : String(rawState);
    const unit = hide.has("unit") ? "" : typeof r.unit === "string" ? r.unit : percentMode ? "%" : attr ? "" : entityUnit(e);
    const space = r.unit_spacing === "none" ? "" : r.unit_spacing === "space" ? " " : unit === "%" ? "" : " ";
    const valueFull = value === undefined ? valueText : r.unit_position === "before" ? `${unit}${space}${valueText}` : `${valueText}${unit ? space + unit : ""}`;
    const name = str(r.name) ?? String(e?.attributes.friendly_name ?? id ?? "");
    const second: string[] = [];
    for (const k of asList(r.state_content)) {
      if (!e) break;
      if (k === "state") second.push(String(e.state));
      else if (k === "last_changed" || k === "last_updated") second.push(relativeTime(Date.parse(k === "last_changed" ? e.last_changed : e.last_updated) || now, now));
      else if (k in e.attributes) second.push(String(e.attributes[k]));
    }
    if (str(r.custom_info)) second.push(String(r.custom_info));
    const secondary = typeof r.secondary === "string" && kindInfo.template ? r.secondary : second.join(" · ");
    const iconName = (themeKey && THEME_ICON[themeKey] ? THEME_ICON[themeKey]!(value ?? 0) : zone?.icon) ?? str(r.icon) ?? (e ? entityIcon(e) : "mdi:gauge");
    // Alert.
    const alert = isObj(r.alert_when) ? r.alert_when : undefined;
    const above = alert ? resolve(alert.above) : undefined, below = alert ? resolve(alert.below) : undefined;
    const alerting = !!alert && value !== undefined && ((above !== undefined && value > above) || (below !== undefined && value < below));
    const alertColor = colourOf(alert?.color) ?? "error";
    // The bar.
    const thick = SIZES[str(r.bar_size) ?? (kind === "feature" && !multi ? "xlarge" : "small")] ?? 6;
    const bw = kind === "badge" ? 44 : kind === "card" ? W - 16 : W; // a card row has 8 pt padding
    const bar = hide.has("progress_bar") ? null : (() => {
      const t = Math.max(3, thick);
      const vb = `0 0 ${bw} ${t}`;
      const c = { viewBox: vb, width: bw, height: t } as const;
      const line = (x1: number, x2: number, col: string, op?: number, kk?: string, extra: Record<string, unknown> = {}) => x2 > x1 ? <Path key={kk} d={`M${round2(x1)} ${t / 2}L${round2(x2)} ${t / 2}`} stroke={col} strokeWidth={t} opacity={op} lineCap="butt" {...c} {...extra} /> : null;
      const parts: ReactNode[] = [];
      const segs = Math.round(numOf(r.bar_segments) ?? 0);
      const dash = segs >= 2 ? { dash: [round2(Math.max(1, bw / segs - 2)), 2] } : {};
      const rtl = r.bar_orientation === "rtl" || r.bar_orientation === "down";
      const X = (p: number) => (rtl ? bw - (p / 100) * bw : (p / 100) * bw);
      const mode = str(r.bar_color_mode) ?? "auto";
      const hasZones = !!zones;
      const full = hasZones && (mode === "rainbow_full" || mode === "segment_full");
      const cap = segs >= 2 ? "butt" : "round";
      // Track (or the whole scale in the *_full modes).
      if (full) {
        const edges = zones!.map((z2) => ({ ...z2, a: clamp(((realUnit ? z2.min : z2.min) - (realUnit ? min! : centered ? -100 : 0)) / ((realUnit ? max! - min! : centered ? 200 : 100)), 0, 1), b: clamp((z2.max - (realUnit ? min! : centered ? -100 : 0)) / (realUnit ? max! - min! : centered ? 200 : 100), 0, 1) }));
        for (const z2 of edges) {
          if (mode === "segment_full") parts.push(line(z2.a * bw, z2.b * bw, z2.color, 0.9, `z${z2.min}`));
          else for (let i = 0; i < 8; i++) { const f0 = z2.a + ((z2.b - z2.a) * i) / 8, f1 = z2.a + ((z2.b - z2.a) * (i + 1)) / 8; const next = edges.find((q) => q.min === z2.max); parts.push(line(f0 * bw, f1 * bw + 0.5, next ? mix(z2.color, next.color, (i + 0.5) / 8) : z2.color, 0.9, `z${z2.min}-${i}`)); }
        }
        if (pct !== undefined) parts.push(<Path key="marker" d={`M${round2(clamp(X(pct), 3, bw - 3))} 0L${round2(clamp(X(pct), 3, bw - 3))} ${t}`} stroke="primary" strokeWidth={3} lineCap="round" {...c} />);
      } else {
        parts.push(<Path key="track" d={`M${t / 2} ${t / 2}L${bw - t / 2} ${t / 2}`} stroke="secondary" strokeWidth={t} opacity={0.2} lineCap={cap} {...dash} {...c} />);
        if (pct !== undefined) {
          const [a, b] = centered ? [Math.min(50, pct), Math.max(50, pct)] : [0, pct];
          if (b > a) {
            if (hasZones && (mode === "segment" || mode === "rainbow")) {
              const span = realUnit ? max! - min! : centered ? 200 : 100, base = realUnit ? min! : centered ? -100 : 0;
              for (const z2 of zones!) {
                const za = clamp(((z2.min - base) / span) * 100, a, b), zb = clamp(((z2.max - base) / span) * 100, a, b);
                if (zb > za) { if (mode === "segment") parts.push(line(X(za) < X(zb) ? X(za) : X(zb), X(za) < X(zb) ? X(zb) : X(za), z2.color, undefined, `s${z2.min}`, dash)); else for (let i = 0; i < 6; i++) { const f0 = za + ((zb - za) * i) / 6, f1 = za + ((zb - za) * (i + 1)) / 6; parts.push(line(Math.min(X(f0), X(f1)), Math.max(X(f0), X(f1)) + 0.4, z2.color, undefined, `r${z2.min}-${i}`, dash)); } }
              }
            } else parts.push(<Path key="fill" d={`M${round2(Math.min(X(a), X(b)) + (rtl || a > 0 ? 0 : t / 2))} ${t / 2}L${round2(Math.max(X(a), X(b)) - (rtl && a === 0 ? 0 : 0))} ${t / 2}`} stroke={barColor} strokeWidth={t} lineCap={cap} {...dash} {...c} />);
          }
        }
      }
      // Watermarks.
      if (isObj(r.watermark) || r.watermark === true) {
        const wm = isObj(r.watermark) ? r.watermark : {};
        for (const side of ["low", "high"] as const) {
          const v = wm[side] === false ? undefined : numOf(isObj(wm[side]) ? (wm[side] as Obj).value : wm[side]) ?? (side === "low" ? 20 : 80);
          if (v === undefined) continue;
          parts.push(<Path key={`w${side}`} d={`M${round2(X(clamp(v, 0, 100)))} 0L${round2(X(clamp(v, 0, 100)))} ${t}`} stroke={colourOf(wm.color) ?? "primary"} strokeWidth={numOf(String(wm.line_size ?? "1").replace("px", "")) ?? 1} opacity={numOf(wm.opacity) ?? 0.8} {...c} />);
        }
      }
      // Peak markers from the history.
      const pts = id ? history.data?.[id] : undefined;
      if (r.peak_marker && pts && pts.length > 1 && pct !== undefined) {
        const vs = pts.map((p) => p.v).filter((x): x is number => typeof x === "number");
        if (vs.length) {
          const to = (v: number) => clamp(((v - min!) / (max! - min!)) * 100, 0, 100);
          for (const [k2, v] of [["lo", Math.min(...vs)], ["hi", Math.max(...vs)], ["avg", vs.reduce((x, y) => x + y, 0) / vs.length]] as const) parts.push(<Path key={`pk${k2}`} d={`M${round2(X(to(v)))} 0L${round2(X(to(v)))} ${t}`} stroke="primary" strokeWidth={1.5} opacity={0.8} {...c} />);
        }
      }
      return <ZStack key="bar" width={bw} height={t}>{parts}</ZStack>;
    })();
    // Trend arrow.
    let trend: string | undefined;
    const ti = r.trend_indicator;
    const pts2 = id ? history.data?.[id] : undefined;
    if (ti && pts2 && pts2.length > 1 && value !== undefined) {
      const vs = pts2.map((p) => p.v).filter((x): x is number => typeof x === "number");
      const th = numOf(isObj(ti) ? ti.threshold : 0) ?? 0;
      const basis = isObj(ti) && ti.basis === "start" ? vs[0] : vs.reduce((x, y) => x + y, 0) / (vs.length || 1);
      if (basis !== undefined) { const diff = ((value - basis) / (max! - min!)) * 100; if (diff > th) trend = "mdi:arrow-up"; else if (diff < -th) trend = "mdi:arrow-down"; }
    }
    const open = go(r.tap_action, id, true), hold = isObj(r.hold_action) ? go(r.hold_action, id, false) : undefined, dbl = isObj(r.double_tap_action) ? go(r.double_tap_action, id, false) : undefined;
    const vertical = r.layout === "vertical";
    const iconNode = hide.has("icon") ? null : (() => {
      const node = <VStack padding={hide.has("shape") ? 0 : 8} background={hide.has("shape") ? "none" : iconColor} backgroundOpacity={0.2} cornerRadius={hide.has("shape") ? 0 : 20}><Icon name={iconName} size={22} color={iconColor} /></VStack>;
      return isObj(r.icon_tap_action) || isObj(r.icon_hold_action) || isObj(r.icon_double_tap_action)
        ? <Pressable key="icon" onPress={go(r.icon_tap_action, id, false)} onLongPress={isObj(r.icon_hold_action) ? go(r.icon_hold_action, id, false) : undefined} onDoubleTap={isObj(r.icon_double_tap_action) ? go(r.icon_double_tap_action, id, false) : undefined}>{node}</Pressable> : node;
    })();
    const nameBlock = (hide.has("name") && (hide.has("secondary_info") || !secondary)) ? null : (
      <VStack key="names" spacing={1} align="leading">
        {hide.has("name") ? null : <Text style="subheadline" weight="medium" lineLimit={r.multiline === true ? 3 : 1}>{name}</Text>}
        {secondary && !hide.has("secondary_info") ? <Text style="caption" color="secondary" lineLimit={1}>{secondary}</Text> : null}
      </VStack>
    );
    // The value keeps its full width (a narrow card truncates the name, never "64 %").
    const valueSize = kind === "badge" ? 13 : 16;
    const valueNode = hide.has("value") || !valueFull ? null : <Text key="val" size={valueSize} weight="semibold" monospacedDigit color={unavailable || unknown ? "secondary" : "primary"} lineLimit={1} alignment="trailing" width={Math.min(Math.ceil(valueFull.length * valueSize * 0.68) + 4, Math.round(W / 2))}>{valueFull}</Text>;
    const trendNode = trend ? <Icon key="trend" name={trend} size={14} color="secondary" /> : null;

    let inner: ReactNode;
    if (kind === "badge") inner = <HStack spacing={6} align="center" padding={6} background={alerting ? alertColor : "secondary"} backgroundOpacity={alerting ? 0.25 : 0.12} cornerRadius={18}>{iconNode}{nameBlock}{valueNode}{bar}</HStack>;
    else if (kind === "feature") inner = <VStack spacing={2} align="leading">{iconNode || nameBlock ? <HStack spacing={8} align="center">{iconNode}{nameBlock}<Spacer />{valueNode}</HStack> : null}{bar}{!iconNode && !nameBlock && valueNode && !multi ? <HStack>{<Spacer />}{valueNode}</HStack> : null}</VStack>;
    else if (vertical) inner = <VStack spacing={6} align="center" fillWidth>{iconNode}{nameBlock}{valueNode}{bar}</VStack>;
    else inner = <VStack spacing={8} align="leading" padding={kind === "card" ? 8 : 0} background={alerting && (alert?.highlight === "background" || alert?.highlight === undefined && false) ? alertColor : "none"} backgroundOpacity={0.18} borderColor={alerting && alert?.highlight !== "background" && alert?.highlight !== "label" ? alertColor : undefined} borderWidth={alerting && alert?.highlight !== "background" && alert?.highlight !== "label" ? 2 : undefined} cornerRadius={12}>
      <HStack spacing={10} align="center">{iconNode}{nameBlock}<Spacer />{trendNode}{valueNode}</HStack>
      {alerting && alert?.highlight === "label" ? <Text size={11} weight="semibold" color={alertColor}>{str(alert.label) ?? "!"}</Text> : null}
      {bar}
    </VStack>;
    return (
      <Pressable key={idx} accessibilityLabel={`${name} ${valueFull}`.trim()} onPress={open} onLongPress={hold} onDoubleTap={dbl}>
        {inner}
      </Pressable>
    );
  }

  return (
    <VStack spacing={multi ? 8 : 4} align="leading" fillWidth>
      {rows.map((r, i) => renderRow(r, i))}
      {failed ? <Text style="caption" color="error">{failed}</Text> : null}
    </VStack>
  );
}
