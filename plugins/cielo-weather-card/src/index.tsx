import { useState, type ReactNode } from "react";
import { Chart, HStack, Icon, Path, Pressable, ScrollView, Spacer, Text, VStack, ZStack, entityIcon, useAction, useConfig, useEntity, useForecast, useLayout, useLocale, useNow, type ActionConfig, type ForecastItem, type HassEntity } from "@homatic/sdk";
import { fieldsOf } from "./format.ts";
import { arcFraction, isDark, moonPhase, skyBands, sunElevation, sunEvents } from "./sky.ts";
import { strings, type Strings } from "./strings.ts";
import { clamp, compassPoint, conditionIcon, conditionLabel, convertSpeed, convertTemp, fmtNumber, isGone, isObj, numOf, str, type Obj } from "./weather.ts";

const WHITE = "#ffffff";
const AMBER = "#ffb300";
const BLUE = "#4a90d9";
const METRIC_KEYS = ["feels_like", "wind", "wind_gust", "humidity", "precipitation", "uv_index", "pressure", "visibility", "dew_point", "cloud_coverage", "sunrise", "sunset"];
const DEFAULT_METRICS = ["wind", "humidity", "precipitation", "uv_index", "pressure"];
const SENSOR_KEYS = ["temperature", "feels_like", "humidity", "pressure", "dew_point", "wind_speed", "wind_gust", "wind_bearing", "precipitation", "uv_index", "visibility", "cloud_coverage"];
const MAX_EXTRAS = 6;

interface Now { temp?: number; cond?: string; hi?: number; lo?: number; feels?: number; humidity?: number; wind?: number; gust?: number; bearing?: number; pressure?: number; visibility?: number; dew?: number; clouds?: number; uv?: number; precip?: number }
interface Cx {
  c: Obj; s: Strings; lang: string; locale: string; tz: string | undefined; hour12: boolean; decimals: number;
  w: HassEntity; units: { temp: string; wind: string; pressure: string; precip: string; vis: string };
  sensors: Record<string, HassEntity | undefined>;
  now: number; rise?: number; set?: number; elevAt: (t: number) => number;
}

const fmtTime = (x: Cx, t: number) => new Intl.DateTimeFormat(x.locale, { hour: "numeric", minute: "2-digit", hour12: x.hour12, timeZone: x.tz }).format(new Date(t));
const fmtHour = (x: Cx, t: number) => new Intl.DateTimeFormat(x.locale, { hour: "numeric", hour12: x.hour12, timeZone: x.tz }).format(new Date(t));
const fmtDay = (x: Cx, t: number) => new Intl.DateTimeFormat(x.locale, { weekday: "short", timeZone: x.tz }).format(new Date(t));
const fmtWhen = (x: Cx, t: number) => new Intl.DateTimeFormat(x.locale, { weekday: "long", day: "numeric", month: "long", timeZone: x.tz }).format(new Date(t));
const deg = (x: Cx, v: number | undefined) => (v === undefined ? "–" : `${fmtNumber(v, x.locale, x.decimals, x.decimals)}°`);

/** A sensor override (`sensors.<key>`) converted into the weather entity's units, else undefined. */
function sensorValue(x: Cx, key: string): number | undefined {
  const e = x.sensors[key];
  if (!e || isGone(e.state)) return undefined;
  const v = numOf(e.state);
  if (v === undefined) return undefined;
  const u = str(e.attributes.unit_of_measurement);
  if (["temperature", "feels_like", "dew_point"].includes(key)) return convertTemp(v, u, x.units.temp);
  if (key === "wind_speed" || key === "wind_gust") return convertSpeed(v, u, x.units.wind);
  return v;
}

function currentOf(x: Cx, today?: ForecastItem): Now {
  const a = x.w.attributes;
  const pick = (key: string, attr: string) => sensorValue(x, key) ?? numOf(a[attr]);
  return {
    temp: pick("temperature", "temperature"), cond: x.w.state, hi: numOf(today?.temperature), lo: numOf(today?.templow),
    feels: pick("feels_like", "apparent_temperature"), humidity: pick("humidity", "humidity"), wind: pick("wind_speed", "wind_speed"), gust: pick("wind_gust", "wind_gust_speed"),
    bearing: pick("wind_bearing", "wind_bearing"), pressure: pick("pressure", "pressure"), visibility: pick("visibility", "visibility"), dew: pick("dew_point", "dew_point"),
    clouds: pick("cloud_coverage", "cloud_coverage"), uv: pick("uv_index", "uv_index"), precip: sensorValue(x, "precipitation") ?? numOf(today?.precipitation ?? a.precipitation),
  };
}
const fromItem = (it: ForecastItem): Now => ({
  temp: numOf(it.temperature), cond: it.condition, hi: undefined, lo: numOf(it.templow), feels: numOf(it.apparent_temperature), humidity: numOf(it.humidity),
  wind: numOf(it.wind_speed), gust: numOf(it.wind_gust_speed), bearing: numOf(it.wind_bearing), pressure: numOf(it.pressure), dew: numOf(it.dew_point),
  clouds: numOf(it.cloud_coverage), uv: numOf(it.uv_index), precip: numOf(it.precipitation),
});

function metricText(x: Cx, key: string, n: Now): string | undefined {
  const num = (v: number | undefined, d = 0) => (v === undefined ? undefined : fmtNumber(v, x.locale, d));
  switch (key) {
    case "feels_like": return n.feels === undefined ? undefined : deg(x, n.feels);
    case "wind": return n.wind === undefined ? undefined : `${num(n.wind)} ${x.units.wind}${n.bearing !== undefined ? ` ${compassPoint(n.bearing, x.lang)}` : ""}`;
    case "wind_gust": return n.gust === undefined ? undefined : `${num(n.gust)} ${x.units.wind}`;
    case "humidity": return n.humidity === undefined ? undefined : `${num(n.humidity)}%`;
    case "precipitation": return n.precip === undefined ? undefined : `${num(n.precip, 1)} ${x.units.precip}`;
    case "uv_index": return num(n.uv, 1);
    case "pressure": return n.pressure === undefined ? undefined : `${num(n.pressure)} ${x.units.pressure}`;
    case "visibility": return n.visibility === undefined ? undefined : `${num(n.visibility, 1)} ${x.units.vis}`;
    case "dew_point": return n.dew === undefined ? undefined : deg(x, n.dew);
    case "cloud_coverage": return n.clouds === undefined ? undefined : `${num(n.clouds)}%`;
    case "sunrise": return x.rise === undefined ? undefined : fmtTime(x, x.rise);
    case "sunset": return x.set === undefined ? undefined : fmtTime(x, x.set);
    default: return undefined;
  }
}
const METRIC_ICON: Record<string, string> = {
  feels_like: "mdi:thermometer", wind: "mdi:weather-windy", wind_gust: "mdi:weather-windy-variant", humidity: "mdi:water-percent", precipitation: "mdi:weather-rainy",
  uv_index: "mdi:sun-wireless", pressure: "mdi:gauge", visibility: "mdi:eye-outline", dew_point: "mdi:thermometer-water", cloud_coverage: "mdi:cloud-percent-outline",
  sunrise: "mdi:weather-sunset-up", sunset: "mdi:weather-sunset-down",
};

// --- sky drawing ---------------------------------------------------------------------------------------------

const circle = (cx: number, cy: number, r: number) => `M${(cx - r).toFixed(1)} ${cy.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(2 * r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-2 * r).toFixed(1)} 0Z`;
const rand = (i: number) => { const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return v - Math.floor(v); };
function cloudPath(cx: number, cy: number, s: number): string {
  return `M${(cx - 1.6 * s).toFixed(1)} ${(cy + 0.5 * s).toFixed(1)}a${(0.6 * s).toFixed(1)} ${(0.6 * s).toFixed(1)} 0 0 1 ${(0.4 * s).toFixed(1)} ${(-1.1 * s).toFixed(1)}` +
    `a${(0.9 * s).toFixed(1)} ${(0.9 * s).toFixed(1)} 0 0 1 ${(1.6 * s).toFixed(1)} ${(-0.3 * s).toFixed(1)}a${(0.7 * s).toFixed(1)} ${(0.7 * s).toFixed(1)} 0 0 1 ${(1.2 * s).toFixed(1)} ${(0.9 * s).toFixed(1)}` +
    `a${(0.5 * s).toFixed(1)} ${(0.5 * s).toFixed(1)} 0 0 1 ${(0 * s).toFixed(1)} ${(1 * s).toFixed(1)}Z`;
}
const CLOUDS: Record<string, number> = { partlycloudy: 2, cloudy: 4, fog: 3, rainy: 4, pouring: 5, lightning: 4, "lightning-rainy": 5, snowy: 4, "snowy-rainy": 4, hail: 4, "windy-variant": 3, exceptional: 3 };

function Sky({ x, w, h, cond, at, children }: { x: Cx; w: number; h: number; cond: string | undefined; at: number; children: ReactNode }) {
  const elev = x.elevAt(at);
  const bands = skyBands(elev, cond, 14);
  const horizon = h * 0.7;
  const vb = `0 0 ${Math.round(w)} ${Math.round(h)}`;
  const layer = (key: string, d: string, p: Record<string, unknown>) => d ? <Path key={key} d={d} viewBox={vb} width={Math.round(w)} height={Math.round(h)} {...p} /> : null;
  const night = elev < -4;
  const layers: ReactNode[] = [];
  if (night && (CLOUDS[cond ?? ""] ?? 0) <= 3) {
    let d = "";
    for (let i = 0; i < 46; i++) d += circle(rand(i) * w, rand(i + 99) * horizon * 0.95, 0.5 + rand(i + 7) * 1.1);
    layers.push(layer("stars", d, { fill: WHITE, opacity: clamp((-elev - 4) / 8, 0.25, 0.9) }));
  }
  const arcPos = (f: number) => ({ cx: w * (0.08 + 0.84 * f), cy: horizon - (horizon - h * 0.14) * Math.sin(Math.PI * f) });
  const sunF = arcFraction(at, x.rise, x.set);
  const heavy = (CLOUDS[cond ?? ""] ?? 0) >= 4;
  if (sunF !== undefined) {
    const p = arcPos(sunF);
    layers.push(layer("glow", circle(p.cx, p.cy, 26), { fill: "#fff3c4", opacity: heavy ? 0.12 : 0.28 }));
    layers.push(layer("sun", circle(p.cx, p.cy, 13), { fill: elev < 6 ? "#ffcf7a" : "#fff6d8", opacity: heavy ? 0.35 : 1 }));
  } else if (night && x.set !== undefined) {
    const nextRise = x.rise !== undefined && x.rise > at ? x.rise : (x.rise ?? at) + 86400000;
    const lastSet = x.set < at ? x.set : x.set - 86400000;
    const f = arcFraction(at, lastSet, nextRise);
    if (f !== undefined) {
      const p = arcPos(f);
      const ph = moonPhase(at);
      // A sky-coloured disc slides over the moon: centred at new moon, 22 pt aside at full; waxing lights the right side.
      const off = (ph < 0.5 ? -1 : 1) * 22 * (1 - Math.abs(ph - 0.5) * 2);
      layers.push(layer("moon", circle(p.cx, p.cy, 11), { fill: "#e8ecf5", opacity: heavy ? 0.3 : 0.95 }));
      if (Math.abs(ph - 0.5) > 0.03) layers.push(layer("shade", circle(p.cx + off, p.cy, 11.5), { fill: bands[3]!, opacity: heavy ? 0.3 : 0.94 }));
    }
  }
  const n = CLOUDS[cond ?? ""] ?? 0;
  if (n) {
    let d = "";
    for (let i = 0; i < n; i++) d += cloudPath(w * (0.12 + 0.8 * rand(i + 31)), h * (0.18 + 0.32 * rand(i + 57)), 14 + rand(i + 3) * 12);
    layers.push(layer("clouds", d, { fill: night ? "#8e98b8" : "#f4f6fa", opacity: n >= 4 ? 0.85 : 0.7 }));
  }
  if (cond === "fog") {
    let d = "";
    for (let i = 0; i < 4; i++) { const y = horizon - 40 + i * 14; d += `M0 ${y.toFixed(1)}H${w.toFixed(0)}`; }
    layers.push(layer("fog", d, { stroke: "#e6e9ef", strokeWidth: 8, opacity: 0.35, lineCap: "round", dash: [60, 30], flowSpeed: 8 }));
  }
  const rain = cond === "rainy" ? 22 : cond === "pouring" || cond === "lightning-rainy" ? 40 : cond === "snowy-rainy" ? 16 : 0;
  if (rain) {
    let d = "";
    for (let i = 0; i < rain; i++) { const x0 = rand(i + 211) * w; d += `M${x0.toFixed(1)} ${(h * 0.3).toFixed(1)}L${(x0 - 8).toFixed(1)} ${h.toFixed(1)}`; }
    layers.push(layer("rain", d, { stroke: "#cfe3ff", strokeWidth: 1.4, opacity: 0.7, dash: [7, 15], flowSpeed: 120, lineCap: "round" }));
  }
  const snow = cond === "snowy" ? 26 : cond === "snowy-rainy" ? 12 : cond === "hail" ? 18 : 0;
  if (snow) {
    let d = "";
    for (let i = 0; i < snow; i++) { const x0 = rand(i + 401) * w; d += `M${x0.toFixed(1)} ${(h * 0.28).toFixed(1)}L${(x0 + 6).toFixed(1)} ${h.toFixed(1)}`; }
    layers.push(layer("snow", d, { stroke: WHITE, strokeWidth: cond === "hail" ? 3.2 : 2.6, opacity: 0.85, dash: [0.1, 18], flowSpeed: cond === "hail" ? 60 : 22, lineCap: "round" }));
  }
  if (cond === "lightning" || cond === "lightning-rainy") {
    const bx = w * 0.62;
    layers.push(layer("bolt", `M${bx} ${h * 0.32}L${bx - 10} ${h * 0.5}L${bx + 2} ${h * 0.5}L${bx - 8} ${h * 0.68}L${bx + 14} ${h * 0.45}L${bx + 2} ${h * 0.45}L${bx + 10} ${h * 0.32}Z`, { fill: "#ffe066", opacity: 0.9 }));
  }
  if (cond === "windy" || cond === "windy-variant") {
    let d = "";
    for (let i = 0; i < 3; i++) { const y = h * (0.3 + i * 0.12); d += `M${(w * 0.1).toFixed(0)} ${y.toFixed(1)}Q${(w * 0.5).toFixed(0)} ${(y - 10).toFixed(1)} ${(w * 0.9).toFixed(0)} ${y.toFixed(1)}`; }
    layers.push(layer("wind", d, { stroke: WHITE, strokeWidth: 1.6, opacity: 0.45, dash: [24, 40], flowSpeed: 50, lineCap: "round" }));
  }
  const scenery = str(x.c.scenery) ?? "mountains";
  const land = night ? "#0b1020" : elev < 6 ? "#2a2440" : "#1f3a46";
  if (scenery === "mountains") {
    const far = `M0 ${h}L0 ${horizon + 6}L${w * 0.14} ${horizon - 22}L${w * 0.26} ${horizon - 4}L${w * 0.4} ${horizon - 34}L${w * 0.55} ${horizon - 6}L${w * 0.7} ${horizon - 28}L${w * 0.86} ${horizon - 2}L${w} ${horizon - 18}L${w} ${h}Z`;
    const near = `M0 ${h}L0 ${horizon + 22}L${w * 0.2} ${horizon + 4}L${w * 0.36} ${horizon + 20}L${w * 0.58} ${horizon - 2}L${w * 0.78} ${horizon + 18}L${w} ${horizon + 6}L${w} ${h}Z`;
    layers.push(layer("far", far, { fill: land, opacity: 0.55 }), layer("near", near, { fill: land, opacity: 0.9 }));
  } else if (scenery === "hills") {
    // Q only (the host's path subset has no T): each second control point mirrors the first.
    const far = `M0 ${h}L0 ${horizon}Q${w * 0.25} ${horizon - 28} ${w * 0.5} ${horizon - 4}Q${w * 0.75} ${horizon + 20} ${w} ${horizon - 10}L${w} ${h}Z`;
    const near = `M0 ${h}L0 ${horizon + 22}Q${w * 0.3} ${horizon - 2} ${w * 0.6} ${horizon + 18}Q${w * 0.8} ${horizon + 30} ${w} ${horizon + 10}L${w} ${h}Z`;
    layers.push(layer("far", far, { fill: land, opacity: 0.5 }), layer("near", near, { fill: land, opacity: 0.88 }));
  }
  if (x.c.veil === true && elev > 0) layers.push(layer("veil", `M0 0H${w}V${h}H0Z`, { fill: "#000000", opacity: 0.18 }));
  const bandH = h / bands.length;
  return (
    <ZStack align="topLeading" width={Math.round(w)} height={Math.round(h)} cornerRadius={14}>
      <VStack spacing={0} width={Math.round(w)} height={Math.round(h)}>
        {bands.map((b, i) => <VStack key={i} spacing={0} width={Math.round(w)} height={Number((bandH + 0.5).toFixed(2))} background={b as never} backgroundOpacity={1} />)}
      </VStack>
      {layers}
      {children}
    </ZStack>
  );
}

// --- clock -----------------------------------------------------------------------------------------------------

const CLOCK_SCALE: Record<string, number> = { small: 0.75, medium: 1, large: 1.35, xlarge: 1.8 };
function Clock({ x, size, color }: { x: Cx; size: number; color: string }) {
  const style = str(x.c.clock_style) ?? "minimal";
  const f = fieldsOf(x.now, x.tz);
  const h = x.hour12 ? ((f.h + 11) % 12) + 1 : f.h;
  const hh = x.hour12 ? String(h) : String(h).padStart(2, "0"), mm = String(f.mi).padStart(2, "0");
  const period = x.hour12 ? (f.h < 12 ? "AM" : "PM") : "";
  if (style === "analog") {
    const r = size * 0.85, c = r + 2, a = (deg: number, len: number) => ({ x: c + Math.sin(deg * Math.PI / 180) * len, y: c - Math.cos(deg * Math.PI / 180) * len });
    const hd = a(((f.h % 12) + f.mi / 60) * 30, r * 0.5), md = a(f.mi * 6, r * 0.78);
    let ticks = "";
    for (let i = 0; i < 12; i++) { const p1 = a(i * 30, r * 0.86), p2 = a(i * 30, r * 0.98); ticks += `M${p1.x.toFixed(1)} ${p1.y.toFixed(1)}L${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`; }
    const vb = `0 0 ${2 * c} ${2 * c}`;
    return (
      <ZStack align="center" width={2 * c} height={2 * c}>
        <Path d={circle(c, c, r)} viewBox={vb} width={2 * c} height={2 * c} fill="#ffffff26" stroke={color as never} strokeWidth={1.2} />
        <Path d={ticks} viewBox={vb} width={2 * c} height={2 * c} stroke={color as never} strokeWidth={1.4} lineCap="round" />
        <Path d={`M${c} ${c}L${hd.x.toFixed(1)} ${hd.y.toFixed(1)}M${c} ${c}L${md.x.toFixed(1)} ${md.y.toFixed(1)}`} viewBox={vb} width={2 * c} height={2 * c} stroke={color as never} strokeWidth={2.4} lineCap="round" />
        <Path d={circle(c, c, 2)} viewBox={vb} width={2 * c} height={2 * c} fill="#e53935" />
      </ZStack>
    );
  }
  if (style === "stack") {
    return (
      <VStack spacing={0} align="trailing">
        <Text size={size} weight="bold" color={color as never} monospacedDigit>{hh}</Text>
        <Text size={size} weight="regular" color={color as never} monospacedDigit>{mm}</Text>
      </VStack>
    );
  }
  if (style === "flip") {
    const tile = (t: string) => <Text size={size} weight="bold" color={WHITE} monospacedDigit background="#1b1f2a" backgroundOpacity={0.85} cornerRadius={6} padding={Math.round(size * 0.18)}>{t}</Text>;
    return (
      <HStack spacing={4} align="center">
        {tile(hh)}{tile(mm)}
        {period ? <Text size={Math.round(size * 0.35)} color={color as never}>{period}</Text> : null}
      </HStack>
    );
  }
  return <Text size={size} weight="medium" color={color as never} monospacedDigit>{`${hh}:${mm}${period ? ` ${period}` : ""}`}</Text>;
}

// --- hero --------------------------------------------------------------------------------------------------------

function Chip({ icon, label, text, blur, onPress }: { icon: string; label: string; text: string; blur: boolean; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress}>
      <HStack spacing={5} align="center" padding={6} background={WHITE} backgroundOpacity={blur ? 0.3 : 0.18} cornerRadius={12}>
        <Icon name={icon} size={14} color={WHITE} />
        <VStack spacing={0} align="leading">
          <Text size={10} color="#ffffffcc" lineLimit={1}>{label}</Text>
          <Text size={13} weight="semibold" color={WHITE} lineLimit={1} monospacedDigit>{text}</Text>
        </VStack>
      </HStack>
    </Pressable>
  );
}

function Metrics({ x, n, more }: { x: Cx; n: Now; more: (id: string | undefined) => void }) {
  if (x.c.show_metrics === false) return null;
  const keys = (Array.isArray(x.c.metrics) ? x.c.metrics.filter((k): k is string => typeof k === "string" && METRIC_KEYS.includes(k)) : DEFAULT_METRICS).slice(0, 12);
  const sensorFor: Record<string, string> = { feels_like: "feels_like", wind: "wind_speed", wind_gust: "wind_gust", humidity: "humidity", precipitation: "precipitation", uv_index: "uv_index", pressure: "pressure", visibility: "visibility", dew_point: "dew_point", cloud_coverage: "cloud_coverage" };
  const chips = keys.map((k) => ({ k, text: metricText(x, k, n) })).filter((m): m is { k: string; text: string } => m.text !== undefined);
  if (!chips.length) return null;
  return (
    <ScrollView axis="horizontal" spacing={6}>
      {chips.map((m) => <Chip key={m.k} icon={METRIC_ICON[m.k]!} label={x.s.metric[m.k]!} text={m.text} blur={x.c.metrics_blur === true} onPress={() => more(x.sensors[sensorFor[m.k] ?? ""]?.entity_id ?? x.w.entity_id)} />)}
    </ScrollView>
  );
}

interface Sel { kind: "hour" | "day"; item: ForecastItem }

function Hero({ x, w, h, n, sel, today, onReset, more, onTap, kiosk }: { x: Cx; w: number; h: number; n: Now; sel: Sel | undefined; today: ForecastItem | undefined; onReset: () => void; more: (id: string | undefined) => void; onTap: () => void; kiosk: boolean }) {
  const at = sel ? Date.parse(sel.item.datetime) + (sel.kind === "day" ? 12 * 3600000 : 0) : x.now;
  const shown = sel ? { ...fromItem(sel.item), hi: sel.kind === "day" ? numOf(sel.item.temperature) : undefined, lo: sel.kind === "day" ? numOf(sel.item.templow) : undefined } : n;
  const temp = sel?.kind === "day" ? undefined : shown.temp;
  const name = str(x.c.name) ?? String(x.w.attributes.friendly_name ?? x.w.entity_id);
  const when = sel ? (sel.kind === "day" ? fmtWhen(x, Date.parse(sel.item.datetime)) : `${fmtDay(x, at)} ${fmtTime(x, at)}`) : fmtWhen(x, x.now);
  const showClock = typeof x.c.show_clock === "boolean" ? x.c.show_clock : kiosk;
  const clockSize = Math.round((kiosk ? 64 : 26) * (CLOCK_SCALE[str(x.c.clock_size) ?? "medium"] ?? 1));
  const swap = x.c.swap_clock === true && !kiosk && showClock;
  const tempSize = kiosk ? clamp(Math.round(w / 7), 56, 120) : h < 240 ? (showClock && !swap ? 38 : 44) : 54;
  const cond = <Text size={kiosk ? 20 : 15} color={WHITE} lineLimit={1}>{conditionLabel(shown.cond, x.lang)}</Text>;
  const hilo = shown.hi !== undefined || shown.lo !== undefined || today
    ? <Text size={kiosk ? 16 : 13} color="#ffffffdd" monospacedDigit>{`${x.s.high} ${deg(x, shown.hi ?? (sel ? undefined : numOf(today?.temperature)))}  ${x.s.low} ${deg(x, shown.lo ?? (sel ? undefined : numOf(today?.templow)))}`}</Text>
    : null;
  const tempBlock = (
    <VStack spacing={0} align={swap ? "trailing" : "leading"}>
      {temp !== undefined ? <Text size={tempSize} weight="regular" color={WHITE} monospacedDigit lineLimit={1}>{deg(x, temp)}</Text> : <Icon name={conditionIcon(shown.cond)} size={44} color={WHITE} />}
      {cond}
      {hilo}
    </VStack>
  );
  const top = (
    <HStack spacing={8} align="top" fillWidth>
      <VStack spacing={1} align="leading">
        <Text size={16} weight="semibold" color={WHITE} lineLimit={1}>{name}</Text>
        <Text size={12} color="#ffffffcc" lineLimit={1}>{when}</Text>
      </VStack>
      <Spacer />
      {sel ? <Pressable onPress={onReset}><Text size={12} weight="semibold" color="#1b1f2a" background={WHITE} backgroundOpacity={0.9} cornerRadius={10} padding={6}>{x.s.now}</Text></Pressable>
        : showClock && !swap && !kiosk ? <Clock x={x} size={clockSize} color={WHITE} /> : null}
    </HStack>
  );
  const kioskBottomClock = kiosk && showClock ? <Clock x={x} size={clockSize} color={WHITE} /> : null;
  const middle = swap
    ? <HStack spacing={8} align="bottom" fillWidth><Clock x={x} size={clockSize} color={WHITE} /><Spacer />{tempBlock}</HStack>
    : kiosk
      ? <HStack spacing={8} align="bottom" fillWidth>{kioskBottomClock}<Spacer />{tempBlock}</HStack>
      : tempBlock;
  const kioskTop = kiosk && str(x.c.weather_position) === "top";
  return (
    <Pressable onPress={onTap}>
      <Sky x={x} w={w} h={h} cond={shown.cond} at={at}>
        <VStack spacing={4} align="leading" padding={12} width={Math.round(w)} height={Math.round(h)}>
          {top}
          {kioskTop ? middle : <Spacer />}
          {kioskTop ? <Spacer /> : middle}
          <Metrics x={x} n={shown} more={more} />
        </VStack>
      </Sky>
    </Pressable>
  );
}

// --- forecasts -----------------------------------------------------------------------------------------------------

function Hourly({ x, items, onSelect }: { x: Cx; items: ForecastItem[]; onSelect: (it: ForecastItem) => void }) {
  if (items.length < 2) return null;
  const ts = items.map((i) => Date.parse(i.datetime));
  const temps = items.map((i) => (numOf(i.temperature) ?? null));
  const precip = items.map((i) => numOf(i.precipitation) ?? 0);
  const hasPrecip = precip.some((p) => p > 0);
  const night = items.map((_, i) => (x.elevAt(ts[i]!) < -0.8 ? 1 : 0));
  return (
    <VStack spacing={2} align="leading" fillWidth>
      <Chart kind="area" xKind="time" series={[{ name: "temperature", color: AMBER, x: ts, y: temps }]} axes="x" smooth lineWidth={3} height={90} fillWidth
        onSelect={(p) => { const it = items[p.index]; if (it) onSelect(it); }} accessibilityLabel="Hourly temperature" />
      {hasPrecip ? <Chart kind="bar" xKind="time" series={[{ name: "precipitation", color: BLUE, x: ts, y: precip }]} axes="none" height={22} fillWidth yMin={0} /> : null}
      {night.some((v) => v) ? <Chart kind="heatStrip" xKind="time" series={[{ name: "night", x: ts, y: night }]} thresholds={[{ value: 0, color: "#ffd54f" }, { value: 1, color: "#3949ab" }]} axes="none" height={4} fillWidth /> : null}
    </VStack>
  );
}

function Daily({ x, items, onSelect, width }: { x: Cx; items: ForecastItem[]; onSelect: (it: ForecastItem) => void; width: number }) {
  if (!items.length) return null;
  const highs = items.map((i) => numOf(i.temperature)).filter((v): v is number => v !== undefined);
  const lows = items.map((i) => numOf(i.templow) ?? numOf(i.temperature)).filter((v): v is number => v !== undefined);
  const lo = Math.min(...lows), hi = Math.max(...highs);
  const track = Math.max(40, Math.round(width - 210));
  const nowT = numOf(x.w.attributes.temperature);
  return (
    <VStack spacing={2} align="leading" fillWidth>
      {items.map((it, i) => {
        const t = Date.parse(it.datetime);
        const h = numOf(it.temperature), l = numOf(it.templow) ?? h;
        const pp = numOf(it.precipitation_probability);
        const a = h === undefined || l === undefined || hi === lo ? 0 : (l - lo) / (hi - lo), b = h === undefined || hi === lo ? 1 : (h - lo) / (hi - lo);
        const dot = i === 0 && nowT !== undefined && hi !== lo ? clamp((nowT - lo) / (hi - lo), 0, 1) : undefined;
        return (
          <Pressable key={it.datetime} onPress={() => onSelect(it)} fillWidth>
            <HStack spacing={8} align="center" padding={4} fillWidth>
              <Text size={14} weight="medium" width={46} lineLimit={1}>{i === 0 ? x.s.today : fmtDay(x, t)}</Text>
              <Text size={11} color={(pp ? BLUE : "secondary") as never} width={34} lineLimit={1} monospacedDigit>{pp ? `${fmtNumber(pp, x.locale, 0)}%` : ""}</Text>
              <Icon name={conditionIcon(it.condition)} size={20} color="secondary" />
              <Text size={13} color="secondary" width={36} alignment="trailing" monospacedDigit lineLimit={1}>{deg(x, l)}</Text>
              <ZStack align="leading" width={track} height={6}>
                <VStack spacing={0} width={track} height={6} background="secondary" backgroundOpacity={0.2} cornerRadius={3} />
                <VStack spacing={0} width={Math.max(6, Math.round((b - a) * track))} height={6} offsetX={Math.round(a * track)} background={AMBER as never} backgroundOpacity={1} cornerRadius={3} />
                {dot !== undefined ? <VStack spacing={0} width={8} height={8} offsetX={Math.round(dot * track) - 4} offsetY={-1} background={WHITE} backgroundOpacity={1} cornerRadius={4} borderColor={AMBER as never} borderWidth={1.5} /> : null}
              </ZStack>
              <Text size={13} weight="semibold" width={36} alignment="trailing" monospacedDigit lineLimit={1}>{deg(x, h)}</Text>
            </HStack>
          </Pressable>
        );
      })}
    </VStack>
  );
}

// --- card ------------------------------------------------------------------------------------------------------------

function useSensor(c: Obj, key: string) {
  const m = isObj(c.sensors) ? c.sensors : {};
  const id = str(m[key]);
  const e = useEntity(id);
  return id ? e : undefined;
}

function ExtraEntity({ item, run }: { item: unknown; run: (id: string) => void }) {
  const id = typeof item === "string" ? item : isObj(item) ? str(item.entity) : undefined;
  const e = useEntity(id);
  if (!id) return null;
  const name = (isObj(item) && str(item.name)) || String(e.attributes.friendly_name ?? id);
  const icon = (isObj(item) && str(item.icon)) || entityIcon(e);
  const u = str(e.attributes.unit_of_measurement);
  return <Chip icon={icon} label={name} text={isGone(e.state) ? "–" : `${e.state}${u ? ` ${u}` : ""}`} blur onPress={() => run(id)} />;
}

function Bulletin({ c }: { c: Obj }) {
  const id = str(c.bulletin);
  const e = useEntity(id);
  if (!id || isGone(e.state)) return null;
  const attr = str(c.bulletin_attribute);
  const text = attr ? e.attributes[attr] : e.state;
  if (typeof text !== "string" || !text.trim()) return null;
  return <Text size={14} color="secondary" lineLimit={4}>{text.trim()}</Text>;
}

export default function CieloWeatherCard() {
  const c = useConfig<Obj>();
  const loc = useLocale();
  const layout = useLayout();
  const nowMs = useNow(60_000);
  const run = useAction();
  const lang = str(c.language) && c.language !== "auto" ? String(c.language) : loc.language || "en";
  const s = strings(lang);
  const id = str(c.entity);
  const w = useEntity(id);
  const sun = useEntity("sun.sun");
  const sensorEntities: Record<string, HassEntity | undefined> = {};
  for (const k of SENSOR_KEYS) sensorEntities[k] = useSensor(c, k); // fixed key order: hooks stay stable
  const features = Number(w.attributes.supported_features ?? 0);
  const hourlyType = features & 2 ? "hourly" : features & 4 ? "twice_daily" : "hourly";
  const hourlyF = useForecast(id && c.show_hourly !== false ? id : null, hourlyType);
  const dailyF = useForecast(id ? id : null, "daily");
  const [sel, setSel] = useState<Sel | undefined>(undefined);
  if (!id) return <Text color="secondary">{s.noEntity}</Text>;
  if (!id.startsWith("weather.")) return <Text color="error">{s.notWeather(id)}</Text>;
  if (isGone(w.state)) return <HStack spacing={8}><Icon name="mdi:weather-cloudy-alert" color="warning" /><Text color="secondary">{s.unavailable(id)}</Text></HStack>;

  const tz = str(c.time_zone);
  const tf = str(c.time_format);
  const hour12 = tf === "12h" ? true : tf === "24h" ? false : !loc.uses24h;
  const lat = numOf(c.latitude), lon = numOf(c.longitude);
  let rise: number | undefined, set: number | undefined, elevAt: (t: number) => number;
  if (lat !== undefined && lon !== undefined) {
    const ev = sunEvents(nowMs, lat, lon);
    rise = ev.rise; set = ev.set;
    elevAt = (t) => sunElevation(t, lat, lon);
  } else {
    const nr = Date.parse(String(sun.attributes.next_rising ?? "")), ns = Date.parse(String(sun.attributes.next_setting ?? ""));
    // sun.sun gives the next events: when the sun is up, the last rise was a day before the next one.
    const up = sun.state === "above_horizon";
    rise = Number.isFinite(nr) ? (up ? nr - 86400000 : nr) : undefined;
    set = Number.isFinite(ns) ? (up ? ns : ns - 86400000) : undefined;
    const elev = numOf(sun.attributes.elevation);
    elevAt = (t) => {
      if (rise === undefined || set === undefined) return elev ?? 30;
      const dayRise = t >= rise ? rise : rise - 86400000;
      const r = dayRise + Math.floor((t - dayRise) / 86400000) * 86400000;
      const st = r + ((set - rise) % 86400000 + 86400000) % 86400000;
      if (t >= r && t <= st) return Math.sin(Math.PI * (t - r) / (st - r)) * 55;
      const nightLen = 86400000 - (st - r), into = t > st ? t - st : t + 86400000 - st;
      return -Math.sin(Math.PI * clamp(into / nightLen, 0, 1)) * 40;
    };
  }
  const a = w.attributes;
  const x: Cx = {
    c, s, lang, locale: lang, tz, hour12, decimals: clamp(Math.round(Number(c.decimals ?? 0)) || 0, 0, 2), w,
    units: { temp: str(a.temperature_unit) ?? "°C", wind: str(a.wind_speed_unit) ?? "km/h", pressure: str(a.pressure_unit) ?? "hPa", precip: str(a.precipitation_unit) ?? "mm", vis: str(a.visibility_unit) ?? "km" },
    sensors: sensorEntities, now: nowMs, rise, set, elevAt,
  };
  const daily = (dailyF.forecast ?? []).filter((f) => Number.isFinite(Date.parse(f.datetime)));
  const todayKey = (() => { const f = fieldsOf(nowMs, tz); return f.y * 10000 + f.mo * 100 + f.d; })();
  const dayOf = (t: number) => { const f = fieldsOf(t, tz); return f.y * 10000 + f.mo * 100 + f.d; };
  const days = daily.filter((f) => dayOf(Date.parse(f.datetime)) >= todayKey).slice(0, clamp(Math.round(Number(c.forecast_days ?? 7)) || 7, 1, 14));
  const today = days.find((f) => dayOf(Date.parse(f.datetime)) === todayKey);
  const hours = (hourlyF.forecast ?? []).filter((f) => Date.parse(f.datetime) > nowMs - 3600000).slice(0, clamp(Math.round(Number(c.hours_to_show ?? 24)) || 24, 6, 72));
  const n = currentOf(x, today);
  const more = (eid: string | undefined) => { if (eid) void run({ action: "more-info" }, eid).catch(() => undefined); };
  const tap = isObj(c.tap_action) ? (c.tap_action as ActionConfig) : ({ action: "more-info" } as ActionConfig);
  const onTap = () => { if (tap.action === "url") return; void run(tap, id).catch(() => undefined); };
  const kiosk = str(c.layout) === "kiosk";
  const width = Math.max(200, layout.width);
  const skyH = kiosk ? clamp(Math.round(layout.viewportHeight * 0.55), 300, 1000) : clamp(Math.round(Number(c.sky_height ?? 220)) || 220, 120, 600);
  const pick = (kind: Sel["kind"]) => (it: ForecastItem) => setSel({ kind, item: it });
  const loading = (c.show_hourly !== false && hourlyF.loading) || dailyF.loading;
  const forecastBlock = (wide: boolean) => {
    const h = c.show_hourly !== false ? <Hourly x={x} items={hours} onSelect={pick("hour")} /> : null;
    const d = c.show_daily !== false ? <Daily x={x} items={days} onSelect={pick("day")} width={wide ? width / 2 : width} /> : null;
    if (!h && !d) return null;
    if (!hours.length && !days.length) return <Text size={13} color="secondary">{loading ? s.loading : s.noForecast}</Text>;
    return wide ? <HStack spacing={16} align="top" fillWidth><VStack spacing={0} fillWidth>{h}</VStack><VStack spacing={0} fillWidth>{d}</VStack></HStack> : <VStack spacing={10} align="leading" fillWidth>{h}{d}</VStack>;
  };
  const extras = kiosk && str(c.weather_position) !== "top" && Array.isArray(c.extra_entities) ? c.extra_entities.slice(0, MAX_EXTRAS) : [];
  return (
    <VStack spacing={10} align="leading" fillWidth>
      <Hero x={x} w={width} h={skyH} n={n} sel={sel} today={today} onReset={() => setSel(undefined)} more={more} onTap={onTap} kiosk={kiosk} />
      {kiosk ? <Bulletin c={c} /> : null}
      {extras.length ? <ScrollView axis="horizontal" spacing={6}>{extras.map((it, i) => <VStack key={i} spacing={0} background="#2b3550" backgroundOpacity={1} cornerRadius={12}><ExtraEntity item={it} run={more} /></VStack>)}</ScrollView> : null}
      {forecastBlock(kiosk && width >= 700)}
    </VStack>
  );
}
