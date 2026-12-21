import { useState } from "react";
import { HStack, Icon, Image, Path, Pressable, Spacer, Text, VStack, ZStack, polylinePath, useAction, useConfig, useEntities, useEntity, useForecast, useLayout, useLocale, useNow, type HassEntity, type HomaticError } from "@homatic/sdk";
import { format, type Ctx } from "./format.ts";
import { columnsFor, convertPressure, convertWind, cssColour, plotPoints } from "./model.ts";
import { strings } from "./strings.ts";
import { clamp, compassPoint, conditionIcon, conditionLabel, convertTemp, fmtNumber, isGone, isObj, numOf, str, type Obj } from "./weather.ts";

const LOCAL_DIR = /^\/local\/[A-Za-z0-9._~/-]+$/;
const arrow = (bearing: number, size: number) => {
  // An arrow pointing where the wind blows to (bearing is where it comes from).
  const rad = ((bearing + 180) * Math.PI) / 180, c = size / 2, L = size * 0.4;
  const at = (a: number, s: number): [number, number] => { const ux = Math.sin(rad), uy = -Math.cos(rad); return [c + ux * a - uy * s, c + uy * a + ux * s]; };
  const r = (p: [number, number]): [number, number] => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];
  return polylinePath([r(at(-L, 0)), r(at(L, 0)), null, r(at(L - size * 0.25, size * 0.22)), r(at(L, 0)), r(at(L - size * 0.25, -size * 0.22))]);
};

type Row = Obj & { t: number };

export default function WeatherChartCard() {
  const cfg = useConfig<Obj>();
  const { language: appLang, uses24h } = useLocale();
  const language = str(cfg.locale) ?? appLang;
  const s = strings(language);
  const layout = useLayout();
  const run = useAction();
  const [failed, setFailed] = useState(false);
  const id = str(cfg.entity);
  const weather = useEntity(id);
  const sun = useEntity("sun.sun");
  const all = useEntities();
  const showSeconds = cfg.show_time === true && cfg.show_time_seconds === true;
  const now = useNow(showSeconds ? 1000 : 60_000);
  const fcCfg = isObj(cfg.forecast) ? cfg.forecast : {};
  const type = fcCfg.type === "hourly" ? "hourly" : "daily";
  const fc = useForecast(id, type);

  if (!id) return <Text color="error">{s.noEntity}</Text>;
  if (Object.keys(weather.attributes).length === 0) return <Text color="error">{s.notAvailable(id)}</Text>;

  const byId = new Map(all.map((e) => [e.entity_id, e]));
  const ent = (key: string): HassEntity | undefined => { const x = str(cfg[key]); const e = x ? byId.get(x) : undefined; return e && !isGone(e.state) ? e : undefined; };
  const w = weather.attributes;
  const units = isObj(cfg.units) ? cfg.units : {};
  const tempUnit = str(w.temperature_unit) ?? "°C";
  const ctx: Ctx = { locale: language, timeZone: undefined, hour12: cfg.use_12hour_format === true ? true : cfg.use_12hour_format === false ? false : !uses24h };
  const hm = (ms: number) => format(ctx.hour12 === false ? "HH:mm" : "h:mm a", ms, ctx);

  const tNum = (key: string, attr: string): number | undefined => { const e = ent(key); return e ? numOf(e.state) : numOf(w[attr]); };
  const temp = tNum("temp", "temperature");
  const tempText = (v: number | undefined) => (v === undefined ? "–" : `${fmtNumber(Math.round(v * 10) / 10, language, 1)}${tempUnit}`);
  const night = sun.state === "below_horizon";

  // --- main ---
  const iconsDir = str(cfg.icons) && LOCAL_DIR.test(str(cfg.icons)!.replace(/\/$/, "")) ? str(cfg.icons)!.replace(/\/$/, "") : undefined;
  const iconSize = clamp(Math.round(numOf(cfg.icons_size) ?? 25), 8, 64);
  const condIcon = (cond: string | undefined, size: number, night2 = false) => {
    if (iconsDir && cond) return <Image path={`${iconsDir}/${night2 && cond === "sunny" ? "clear-night" : cond}.svg`} width={size} height={size} contentMode="fit" />;
    return <Icon name={conditionIcon(cond, night2)} size={clamp(size, 8, 64)} color="accent" />;
  };
  const mainIcon = clamp(iconSize * 2, 16, 64);
  const tempSize0 = clamp(Math.round(numOf(cfg.current_temp_size) ?? 28), 10, 60);
  const timeSize0 = clamp(Math.round(numOf(cfg.time_size) ?? 26), 10, 60);
  const timeText = format(ctx.hour12 === false ? (showSeconds ? "HH:mm:ss" : "HH:mm") : (showSeconds ? "h:mm:ss a" : "h:mm a"), now, ctx);
  const headNeed = (cfg.show_temperature === false ? 0 : 0.62 * tempText(temp).length * tempSize0) + (cfg.show_time === true ? 0.62 * timeText.length * timeSize0 : 0);
  const headFit = headNeed > 0 ? Math.min(1, (layout.width - mainIcon - 32) / headNeed) : 1;
  const tempSize = Math.max(10, Math.floor(tempSize0 * headFit)), timeSize = Math.max(10, Math.floor(timeSize0 * headFit));
  const main = cfg.show_main === false ? null : (
    <HStack spacing={8} align="center" fillWidth>
      {condIcon(weather.state, mainIcon, night)}
      <VStack spacing={0} align="leading">
        {cfg.show_temperature === false ? null : <Text size={tempSize} weight="semibold" lineLimit={1}>{tempText(temp)}</Text>}
        {cfg.show_current_condition === false ? null : <Text size={13} color="secondary" lineLimit={1}>{conditionLabel(weather.state, language)}</Text>}
      </VStack>
      <Spacer />
      {cfg.show_time === true ? (
        <VStack spacing={0} align="trailing">
          <Text size={timeSize} weight="semibold" monospacedDigit lineLimit={1}>{timeText}</Text>
          {cfg.show_day === true || cfg.show_date === true ? <Text size={clamp(Math.round(numOf(cfg.day_date_size) ?? 15), 8, 40)} color="secondary" lineLimit={1}>{[cfg.show_day === true ? format("EEEE", now, ctx) : undefined, cfg.show_date === true ? format("d MMM yyyy", now, ctx) : undefined].filter(Boolean).join(", ")}</Text> : null}
        </VStack>
      ) : null}
    </HStack>
  );

  // --- attributes ---
  interface Item { key: string; icon: string; text: string; wide?: boolean }
  const items: Item[] = [];
  const add = (key: string, icon: string, text: string | undefined, wide = false) => { if (text !== undefined) items.push({ key, icon, text, wide }); };
  if (cfg.show_sun !== false) {
    const r = Date.parse(String(sun.attributes.next_rising ?? "")), st = Date.parse(String(sun.attributes.next_setting ?? ""));
    const ev = [Number.isFinite(r) ? { t: r, up: true } : null, Number.isFinite(st) ? { t: st, up: false } : null].filter((x): x is { t: number; up: boolean } => !!x).sort((a, b) => a.t - b.t);
    ev.forEach((e) => add(e.up ? "sunrise" : "sunset", e.up ? "mdi:weather-sunset-up" : "mdi:weather-sunset-down", hm(e.t)));
  }
  if (cfg.show_humidity !== false) { const v = tNum("humid", "humidity"); add("humidity", "mdi:water-percent", v === undefined ? undefined : `${fmtNumber(v, language, 0)}%`); }
  if (cfg.show_pressure !== false) {
    const e = ent("press"); const raw = e ? numOf(e.state) : numOf(w.pressure);
    if (raw !== undefined) { const c = convertPressure(raw, e ? str(e.attributes.unit_of_measurement) : str(w.pressure_unit), str(units.pressure)); add("pressure", "mdi:gauge", `${fmtNumber(c.value, language, c.unit === "inHg" ? 2 : c.unit === "mmHg" ? 1 : 0, c.unit === "inHg" ? 2 : 0)} ${c.unit ?? ""}`.trim()); }
  }
  if (cfg.show_wind_direction !== false) { const v = tNum("winddir", "wind_bearing"); add("wind_dir", "mdi:compass-outline", v === undefined ? undefined : `${compassPoint(v, language)} ${fmtNumber(Math.round(v), language, 0)}°`); }
  const windText = (key: string, attr: string) => {
    const e = ent(key); const raw = e ? numOf(e.state) : numOf(w[attr]);
    if (raw === undefined) return undefined;
    const c = convertWind(raw, e ? str(e.attributes.unit_of_measurement) : str(w.wind_speed_unit), str(units.speed));
    return `${fmtNumber(c.value, language, c.unit === "Bft" ? 0 : 1)} ${c.unit ?? ""}`.trim();
  };
  if (cfg.show_wind_speed !== false) add("wind_speed", "mdi:weather-windy", windText("windspeed", "wind_speed"));
  if (cfg.show_feels_like === true) { const v = tNum("feels_like", "apparent_temperature"); add("feels", "mdi:thermometer", v === undefined ? undefined : tempText(v)); }
  if (cfg.show_dew_point === true) { const v = tNum("dew_point", "dew_point"); add("dew", "mdi:thermometer-water", v === undefined ? undefined : tempText(v)); }
  if (cfg.show_wind_gust_speed === true) add("gust", "mdi:weather-windy-variant", windText("wind_gust_speed", "wind_gust_speed"));
  if (cfg.show_visibility === true) {
    const e = ent("visibility"); const v = e ? numOf(e.state) : numOf(w.visibility);
    add("visibility", "mdi:eye", v === undefined ? undefined : `${fmtNumber(v, language, 1)} ${(e ? str(e.attributes.unit_of_measurement) : str(w.visibility_unit)) ?? ""}`.trim());
  }
  const uvE = ent("uv");
  if (uvE) add("uv", "mdi:weather-sunny-alert", `${fmtNumber(numOf(uvE.state) ?? 0, language, 1)}`);
  if (cfg.show_description === true) { const d = ent("description"); add("desc", "mdi:text", d ? d.state : str(w.description), true); }
  if (cfg.show_last_changed === true) {
    const lc = Date.parse(weather.last_changed);
    if (Number.isFinite(lc)) {
      const min = Math.max(0, Math.round((now - lc) / 60000));
      add("changed", "mdi:update", min < 1 ? s.justNow : min < 60 ? s.minAgo(min) : min < 1440 ? s.hourAgo(Math.round(min / 60)) : s.dayAgo(Math.round(min / 1440)), true);
    }
  }
  const perRow = layout.width < 300 ? 2 : 3;
  const attrs = cfg.show_attributes === false ? null : (
    <VStack spacing={4} fillWidth>
      {(() => {
        const rows: Item[][] = []; let cur: Item[] = [];
        for (const it of items) { if (it.wide) { if (cur.length) rows.push(cur), cur = []; rows.push([it]); } else { cur.push(it); if (cur.length === perRow) rows.push(cur), cur = []; } }
        if (cur.length) rows.push(cur);
        return rows.map((r, i) => (
          <HStack key={i} spacing={10} align="center" fillWidth>
            {r.map((it) => (
              <HStack key={it.key} spacing={4} align="center">
                <Icon name={it.icon} size={16} color="secondary" />
                <Text size={13} lineLimit={it.wide ? 2 : 1}>{it.text}</Text>
              </HStack>
            ))}
            <Spacer />
          </HStack>
        ));
      })()}
    </VStack>
  );

  // --- forecast chart ---
  const W = Math.max(120, Math.round(layout.width - 16));
  const rowsAll: Row[] = (fc.forecast ?? []).map((x) => ({ ...(x as unknown as Obj), t: Date.parse(x.datetime) })).filter((x) => Number.isFinite(x.t)) as Row[];
  const rowsShown = cfg.autoscroll === true || type === "hourly" ? rowsAll.filter((x) => x.t > now - (type === "hourly" ? 3600_000 : 86_400_000)) : rowsAll;
  const n = columnsFor(W, fcCfg.number_of_forecasts, rowsShown.length);
  const data = rowsShown.slice(0, n);
  let chart;
  if (fc.error || (!fc.loading && data.length === 0)) chart = <Text size={12} color="secondary">{s.noForecast}</Text>;
  else if (data.length === 0) chart = <Text size={12} color="secondary">{s.loading}</Text>;
  else {
    const colW = W / data.length;
    const fs = clamp(Math.round(numOf(fcCfg.labels_font_size) ?? 11), 8, 20);
    const round = fcCfg.round_temp === true;
    const c1 = cssColour(fcCfg.temperature1_color) ?? "#ff9800", c2 = cssColour(fcCfg.temperature2_color) ?? "#44739e", cp = cssColour(fcCfg.precipitation_color) ?? "#84d1fd";
    const textCol = cssColour(fcCfg.chart_text_color), dtCol = cssColour(fcCfg.chart_datetime_color);
    const hi = data.map((x) => numOf(x.temperature)), lo = type === "daily" ? data.map((x) => numOf(x.templow)) : data.map(() => undefined);
    const nums = [...hi, ...lo].filter((v): v is number => v !== undefined);
    const lo0 = Math.min(...nums), hi0 = Math.max(...nums);
    const showIcons = fcCfg.condition_icons !== false;
    const wind = fcCfg.show_wind_forecast !== false && data.some((x) => numOf(x.wind_speed) !== undefined);
    const plotH = clamp(Math.round((numOf(fcCfg.chart_height) ?? 180) * 0.6), 70, 320);
    const pHi = plotPoints(hi, colW, plotH, lo0, hi0, fs + 8), pLo = plotPoints(lo, colW, plotH, lo0, hi0, fs + 8);
    const vb = `0 0 ${Math.round(W)} ${plotH}`;
    const base = { viewBox: vb, width: Math.round(W), height: plotH } as const;
    const smooth = true;
    const tl = (v: number | undefined) => (v === undefined ? "" : `${fmtNumber(round ? Math.round(v) : Math.round(v * 10) / 10, language, round ? 0 : 1)}°`);
    const dots = (pts: ([number, number] | null)[]) => pts.filter((p): p is [number, number] => !!p).map(([x, y]) => `M${x - 2.5} ${y}A2.5 2.5 0 1 1 ${x + 2.5} ${y}A2.5 2.5 0 1 1 ${x - 2.5} ${y}Z`).join("");
    const isStyle2 = fcCfg.style === "style2";
    const area = (pts: ([number, number] | null)[]) => { const p = pts.filter((q): q is [number, number] => !!q); return p.length < 2 ? "" : `${polylinePath(p, { smooth })}L${p[p.length - 1]![0]} ${plotH}L${p[0]![0]} ${plotH}Z`; };
    // Precipitation.
    const byProb = fcCfg.precipitation_type === "probability";
    const precVals = data.map((x) => (byProb ? numOf(x.precipitation_probability) : numOf(x.precipitation)));
    const maxPrec = Math.max(byProb ? 100 : 0.0001, ...precVals.map((v) => v ?? 0));
    const precUnit = str(w.precipitation_unit) ?? "mm";
    const barW = Math.max(2, Math.round(colW * 0.7 * (clamp(numOf(fcCfg.precip_bar_size) ?? 100, 1, 100) / 100)));
    const precLabel = (i: number) => {
      const v = precVals[i]; if (v === undefined || v <= 0) return " ";
      if (byProb) return `${Math.round(v)}%`;
      const p = fcCfg.show_probability === true ? numOf(data[i]!.precipitation_probability) : undefined;
      return `${fmtNumber(v, language, v < 10 ? 1 : 0)}${p !== undefined ? ` ${Math.round(p)}%` : ""}`;
    };
    const showPrec = precVals.some((v) => (v ?? 0) > 0);
    const lblStyle = { size: fs, lineLimit: 1 as const, alignment: "center" as const, width: Math.floor(colW) };
    const dtLabel = (x: Row) => (type === "daily" ? format("EEE", x.t, ctx) : format(ctx.hour12 === false ? "HH" : "h a", x.t, ctx));
    chart = (
      <VStack spacing={2} fillWidth>
        <HStack spacing={0}>{data.map((x) => <Text key={x.t} {...lblStyle} color={(dtCol ?? "secondary") as never}>{dtLabel(x)}</Text>)}</HStack>
        {showIcons ? <HStack spacing={0}>{data.map((x) => <VStack key={x.t} width={Math.floor(colW)} align="center">{condIcon(str(x.condition), iconSize)}</VStack>)}</HStack> : null}
        <ZStack align="topLeading" width={Math.round(W)} height={plotH}>
          {isStyle2 ? <Path d={area(pHi)} fill={c1} opacity={0.18} {...base} /> : null}
          <Path d={polylinePath(pHi, { smooth })} stroke={c1} strokeWidth={2.5} lineCap="round" lineJoin="round" {...base} />
          {pLo.some(Boolean) ? <Path d={polylinePath(pLo, { smooth })} stroke={c2} strokeWidth={2.5} lineCap="round" lineJoin="round" {...base} /> : null}
          <Path d={dots(pHi)} fill={c1} {...base} />
          {pLo.some(Boolean) ? <Path d={dots(pLo)} fill={c2} {...base} /> : null}
          {pHi.map((p, i) => (p ? <Text key={`h${i}`} {...lblStyle} color={(textCol ?? "primary") as never} offsetX={Math.round(p[0] - colW / 2)} offsetY={Math.round(p[1] - fs - 8)}>{tl(hi[i])}</Text> : null))}
          {pLo.map((p, i) => (p ? <Text key={`l${i}`} {...lblStyle} color={(textCol ?? "secondary") as never} offsetX={Math.round(p[0] - colW / 2)} offsetY={Math.round(p[1] + 5)}>{tl(lo[i])}</Text> : null))}
        </ZStack>
        {showPrec ? (
          <HStack spacing={0} align="bottom">
            {data.map((x, i) => {
              const v = precVals[i] ?? 0;
              return (
                <VStack key={x.t} spacing={1} align="center" width={Math.floor(colW)} height={46}>
                  <Spacer />
                  <Text {...lblStyle} size={Math.max(8, fs - 1)} color={(textCol ?? "accent") as never}>{precLabel(i)}</Text>
                  <VStack width={barW} height={Math.max(v > 0 ? 2 : 0, Math.round((v / maxPrec) * 26))} background={cp as never} backgroundOpacity={1} cornerRadius={2} />
                </VStack>
              );
            })}
          </HStack>
        ) : null}
        {wind ? (
          <HStack spacing={0}>
            {data.map((x) => {
              const sp = numOf(x.wind_speed), br = numOf(x.wind_bearing);
              const c = sp === undefined ? undefined : convertWind(sp, str(w.wind_speed_unit), str(units.speed));
              return (
                <VStack key={x.t} spacing={1} align="center" width={Math.floor(colW)}>
                  {br !== undefined ? <Path d={arrow(br, 14)} viewBox="0 0 14 14" stroke="secondary" strokeWidth={1.3} lineCap="round" lineJoin="round" width={14} height={14} /> : <Text size={10}>{" "}</Text>}
                  <Text {...lblStyle} size={Math.max(8, fs - 2)} color={(textCol ?? "secondary") as never}>{c ? fmtNumber(c.value, language, c.unit === "Bft" ? 0 : 0) : " "}</Text>
                </VStack>
              );
            })}
          </HStack>
        ) : null}
      </VStack>
    );
  }
  void tempUnit; void convertTemp;

  const onTap = () => {
    setFailed(false);
    void run({ action: "more-info" }, id).catch((_e: HomaticError) => setFailed(true));
  };
  return (
    <Pressable onPress={onTap}>
      <VStack spacing={8} align="leading" fillWidth>
        {str(cfg.title) ? <Text style="headline" lineLimit={1}>{str(cfg.title)}</Text> : null}
        {main}
        {attrs}
        {chart}
        {failed ? <Text size={12} color="error">{s.failed}</Text> : null}
      </VStack>
    </Pressable>
  );
}
