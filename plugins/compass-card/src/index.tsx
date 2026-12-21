import { useRef, useState, type ReactNode } from "react";
import { HStack, Icon, Image, Path, Pressable, Text, VStack, ZStack, useAction, useConfig, useEntities, useLayout, useLocale, type HassEntity, type HomaticError, type JSONValue } from "@homatic/sdk";
import {
  abbreviation, circlePath, clamp, colourOf, directionOf, dynamicsOf, isGone, isObj, localPath, numOf, pickStyle, readValue, resolveStyle, roseFor, round2, str, valueText,
  type Dynamic, type Obj, type Style,
} from "./model.ts";
import { strings } from "./strings.ts";

const MAX_INDICATORS = 10;
const MAX_VALUES = 12;
const CIRCLE_R = 62;
const DEFAULT_RADIUS = 70;

interface Part { style: Style; dyn: Dynamic[] }
const part = (raw: unknown, defaults: Style = {}): Part => {
  const o = isObj(raw) ? raw : {};
  return { style: { ...defaults, ...pickStyle(o) }, dyn: dynamicsOf(o.dynamic_style) };
};

export default function CompassCard() {
  const config = useConfig<Obj>();
  const { language } = useLocale();
  const s = strings(language);
  const { width } = useLayout();
  const run = useAction();
  const all = useEntities();
  const last = useRef<Record<number, number>>({});
  const [failed, setFailed] = useState<string | null>(null);

  const byId = new Map(all.map((e) => [e.entity_id, e]));
  const entityOf = (id: string | undefined): HassEntity | undefined => (id ? byId.get(id) : undefined);

  const rawIndicators = config.indicator_sensors;
  if (!Array.isArray(rawIndicators) || rawIndicators.length === 0) return <Text color="error">{s.noSensors}</Text>;
  const indicators = rawIndicators.filter(isObj).filter((o) => str(o.sensor)).slice(0, MAX_INDICATORS);
  if (indicators.length === 0) return <Text color="error">{s.badSensors}</Text>;
  const values = (Array.isArray(config.value_sensors) ? config.value_sensors : []).filter(isObj).filter((o) => str(o.sensor)).slice(0, MAX_VALUES);

  const rose = roseFor(str(config.language), language);
  const unknownMode = config.unknown_direction === "last" || config.unknown_direction === "hide" ? config.unknown_direction : "north";
  const compass = isObj(config.compass) ? config.compass : {};
  const north = isObj(compass.north) ? compass.north : {};
  const offset = clamp(numOf(north.offset) ?? 0, 0, 360);

  // A dynamic style follows its own sensor, else the part's sensor, else the first value sensor (or first indicator).
  const firstSensor = str(values[0]?.sensor) ?? str(indicators[0]!.sensor);
  const firstAttr = values[0] ? str(values[0].attribute) : str(indicators[0]!.attribute);
  const numberFor = (owner: { sensor?: string; attribute?: string }) => (d: Dynamic): number | undefined => {
    const id = d.sensor ?? owner.sensor;
    const attr = d.sensor ? d.attribute : d.attribute ?? owner.attribute;
    const e = entityOf(id);
    return e ? numOf(readValue(e, attr)) : undefined;
  };
  const global = numberFor({ sensor: firstSensor, attribute: firstAttr });
  const styled = (p: Part, value: (d: Dynamic) => number | undefined) => resolveStyle(p.style, p.dyn, value);

  // Sizes: the viewBox is centred on the compass; indicators outside the circle widen it so they fit.
  const circle = styled(part(compass.circle, { show: true }), global);
  const strokeW = clamp(numOf(isObj(compass.circle) ? compass.circle.stroke_width : undefined) ?? 2, 0, 20);
  const spec = indicators.map((o, i) => {
    const ind = isObj(o.indicator) ? o.indicator : {};
    const owner = { sensor: str(o.sensor), attribute: str(o.attribute) };
    const own = numberFor(owner);
    const style = styled(part(ind, { show: true, radius: DEFAULT_RADIUS, size: 19, opacity: 1 }), own);
    const kind = style.image ?? "arrow_outward";
    const native = kind === "arrow_outward" || kind === "arrow_inward" || kind === "circle";
    const e = entityOf(owner.sensor);
    const raw = e ? readValue(e, owner.attribute) : undefined;
    let deg = directionOf(raw, rose);
    if (deg === undefined && !isGone(raw) && typeof raw === "string") deg = undefined;
    let hidden = false;
    if (deg !== undefined) last.current[i] = deg;
    else if (unknownMode === "last" && last.current[i] !== undefined) deg = last.current[i];
    else if (unknownMode === "hide") hidden = true;
    else deg = 0;
    const radius = clamp(style.radius ?? DEFAULT_RADIUS, 0, 90);
    const ext = native ? 7 : (style.size ?? 19) / 2;
    return { o, i, owner, own, e, raw, deg, hidden, style, kind, native, radius, ext, shown: style.show !== false && !hidden };
  });
  const reach = Math.max(CIRCLE_R + strokeW / 2 + 2, ...spec.filter((x) => x.shown).map((x) => x.radius + x.ext + 1));
  const E = Math.ceil(reach);
  const auto = Math.min(width - 16, 300);
  const scale = numOf(compass.scale) ?? 0;
  const S = Math.round(clamp(scale > 0 ? (width - 16) * clamp(scale, 5, 100) / 100 : auto, 100, 400));
  const unit = S / (2 * E);
  const vb = `${-E} ${-E} ${2 * E} ${2 * E}`;
  const px = (v: number) => Math.round(v * unit);
  const at = (r: number, deg: number): [number, number] => { const a = ((deg + offset) * Math.PI) / 180; return [r * Math.sin(a), -r * Math.cos(a)]; };
  const pathProps = { viewBox: vb, width: S, height: S } as const;

  // Tap actions.
  const go = (action: unknown, entity: string | undefined) => () => {
    setFailed(null);
    const a: Obj = isObj(action) ? (action.action === undefined ? { ...action, action: "more-info" } : action) : { action: "more-info" };
    if (a.action === "none") return;
    if (a.action === "url") { setFailed(s.noLink); return; }
    void run(a, entity).catch((e: HomaticError) => setFailed(s.failed(e.code)));
  };
  const cardAction = config.tap_action;
  const firstId = str(indicators[0]!.sensor);

  // --- the dial ---
  const dial: ReactNode[] = [];
  const bg = styled(part(compass.circle, { show: true }), global);
  const bgPath = localPath(bg.background_image);
  const bgOpacity = clamp(numOf(isObj(compass.circle) ? compass.circle.background_opacity : undefined) ?? 1, 0, 1);
  if (circle.show !== false && bgPath) dial.push(<Image key="bg" path={bgPath} width={px(2 * CIRCLE_R)} height={px(2 * CIRCLE_R)} cornerRadius={0} opacity={bgOpacity} contentMode="fit" />);
  if (circle.show !== false) dial.push(<Path key="circle" d={circlePath(0, 0, CIRCLE_R)} stroke={colourOf(circle.color) ?? "primary"} strokeWidth={strokeW} opacity={circle.opacity} {...pathProps} />);

  const ticksCfg = isObj(compass.ticks) ? compass.ticks : {};
  const ticks = styled(part(ticksCfg, { show: false }), global);
  if (ticks.show === true) {
    const step = clamp(numOf(ticksCfg.step) ?? 15, 1, 180);
    const r = clamp(numOf(ticksCfg.radius) ?? CIRCLE_R, 5, E);
    const len = 4;
    const rc = r - len / 2;
    const period = (2 * Math.PI * rc * step) / 360;
    const half = ((0.6 / 2) / rc) * (180 / Math.PI);
    dial.push(<Path key="ticks" d={circlePath(0, 0, rc, offset - half)} stroke={colourOf(ticks.color) ?? "secondary"} strokeWidth={len} dash={[0.6, round2(Math.max(period - 0.6, 0.1))]} {...pathProps} />);
  }

  const dirs: [string, number, string][] = [["north", 0, rose[0]!], ["east", 90, rose[4]!], ["south", 180, rose[8]!], ["west", 270, rose[12]!]];
  for (const [key, deg, label] of dirs) {
    const st = styled(part(compass[key], { show: false }), global);
    if (st.show !== true) continue;
    const [x, y] = at(CIRCLE_R - 11, deg);
    dial.push(<Text key={`c-${key}`} size={Math.round(clamp(12 * unit, 9, 28))} weight={key === "north" ? "bold" : "medium"} color={colourOf(st.color) ?? (key === "north" ? "primary" : "secondary")} opacity={st.opacity} offsetX={px(x)} offsetY={px(y)}>{label}</Text>);
  }

  for (const x of spec) {
    if (!x.shown || x.deg === undefined) continue;
    const color = colourOf(x.style.color) ?? "accent";
    const [cx, cy] = at(x.radius, x.deg);
    if (x.kind === "circle") dial.push(<Path key={`i${x.i}`} d={circlePath(cx, cy, 5)} fill={color} opacity={x.style.opacity} {...pathProps} />);
    else if (x.kind === "arrow_outward" || x.kind === "arrow_inward") {
      const out = x.kind === "arrow_outward";
      const tip = at(x.radius + (out ? 7 : -7), x.deg), base = at(x.radius + (out ? -7 : 7), x.deg);
      const ang = ((x.deg + offset) * Math.PI) / 180;
      const wx = Math.cos(ang) * 6, wy = Math.sin(ang) * 6;
      dial.push(<Path key={`i${x.i}`} d={`M${round2(tip[0])} ${round2(tip[1])}L${round2(base[0] + wx)} ${round2(base[1] + wy)}L${round2(base[0] - wx)} ${round2(base[1] - wy)}Z`} fill={color} stroke={color} strokeWidth={1} lineJoin="round" opacity={x.style.opacity} {...pathProps} />);
    } else if (x.kind.startsWith("mdi:")) {
      dial.push(<Icon key={`i${x.i}`} name={x.kind} size={clamp(Math.round((x.style.size ?? 19) * unit), 8, 64)} color={color} opacity={x.style.opacity} offsetX={px(cx)} offsetY={px(cy)} />);
    } else {
      const p = localPath(x.kind);
      const side = Math.max(8, px(x.style.size ?? 19));
      dial.push(p
        ? <Image key={`i${x.i}`} path={p} width={side} height={side} opacity={x.style.opacity} offsetX={px(cx)} offsetY={px(cy)} />
        : <Path key={`i${x.i}`} d={circlePath(cx, cy, 5)} fill={color} opacity={x.style.opacity} {...pathProps} />); // http(s) images can't be loaded
    }
  }

  // --- the readings in the middle ---
  const lines: ReactNode[] = [];
  const base = Math.round(clamp(S * 0.065, 11, 24));
  const textFor = (key: string, raw: JSONValue | undefined, decimals: number, owner: { sensor?: string; attribute?: string }, o: Obj, valueCfg: unknown, unitsCfg: unknown, e: HassEntity | undefined, abbr: string | undefined, abbrCfg: unknown, tap: unknown, id: string | undefined, size: number) => {
    const own = numberFor(owner);
    const v = styled(part(valueCfg, { show: true }), own);
    const u = styled(part(unitsCfg, { show: true }), own);
    const unit = typeof o.units === "string" ? o.units : owner.attribute ? "" : typeof e?.attributes.unit_of_measurement === "string" ? e.attributes.unit_of_measurement : "";
    const a = abbr !== undefined ? styled(part(abbrCfg, { show: true }), own) : undefined;
    const parts: ReactNode[] = [];
    if (a && a.show !== false && abbr) parts.push(<Text key="a" size={Math.round(size * 1.35)} weight="semibold" color={colourOf(a.color) ?? "primary"} opacity={a.opacity} lineLimit={1}>{abbr}</Text>);
    const valueNode: ReactNode[] = [];
    const text = isGone(raw) ? "" : valueText(raw, numOf(o.decimals) ?? 0);
    if (v.show !== false && text) valueNode.push(<Text key="v" size={size} weight="medium" color={colourOf(v.color) ?? "primary"} opacity={v.opacity} lineLimit={1} monospacedDigit>{text}</Text>);
    if (u.show !== false && unit && text && numOf(raw) !== undefined) valueNode.push(<Text key="u" size={Math.round(size * 0.85)} color={colourOf(u.color) ?? "secondary"} opacity={u.opacity} lineLimit={1}>{unit}</Text>);
    if (isGone(raw) && v.show !== false) valueNode.push(<Text key="x" size={size} color="secondary" lineLimit={1}>{String(raw ?? "unavailable")}</Text>);
    const body = (
      <VStack key={key} spacing={0} align="center">
        {parts}
        {valueNode.length ? <HStack spacing={3} align="bottom">{valueNode}</HStack> : null}
      </VStack>
    );
    lines.push(tap !== undefined && id
      ? <Pressable key={key} accessibilityLabel={`${abbr ?? ""} ${text} ${unit}`.trim()} onPress={go(tap, id)}>{body}</Pressable>
      : body);
  };
  const count = spec.filter((x) => x.shown).length + values.length;
  const size = Math.round(count > 4 ? base * 0.8 : base);
  for (const x of spec) {
    if (!x.shown) continue;
    const abbr = x.deg !== undefined && directionOf(x.raw, rose) !== undefined ? abbreviation(x.deg, rose) : x.deg !== undefined && unknownMode === "last" ? abbreviation(x.deg, rose) : undefined;
    textFor(`s${x.i}`, x.raw, 0, x.owner, x.o, x.o.state_value, x.o.state_units, x.e, abbr ?? "", x.o.state_abbreviation, x.o.tap_action, x.owner.sensor, size);
  }
  values.forEach((o, i) => {
    const owner = { sensor: str(o.sensor), attribute: str(o.attribute) };
    const e = entityOf(owner.sensor);
    textFor(`v${i}`, e ? readValue(e, owner.attribute) : undefined, 0, owner, o, o.state_value, o.state_units, e, undefined, undefined, o.tap_action, owner.sensor, size);
  });

  // --- the header ---
  const header = isObj(config.header) ? config.header : {};
  const title = styled(part(header.title, { show: true }), global);
  const icon = styled(part(header.icon, { show: true }), global);
  const titleText = isObj(header.title) ? str(header.title.value) : undefined;
  const iconName = isObj(header.icon) ? str(header.icon.value) : undefined;

  const body = (
    <VStack spacing={6} align="center" fillWidth>
      {(titleText && title.show !== false) || (iconName && icon.show !== false) ? (
        <HStack spacing={8} align="center">
          {iconName && icon.show !== false ? <Icon name={iconName} size={22} color={colourOf(icon.color) ?? "secondary"} opacity={icon.opacity} /> : null}
          {titleText && title.show !== false ? <Text style="headline" color={colourOf(title.color) ?? "primary"} opacity={title.opacity} lineLimit={2}>{titleText}</Text> : null}
        </HStack>
      ) : null}
      <ZStack width={S} height={S}>
        {dial}
        <VStack spacing={2} align="center" width={Math.round(S * 0.62)}>{lines}</VStack>
      </ZStack>
      {failed ? <Text style="caption" color="error">{failed}</Text> : null}
    </VStack>
  );
  return (
    <Pressable accessibilityLabel={s.compass} onPress={go(cardAction, firstId)}>
      {body}
    </Pressable>
  );
}
