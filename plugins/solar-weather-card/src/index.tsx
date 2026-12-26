import type { ReactNode } from "react";
import { Chart, HStack, Icon, Path, Pressable, Progress, Spacer, Text, VStack, ZStack, useAction, useConfig, useEntity, useForecast, useLayout, useLocale, useNow, type HassEntity } from "@homatic/sdk";
import { capacityWh, etaHours, fmtPower, liveCurve, solcastCurve, tieredCost, tiersOf, tomorrowIoHours, value, watts, type HourItem } from "./energy.ts";
import { fieldsOf } from "./format.ts";
import { strings, type Strings } from "./strings.ts";
import { clamp, conditionColor, conditionIcon, conditionLabel, convertTemp, fmtNumber, isGone, isObj, numOf, str, type Obj } from "./weather.ts";

/** Every `*_entity` key of the config, read in this fixed order (hooks stay stable). */
const KEYS = [
  "weather_entity", "temperature_entity", "humidity_entity", "uv_entity", "pressure_entity", "hourly_forecast_entity",
  "solar_pv1_entity", "solar_pv2_entity", "solar_pv1_voltage_entity", "solar_pv2_voltage_entity", "solar_today_entity", "solar_dailyuse_entity",
  "solar_live_entity", "solar_live_curve_entity", "solcast_today_entity", "solcast_tomorrow_entity", "solcast_detail_entity",
  "battery_soc_entity", "battery_flow_entity", "battery_charge_entity", "battery_discharge_entity", "battery_voltage_entity", "battery_capacity_entity", "battery_temp_entity",
  "grid_flow_entity", "grid_import_entity", "grid_export_entity", "grid_voltage_entity", "grid_today_entity", "grid_export_today_entity",
  "home_consumption_entity", "consumption_today_entity", "inverter_switch_entity", "grid_direct_entity", "inverter_status_entity", "inverter_temp_entity",
] as const;
type Key = (typeof KEYS)[number];
const MAX_ROOMS = 6;
const BG: Record<string, [string, string]> = {
  default: ["#001e2b", "#002832"], night: ["#0b0f2a", "#1a1f4a"], sunset: ["#3a1c32", "#6b2d3a"], forest: ["#0d2818", "#1b4332"],
  aurora: ["#0b1d2e", "#123c3a"], desert: ["#3d2b1f", "#5e4128"], ocean: ["#012a4a", "#01497c"],
};
const DEFAULT_COLOURS = {
  color_node_bat: "#28e6a0", color_node_grd: "#00d7ff", color_node_inv: "#b991ff", color_node_hom: "#ffb228",
  color_flow_solar: "#ffe83c", color_flow_grid: "#50beff", color_flow_batt: "#3ce878", color_flow_home: "#ff941d",
  color_chart_fc: "#f5a623", color_chart_live: "#7ed321", color_text_primary: "#ffffff",
};
type ColourKey = keyof typeof DEFAULT_COLOURS;

/** `#rgb`, `#rrggbb` or `rgb(a)(r, g, b, a)` → `#rrggbb`; anything else undefined. */
export function hexOf(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim();
  if (/^#[0-9a-f]{6}$/i.test(s)) return s.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(s)) return `#${[...s.slice(1)].map((c) => c + c).join("")}`.toLowerCase();
  const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(s);
  return m ? `#${m.slice(1, 4).map((n) => clamp(Number(n), 0, 255).toString(16).padStart(2, "0")).join("")}` : undefined;
}

interface Cx {
  c: Obj; s: Strings; lang: string; hour12: boolean; now: number; width: number; tz: string | undefined;
  e: (k: Key) => HassEntity | undefined; col: (k: ColourKey) => string; more: (id: string | undefined) => void;
}
const fmt = (x: Cx, v: number | undefined, d = 1, unit = "") => (v === undefined ? "–" : `${fmtNumber(v, x.lang, d, 0)}${unit}`);
const fmtTime = (x: Cx, t: number) => new Intl.DateTimeFormat(x.lang, { hour: "2-digit", minute: "2-digit", hour12: x.hour12, timeZone: x.tz }).format(new Date(t));
const hourIn = (tz: string | undefined) => (t: number) => { const f = fieldsOf(t, tz); return f.h + f.mi / 60; };
const dayIn = (tz: string | undefined) => (t: number) => { const f = fieldsOf(t, tz); return f.y * 10000 + f.mo * 100 + f.d; };
const dur = (h: number) => `${Math.floor(h)}h ${String(Math.round((h % 1) * 60)).padStart(2, "0")}m`;

function TempText({ x, v, from, size, weight }: { x: Cx; v: number | undefined; from: string | undefined; size: number; weight?: "bold" | "semibold" | "regular" }) {
  const toF = str(x.c.temp_unit) === "F";
  const t = v === undefined ? undefined : convertTemp(v, from ?? "°C", toF ? "°F" : "°C");
  return <Text size={size} weight={weight} color={x.col("color_text_primary") as never} monospacedDigit lineLimit={1}>{t === undefined ? "–" : `${fmtNumber(t, x.lang, 0)}°${toF ? "F" : "C"}`}</Text>;
}

// --- weather -----------------------------------------------------------------------------------------------------

function Weather({ x, hours }: { x: Cx; hours: HourItem[] }) {
  const w = x.e("weather_entity");
  const daily = useForecast(w ? w.entity_id : null, "daily");
  const fg = x.col("color_text_primary");
  const temp = x.e("temperature_entity");
  const cond = w && !isGone(w.state) ? w.state : undefined;
  const night = x.e("weather_entity") && (() => { const h = fieldsOf(x.now, x.tz).h; return h >= 18 || h < 6; })();
  const legacy = Array.isArray(w?.attributes.forecast) ? (w!.attributes.forecast as Obj[]) : [];
  const days = daily.forecast?.length ? daily.forecast.map((d) => d as unknown as Obj) : legacy;
  const today = days.find((d) => dayIn(x.tz)(Date.parse(String(d.datetime))) === dayIn(x.tz)(x.now)) ?? days[0];
  const tomorrow = days.find((d) => dayIn(x.tz)(Date.parse(String(d.datetime))) === dayIn(x.tz)(x.now + 86400000)) ?? days[1];
  const lowOf = (d: Obj | undefined) => numOf(d?.templow ?? d?.temp_low);
  const wUnit = str(w?.attributes.temperature_unit);
  const tempVal = value(temp) ?? numOf(w?.attributes.temperature);
  const extras = [
    x.e("humidity_entity") ? `${x.s.humidity} ${fmt(x, value(x.e("humidity_entity")), 0, "%")}` : undefined,
    x.e("uv_entity") ? `${x.s.uv} ${fmt(x, value(x.e("uv_entity")), 1)}` : undefined,
    x.e("pressure_entity") ? `${fmt(x, value(x.e("pressure_entity")), 0, " hPa")}` : undefined,
  ].filter(Boolean).join("  ·  ");
  const f = new Date(x.now);
  const clock = fmtTime(x, x.now);
  const date = new Intl.DateTimeFormat(x.lang, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: x.tz }).format(f);
  return (
    <VStack spacing={8} align="leading" fillWidth>
      {x.c.show_clock !== false ? (
        <HStack spacing={10} align="center" fillWidth>
          <VStack spacing={0} align="leading">
            <Text size={x.hour12 ? 30 : 40} weight="semibold" color={fg as never} monospacedDigit lineLimit={1}>{clock}</Text>
            <Text size={12} color={`${fg}b3` as never} lineLimit={1}>{date}</Text>
          </VStack>
          <Spacer />
          {x.c.show_weather_info !== false ? (
            <VStack spacing={0} align="trailing">
              <HStack spacing={6} align="center">
                <Icon name={conditionIcon(cond, !!night && cond === "sunny")} size={30} color={conditionColor(cond, !!night) as never} />
                <TempText x={x} v={tempVal} from={temp ? str(temp.attributes.unit_of_measurement) : wUnit} size={28} weight="semibold" />
              </HStack>
              <Text size={12} color={`${fg}b3` as never} lineLimit={1}>{`${cond ? conditionLabel(cond, x.lang) : ""}${today ? `  ↑${fmt(x, numOf(today.temperature), 0, "°")} ↓${fmt(x, lowOf(today), 0, "°")}` : ""}`}</Text>
            </VStack>
          ) : null}
        </HStack>
      ) : null}
      {extras && x.c.show_weather_info !== false ? <Text size={12} color={`${fg}cc` as never} lineLimit={1}>{extras}</Text> : null}
      {x.c.show_tomorrow !== false && tomorrow ? (
        <HStack spacing={6} align="center" padding={6} background="#ffffff" backgroundOpacity={0.06} cornerRadius={10} fillWidth>
          <Text size={12} weight="semibold" color={fg as never}>{x.s.tomorrow}</Text>
          <Icon name={conditionIcon(str(tomorrow.condition))} size={16} color={conditionColor(str(tomorrow.condition)) as never} />
          <Text size={12} color={`${fg}cc` as never} lineLimit={1}>{conditionLabel(str(tomorrow.condition), x.lang)}</Text>
          <Spacer />
          <Text size={12} color={fg as never} monospacedDigit>{`↑${fmt(x, numOf(tomorrow.temperature), 0, "°")} ↓${fmt(x, lowOf(tomorrow), 0, "°")}`}</Text>
        </HStack>
      ) : null}
      {x.c.show_hourly_forecast !== false && hours.length ? (
        <HStack spacing={4} fillWidth>
          {hours.slice(0, 6).map((h) => {
            const hr = fieldsOf(h.t, x.tz).h;
            const n = (hr >= 18 || hr < 6) && (h.condition === "sunny" || h.condition === "partlycloudy");
            return (
              <VStack key={h.t} spacing={2} align="center" padding={4} background="#ffffff" backgroundOpacity={0.06} cornerRadius={8} fillWidth>
                <Text size={11} color={`${fg}b3` as never}>{new Intl.DateTimeFormat(x.lang, { hour: "2-digit", hour12: x.hour12, timeZone: x.tz }).format(new Date(h.t))}</Text>
                <Icon name={conditionIcon(h.condition, n)} size={18} color={conditionColor(h.condition, n) as never} />
                <Text size={12} weight="semibold" color={fg as never} monospacedDigit>{fmt(x, h.temp, 0, "°")}</Text>
              </VStack>
            );
          })}
        </HStack>
      ) : null}
    </VStack>
  );
}

function SunArc({ x, sun }: { x: Cx; sun: HassEntity }) {
  const nr = Date.parse(String(sun.attributes.next_rising ?? "")), ns = Date.parse(String(sun.attributes.next_setting ?? ""));
  if (!Number.isFinite(nr) || !Number.isFinite(ns)) return null;
  const up = sun.state === "above_horizon";
  const rise = up ? nr - 86400000 : ns < nr ? nr - 86400000 : nr, set = up ? ns : ns < nr ? ns : ns - 86400000;
  const dayH = (((set - rise) / 3600000) % 24 + 24) % 24;
  const w = Math.round(x.width), h = 64, vb = `0 0 ${w} ${h}`;
  const f = up ? clamp((x.now - rise) / (set - rise), 0, 1) : undefined;
  const px = 16 + (w - 32) * (f ?? 0.5), py = h - 8 - (h - 22) * Math.sin(Math.PI * (f ?? 0.5));
  const fg = x.col("color_text_primary");
  return (
    <VStack spacing={2} align="leading" fillWidth>
      <ZStack align="topLeading" width={w} height={h}>
        <Path d={`M16 ${h - 8}Q${w / 2} ${-h + 36} ${w - 16} ${h - 8}`} viewBox={vb} width={w} height={h} stroke="#ffffff40" strokeWidth={1.5} dash={[4, 5]} />
        <Path d={`M0 ${h - 8}H${w}`} viewBox={vb} width={w} height={h} stroke="#ffffff30" strokeWidth={1} />
        {f !== undefined
          ? <Path d={`M${px - 9} ${py}a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z`} viewBox={vb} width={w} height={h} fill={x.col("color_flow_solar") as never} />
          : <Icon name="mdi:moon-waning-crescent" size={18} color="#cfd8ff" offsetX={w / 2 - 9} offsetY={4} />}
      </ZStack>
      <HStack spacing={6} fillWidth>
        <Text size={11} color={`${fg}b3` as never}>{`☀ ${fmtTime(x, rise)}`}</Text>
        <Spacer />
        <Text size={11} color={fg as never} background="#ffffff" backgroundOpacity={0.08} cornerRadius={8} padding={3}>{`${x.s.day} ${dur(dayH)}`}</Text>
        <Text size={11} color={fg as never} background="#ffffff" backgroundOpacity={0.08} cornerRadius={8} padding={3}>{`${x.s.night} ${dur(24 - dayH)}`}</Text>
        <Spacer />
        <Text size={11} color={`${fg}b3` as never}>{`☾ ${fmtTime(x, set)}`}</Text>
      </HStack>
    </VStack>
  );
}

// --- energy diagram ------------------------------------------------------------------------------------------------

interface Flows { pv?: number; bat?: number; grid?: number; home?: number; soc?: number; direct: boolean }

function readFlows(x: Cx): Flows {
  const c = x.c;
  const pv1 = watts(x.e("solar_pv1_entity"), c.solar_unit), pv2 = watts(x.e("solar_pv2_entity"), c.solar_unit);
  const live = watts(x.e("solar_live_entity"), c.solar_unit);
  const pv = live ?? (pv1 !== undefined || pv2 !== undefined ? (pv1 ?? 0) + (pv2 ?? 0) : undefined);
  let bat: number | undefined;
  if (c.battery_mode === "dual") {
    const ch = watts(x.e("battery_charge_entity"), c.battery_unit), dis = watts(x.e("battery_discharge_entity"), c.battery_unit);
    bat = ch !== undefined || dis !== undefined ? Math.abs(ch ?? 0) - Math.abs(dis ?? 0) : undefined;
  } else {
    const v = watts(x.e("battery_flow_entity"), c.battery_unit);
    bat = v === undefined ? undefined : c.battery_invert === true ? -v : v;
  }
  let grid: number | undefined;
  if (c.grid_mode === "dual") {
    const im = watts(x.e("grid_import_entity"), c.grid_unit), ex = watts(x.e("grid_export_entity"), c.grid_unit);
    grid = im !== undefined || ex !== undefined ? Math.abs(ex ?? 0) - Math.abs(im ?? 0) : undefined;
  } else {
    const v = watts(x.e("grid_flow_entity"), c.grid_unit);
    grid = v === undefined ? undefined : c.grid_invert === true ? -v : v;
  }
  const sw = x.e("inverter_switch_entity");
  const direct = !!sw && sw.state === "on";
  const home = direct ? watts(x.e("grid_direct_entity"), c.home_unit) ?? watts(x.e("home_consumption_entity"), c.home_unit) : watts(x.e("home_consumption_entity"), c.home_unit);
  return { pv, bat, grid, home, soc: value(x.e("battery_soc_entity")), direct };
}

const ring = (cx: number, cy: number, r: number) => `M${(cx - r).toFixed(1)} ${cy.toFixed(1)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
/** Points per second: about 14 at 10 W, 26 at 1 kW, at most 32, so a dot crosses a link in 3–6 s. */
const speed = (w: number | undefined, mult: number) => (w === undefined || Math.abs(w) < 5 ? 0 : (8 + Math.min(24, Math.log10(Math.abs(w) + 1) * 6)) * mult);

function dashFor(style: string, glow: boolean): { dash: number[]; width: number } {
  switch (style) {
    case "wave": return { dash: [16, 12], width: glow ? 3.5 : 3 };
    case "bubble": return { dash: [0.1, 20], width: glow ? 8 : 7 };
    case "line": return { dash: [28, 8], width: 2.5 };
    default: return { dash: [0.1, 14], width: glow ? 5 : 4 };
  }
}

function Diagram({ x, fl }: { x: Cx; fl: Flows }) {
  const c = x.c;
  const W = Math.round(x.width), H = 380, vb = `0 0 ${W} ${H}`;
  const scale = clamp(Number(c.node_scale ?? 1) || 1, 0.5, 1.2);
  const mult = clamp(Number(c.particle_mult ?? 1) || 1, 0.2, 1);
  const r = Math.round(28 * scale);
  const P = { sol: { x: W / 2, y: 34 }, bat: { x: W * 0.15, y: 170 }, inv: { x: W / 2, y: 170 }, grd: { x: W * 0.85, y: 170 }, hom: { x: W / 2, y: 304 } };
  const LABELS = 44; // the label lines under a node: vertical flows start below them
  const style = str(c.flow_style) ?? "particle";
  const minimal = c.minimal_mode === true;
  const glow = c.show_node_glow !== false;
  const { dash, width } = dashFor(style, glow);
  const showBatNode = c.show_battery_node !== false;
  const flow = (key: string, a: { x: number; y: number }, b: { x: number; y: number }, w: number | undefined, colour: string, forward: boolean) => {
    const sp = speed(w, mult);
    const active = sp > 0;
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    const down = Math.abs(dx) < 1 && dy > 0;
    const ax = a.x + (dx / len) * (r + 2), ay = down ? a.y + r + LABELS : a.y + (dy / len) * (r + 2), bx = b.x - (dx / len) * (r + 2), by = b.y - (dy / len) * (r + 2);
    const d = `M${ax.toFixed(1)} ${ay.toFixed(1)}L${bx.toFixed(1)} ${by.toFixed(1)}`;
    return [
      <Path key={`${key}-t`} d={d} viewBox={vb} width={W} height={H} stroke="#ffffff1f" strokeWidth={2} />,
      active ? <Path key={key} d={d} viewBox={vb} width={W} height={H} stroke={colour as never} strokeWidth={width} lineCap="round" dash={dash} flowSpeed={minimal ? 0 : forward ? sp : -sp} /> : null,
    ];
  };
  const node = (key: string, p: { x: number; y: number }, colour: string, icon: string, label: string, valueText: string, sub?: string, subColour?: string, onPress?: () => void) => (
    <Pressable key={key} onPress={onPress} offsetX={Math.round(p.x - 50)} offsetY={Math.round(p.y - r)} width={100}>
      <VStack spacing={2} align="center" width={100}>
        <ZStack align="center" width={2 * r + 6} height={2 * r + 6}>
          <Path d={ring(r + 3, r + 3, r)} viewBox={`0 0 ${2 * r + 6} ${2 * r + 6}`} width={2 * r + 6} height={2 * r + 6} fill="#00000059" stroke={colour as never} strokeWidth={glow ? 3 : 2} />
          <Icon name={icon} size={Math.round(r * 0.85)} color={colour as never} />
        </ZStack>
        <Text size={10} color={`${x.col("color_text_primary")}b3` as never} lineLimit={1}>{label}</Text>
        <Text size={12} weight="semibold" color={x.col("color_text_primary") as never} lineLimit={1} monospacedDigit>{valueText}</Text>
        {sub ? <Text size={10} color={(subColour ?? `${x.col("color_text_primary")}b3`) as never} lineLimit={1}>{sub}</Text> : null}
      </VStack>
    </Pressable>
  );
  const bat = fl.bat ?? 0;
  const status = x.e("inverter_status_entity");
  const st = status?.state ?? "";
  const online = !!status && !isGone(st) && !/^(off|--|offline|fault|error)$/i.test(st);
  const soc = fl.soc;
  const batIcon = soc === undefined ? "mdi:battery-unknown" : `mdi:battery${bat > 20 ? "-charging" : ""}${soc >= 95 ? (bat > 20 ? "-100" : "") : `-${Math.max(10, Math.round(soc / 10) * 10)}`}`;
  const capWh = capacityWh(c.battery_capacity_wh, value(x.e("battery_capacity_entity")), value(x.e("battery_voltage_entity")));
  const eta = etaHours(soc, fl.bat, capWh);
  const batSub = bat > 20 ? `${x.s.charging}${eta !== undefined ? ` · ${dur(eta)}` : ""}` : bat < -20 ? `${x.s.discharging}${eta !== undefined ? ` · ${dur(eta)}` : ""}` : x.s.standby;
  const socColour = soc === undefined ? "#9e9e9e" : soc > 50 ? "#3ce878" : soc > 20 ? "#ffb300" : "#ff5252";
  const gridW = fl.grid ?? 0;
  return (
    <ZStack align="topLeading" width={W} height={H}>
      {fl.direct ? [] : flow("solar", P.sol, P.inv, fl.pv, x.col("color_flow_solar"), true)}
      {showBatNode ? flow("bat", P.inv, P.bat, fl.bat, bat >= 0 ? x.col("color_flow_batt") : "#ffb300", bat >= 0) : null}
      {flow("grid", P.inv, P.grd, fl.grid, x.col("color_flow_grid"), gridW >= 0)}
      {flow("home", P.inv, P.hom, fl.home, x.col("color_flow_home"), true)}
      <Icon name="mdi:wind-turbine" size={22} color="#ffffff59" offsetX={Math.round(P.hom.x + 62)} offsetY={Math.round(P.hom.y - 6)} />
      {node("sol", P.sol, x.col("color_flow_solar"), "mdi:solar-power-variant", x.s.solar, fmtPower(fl.pv, x.lang), undefined, undefined, () => x.more(x.e("solar_live_entity")?.entity_id ?? x.e("solar_pv1_entity")?.entity_id))}
      {showBatNode ? node("bat", P.bat, x.col("color_node_bat"), batIcon, `${x.s.battery} ${fmt(x, soc, 0, "%")}`, fmtPower(fl.bat === undefined ? undefined : Math.abs(bat), x.lang), batSub, socColour, () => x.more(x.e("battery_soc_entity")?.entity_id)) : null}
      {node("inv", P.inv, x.col("color_node_inv"), "mdi:fan", x.s.inverter, status ? (online ? x.s.online : x.s.offline) : x.s.inverter, fl.direct ? x.s.gridDirect : x.e("inverter_temp_entity") ? fmt(x, value(x.e("inverter_temp_entity")), 0, "°") : undefined, status ? (online ? "#3ce878" : "#ff5252") : undefined, () => x.more(status?.entity_id))}
      {node("grd", P.grd, x.col("color_node_grd"), "mdi:transmission-tower", gridW > 5 ? x.s.exporting : gridW < -5 ? x.s.importing : x.s.grid, fmtPower(fl.grid === undefined ? undefined : Math.abs(gridW), x.lang), undefined, undefined, () => x.more(x.e("grid_flow_entity")?.entity_id ?? x.e("grid_import_entity")?.entity_id))}
      {node("hom", P.hom, x.col("color_node_hom"), "mdi:home-lightning-bolt", x.s.home, fmtPower(fl.home, x.lang), undefined, undefined, () => x.more(x.e("home_consumption_entity")?.entity_id))}
    </ZStack>
  );
}

function Room({ x, room, i, w, max }: { x: Cx; room: Obj; i: number; w: number | undefined; max: number }) {
  const idle = w === undefined || w <= 5;
  const icon = str(room.icon);
  const fg = x.col("color_text_primary");
  return (
    <Pressable onPress={() => x.more(str(room.entity))} fillWidth>
      <VStack spacing={3} align="center" padding={6} background="#ffffff" backgroundOpacity={0.07} cornerRadius={10} opacity={idle ? 0.55 : 1} fillWidth>
        {icon && icon.startsWith("mdi:") ? <Icon name={icon} size={18} color={x.col("color_node_hom") as never} /> : icon ? <Text size={16}>{icon}</Text> : <Icon name={ROOM_ICONS[i % ROOM_ICONS.length]!} size={18} color={x.col("color_node_hom") as never} />}
        <Text size={10} color={`${fg}b3` as never} lineLimit={1}>{str(room.name) ?? `${i + 1}`}</Text>
        <Text size={12} weight="semibold" color={fg as never} lineLimit={1} monospacedDigit>{fmtPower(w, x.lang)}</Text>
        <Progress value={w === undefined || max <= 0 ? 0 : clamp(w / max, 0, 1)} color={x.col("color_flow_home") as never} trackColor="#ffffff1f" thickness={3} fillWidth />
      </VStack>
    </Pressable>
  );
}
const ROOM_ICONS = ["mdi:sofa", "mdi:silverware-fork-knife", "mdi:bed", "mdi:desk", "mdi:washing-machine", "mdi:garage"];

function Rooms({ x }: { x: Cx }) {
  const count = clamp(Math.round(Number(x.c.room_count ?? 4)) || 4, 2, MAX_ROOMS);
  const list = (Array.isArray(x.c.rooms) ? x.c.rooms : []).slice(0, count).map((r) => (isObj(r) ? r : {}));
  while (list.length < count) list.push({});
  const all = Array.from({ length: MAX_ROOMS }, (_, i) => list[i]?.entity);
  const es = all.map((id) => useEntity(str(id))); // always six hooks
  const ws = list.map((r, i) => (str(r.entity) ? watts(es[i]) : undefined));
  if (x.c.show_rooms_section === false || !list.some((r) => str(r.entity))) return null;
  const max = Math.max(500, ...ws.filter((v): v is number => v !== undefined));
  return (
    <HStack spacing={5} fillWidth>
      {list.map((r, i) => <Room key={i} x={x} room={r} i={i} w={ws[i]} max={max} />)}
    </HStack>
  );
}

// --- charts and stats -------------------------------------------------------------------------------------------------

function ForecastChart({ x, pv }: { x: Cx; pv: number | undefined }) {
  if (x.c.show_forecast_chart === false) return null;
  const hourOf = hourIn(x.tz), dayOf = dayIn(x.tz);
  const fc = solcastCurve(x.e("solcast_detail_entity"), hourOf, dayOf, dayOf(x.now));
  const live = liveCurve(x.e("solar_live_curve_entity")?.state);
  if (!fc.length && !live.length) return null;
  const design = clamp(Number(x.c.solar_design_wp ?? 8000) || 8000, 100, 100000);
  const series = [
    ...(fc.length ? [{ name: x.s.forecast, kind: "area" as const, color: x.col("color_chart_fc"), x: fc.map((p) => p[0]), y: fc.map((p) => p[1]) }] : []),
    ...(live.length ? [{ name: x.s.live, kind: "line" as const, color: x.col("color_chart_live"), x: live.map((p) => p[0]), y: live.map((p) => p[1]) }] : []),
    ...(pv !== undefined && hourOf(x.now) >= 6 && hourOf(x.now) <= 18 ? [{ name: "now", kind: "scatter" as const, color: "#ffffff", x: [hourOf(x.now)], y: [pv] }] : []),
  ];
  const fg = x.col("color_text_primary");
  return (
    <VStack spacing={4} align="leading" padding={8} background="#ffffff" backgroundOpacity={0.05} cornerRadius={10} fillWidth>
      <HStack spacing={8}>
        {fc.length ? <Text size={11} color={x.col("color_chart_fc") as never}>{`● ${x.s.forecast}`}</Text> : null}
        {live.length ? <Text size={11} color={x.col("color_chart_live") as never}>{`● ${x.s.live}`}</Text> : null}
        <Spacer />
        <Text size={11} color={`${fg}99` as never}>{fmtPower(design, x.lang)}</Text>
      </HStack>
      <Chart series={series} yMin={0} yMax={design} axes="x" smooth lineWidth={2} height={90} fillWidth accessibilityLabel={x.s.forecast} />
    </VStack>
  );
}

function KwhBars({ x }: { x: Cx }) {
  const actual = value(x.e("solar_today_entity")), fcT = value(x.e("solcast_today_entity")), fcN = value(x.e("solcast_tomorrow_entity"));
  const rows = [
    { label: x.s.actual, v: actual, colour: x.col("color_chart_live") },
    { label: x.s.forecastToday, v: fcT, colour: x.col("color_chart_fc") },
    { label: x.s.forecastTomorrow, v: fcN, colour: "#ffd54f" },
  ].filter((r) => r.v !== undefined);
  if (!rows.length) return null;
  const max = Math.max(...rows.map((r) => r.v!), 0.1);
  const fg = x.col("color_text_primary");
  return (
    <VStack spacing={5} align="leading" fillWidth>
      {rows.map((r) => (
        <HStack key={r.label} spacing={6} align="center" fillWidth>
          <Text size={11} color={`${fg}b3` as never} width={108} lineLimit={1}>{r.label}</Text>
          <Progress value={clamp(r.v! / max, 0, 1)} color={r.colour as never} trackColor="#ffffff1a" thickness={6} fillWidth />
          <Text size={11} weight="semibold" color={fg as never} width={92} alignment="trailing" monospacedDigit lineLimit={1}>
            {`${fmt(x, r.v, 1, " kWh")}${fcT && r.label !== x.s.forecastToday ? ` ${fmtNumber((r.v! / fcT) * 100, x.lang, 0)}%` : ""}`}
          </Text>
        </HStack>
      ))}
    </VStack>
  );
}

function Stats({ x }: { x: Cx }) {
  if (x.c.show_stats_circles === false) return null;
  const produced = value(x.e("solar_today_entity")), fcT = value(x.e("solcast_today_entity"));
  const imp = value(x.e("grid_today_entity")), use = value(x.e("consumption_today_entity")), selfUse = value(x.e("solar_dailyuse_entity"));
  const cur = str(x.c.currency) ?? "đ";
  const saving = selfUse !== undefined ? tieredCost(selfUse, tiersOf(x.c.pricing_tiers)) : undefined;
  const invT = value(x.e("inverter_temp_entity")), batT = value(x.e("battery_temp_entity"));
  const fg = x.col("color_text_primary");
  const big = (v: number) => (v >= 1e6 ? `${fmtNumber(v / 1e6, x.lang, 1)}M` : v >= 1e4 ? `${fmtNumber(v / 1e3, x.lang, 0)}k` : fmtNumber(v, x.lang, 0));
  const circles = [
    { k: "p", label: x.s.produced, text: fmt(x, produced, 1), unit: "kWh", frac: produced !== undefined && fcT ? produced / fcT : produced !== undefined ? 1 : 0, colour: x.col("color_flow_solar"), id: x.e("solar_today_entity")?.entity_id },
    { k: "g", label: x.s.gridImport, text: fmt(x, imp, 1), unit: "kWh", frac: imp !== undefined && use ? imp / use : 0, colour: x.col("color_flow_grid"), id: x.e("grid_today_entity")?.entity_id },
    { k: "c", label: x.s.consumption, text: fmt(x, use, 1), unit: "kWh", frac: use !== undefined && produced ? clamp(use / Math.max(use, produced), 0, 1) : use !== undefined ? 1 : 0, colour: x.col("color_flow_home"), id: x.e("consumption_today_entity")?.entity_id },
    { k: "s", label: x.s.saving, text: saving === undefined ? "–" : big(saving), unit: cur, frac: selfUse !== undefined && use ? selfUse / use : saving ? 1 : 0, colour: "#3ce878", id: x.e("solar_dailyuse_entity")?.entity_id },
    { k: "t", label: x.s.system, text: invT !== undefined ? `${fmtNumber(invT, x.lang, 0)}°` : "–", unit: batT !== undefined ? `${x.s.battery.slice(0, 4)} ${fmtNumber(batT, x.lang, 0)}°` : "", frac: invT !== undefined ? clamp(invT / 80, 0, 1) : 0, colour: invT !== undefined && invT > 60 ? "#ff5252" : x.col("color_node_inv"), id: x.e("inverter_temp_entity")?.entity_id },
  ];
  const size = clamp(Math.floor((x.width - 4 * 6) / 5), 48, 72);
  return (
    <HStack spacing={6} fillWidth>
      {circles.map((ci) => (
        <Pressable key={ci.k} onPress={() => x.more(ci.id)} fillWidth>
          <VStack spacing={3} align="center" fillWidth>
            <ZStack align="center" width={size} height={size}>
              <Progress kind="circular" value={clamp(ci.frac, 0, 1)} color={ci.colour as never} trackColor="#ffffff1f" thickness={4} width={size} height={size} />
              <VStack spacing={0} align="center">
                <Text size={12} weight="semibold" color={fg as never} monospacedDigit lineLimit={1}>{ci.text}</Text>
                <Text size={8} color={`${fg}99` as never} lineLimit={1}>{ci.unit}</Text>
              </VStack>
            </ZStack>
            <Text size={10} color={`${fg}b3` as never} lineLimit={1}>{ci.label}</Text>
          </VStack>
        </Pressable>
      ))}
    </HStack>
  );
}

function BatteryBar({ x, fl }: { x: Cx; fl: Flows }) {
  if (x.c.show_battery_bar === false || fl.soc === undefined) return null;
  const capWh = capacityWh(x.c.battery_capacity_wh, value(x.e("battery_capacity_entity")), value(x.e("battery_voltage_entity")));
  const eta = etaHours(fl.soc, fl.bat, capWh);
  const colour = fl.soc > 50 ? "#3ce878" : fl.soc > 20 ? "#ffb300" : "#ff5252";
  const fg = x.col("color_text_primary");
  const state = (fl.bat ?? 0) > 20 ? x.s.charging : (fl.bat ?? 0) < -20 ? x.s.discharging : x.s.standby;
  return (
    <VStack spacing={4} align="leading" fillWidth>
      <HStack spacing={6} fillWidth>
        <Icon name={fl.soc <= 20 ? "mdi:battery-alert" : "mdi:battery-high"} size={16} color={colour as never} />
        <Text size={12} weight="semibold" color={fg as never} monospacedDigit>{`${fmtNumber(fl.soc, x.lang, 0)}%`}</Text>
        <Text size={12} color={`${fg}b3` as never} lineLimit={1}>{state}</Text>
        <Spacer />
        {eta !== undefined ? <Text size={12} color={`${fg}b3` as never} monospacedDigit>{`${dur(eta)} ${(fl.bat ?? 0) > 0 ? x.s.toFull : x.s.toEmpty}`}</Text> : null}
      </HStack>
      <Progress value={clamp(fl.soc / 100, 0, 1)} color={colour as never} trackColor="#ffffff1f" thickness={8} fillWidth />
    </VStack>
  );
}

// --- card ----------------------------------------------------------------------------------------------------------

export default function SolarWeatherCard() {
  const c = useConfig<Obj>();
  const loc = useLocale();
  const { width } = useLayout();
  const now = useNow(30_000);
  const run = useAction();
  const sun = useEntity("sun.sun");
  const ents: Partial<Record<Key, HassEntity>> = {};
  for (const k of KEYS) {
    const id = str(c[k]);
    const e = useEntity(id); // fixed order: one hook per key
    if (id) ents[k] = e;
  }
  const hourlyIo = tomorrowIoHours(ents.hourly_forecast_entity);
  const hourlyF = useForecast(!hourlyIo.length && ents.weather_entity ? ents.weather_entity.entity_id : null, "hourly");
  const lang = str(c.language) ?? loc.language ?? "en";
  const s = strings(lang);
  const preset = str(c.bg_preset) ?? "default";
  const [bg1, bg2] = preset === "custom" ? [hexOf(c.bg_color1) ?? "#001e2b", hexOf(c.bg_color2) ?? "#002832"] : BG[preset] ?? BG.default!;
  const x: Cx = {
    c, s, lang, hour12: str(c.time_format) === "12h", now, width: Math.max(220, width - 24), tz: str(c.time_zone),
    e: (k) => ents[k], col: (k) => hexOf(c[k]) ?? DEFAULT_COLOURS[k],
    more: (id) => { if (id) void run({ action: "more-info" }, id).catch(() => undefined); },
  };
  const configured = KEYS.some((k) => str(c[k]));
  if (!configured) {
    return <HStack spacing={8}><Icon name="mdi:solar-power-variant" color="warning" /><Text color="secondary" lineLimit={3}>{s.configure}</Text></HStack>;
  }
  const hours: HourItem[] = hourlyIo.length ? hourlyIo.filter((h) => h.t > now - 3600000)
    : (hourlyF.forecast ?? []).map((f) => ({ t: Date.parse(f.datetime), temp: numOf(f.temperature), condition: f.condition })).filter((h) => Number.isFinite(h.t) && h.t > now - 3600000);
  const fl = readFlows(x);
  const w = ents.weather_entity;
  const cond = w && !isGone(w.state) ? conditionLabel(w.state, lang) : s.solar;
  const batText = fl.soc === undefined ? "–" : `${fmtNumber(fl.soc, lang, 0)}% ${(fl.bat ?? 0) > 20 ? s.charging.toLowerCase() : (fl.bat ?? 0) < -20 ? s.discharging.toLowerCase() : s.standby.toLowerCase()}`;
  const opacity = clamp(Number(c.background_opacity ?? 45), 0, 100) / 100;
  const section = (node: ReactNode) => node;
  return (
    <VStack spacing={12} align="leading" padding={12} background={bg1 as never} backgroundOpacity={0.6 + 0.4 * opacity} cornerRadius={16} borderColor={bg2 as never} borderWidth={1} fillWidth>
      {section(<Weather x={x} hours={hours} />)}
      {x.c.show_clock !== false ? <SunArc x={x} sun={sun} /> : null}
      <Diagram x={x} fl={fl} />
      <Rooms x={x} />
      <ForecastChart x={x} pv={fl.pv} />
      <KwhBars x={x} />
      <Stats x={x} />
      <BatteryBar x={x} fl={fl} />
      <Text size={12} color={`${x.col("color_text_primary")}cc` as never} lineLimit={2}>{s.ticker(cond, fmtPower(fl.pv, lang), batText)}</Text>
    </VStack>
  );
}
