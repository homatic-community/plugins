import { useState } from "react";
import { Chart, HStack, Icon, Pressable, ScrollView, Spacer, Text, VStack, useAction, useConfig, useEntity, useForecast, useHistory, useLayout, useLocale, useNow } from "@homatic/sdk";
import type { HassEntity, HistoryPoint } from "@homatic/sdk";
import { colourOf } from "./colors.ts";
import { bucketMeans, cloudRatio, counterIncrements, dailyRange, dayStart, liveCondition, nextView, sensorOf, toMs, viewOf, type View } from "./model.ts";
import { strings } from "./strings.ts";
import { compassPoint, conditionColor, conditionIcon, conditionLabel, fmtNumber, isObj, numOf, str, type Obj } from "./weather.ts";

const KEYS = ["temperature", "pressure", "humidity", "dew_point", "apparent_temperature", "precipitation", "precipitation_rate", "wind_speed", "gust_speed", "wind_direction", "illuminance", "uv_index"] as const;
const DAY = 86_400_000;

export default function Card() {
  const c = useConfig<Obj>();
  const { language, uses24h } = useLocale();
  const { width } = useLayout();
  const s = strings(language);
  const now = useNow(60_000);
  const run = useAction();
  const sun = useEntity("sun.sun");
  const weatherId = str(c.weather_entity);
  const showStation = c.show_station !== false, showForecast = c.show_forecast !== false && !!weatherId;
  const [view, setView] = useState<View>(viewOf(isObj(c.forecast) ? c.forecast.type : undefined));
  const [error, setError] = useState(false);
  const weather = useEntity(weatherId);
  const sensors: Record<string, HassEntity> = {};
  const ids = Object.fromEntries(KEYS.map((k) => [k, sensorOf(c, k)]));
  // One hook call per sensor key keeps the order fixed.
  const e0 = useEntity(ids.temperature), e1 = useEntity(ids.pressure), e2 = useEntity(ids.humidity), e3 = useEntity(ids.dew_point), e4 = useEntity(ids.apparent_temperature), e5 = useEntity(ids.precipitation),
    e6 = useEntity(ids.precipitation_rate), e7 = useEntity(ids.wind_speed), e8 = useEntity(ids.gust_speed), e9 = useEntity(ids.wind_direction), e10 = useEntity(ids.illuminance), e11 = useEntity(ids.uv_index);
  [e0, e1, e2, e3, e4, e5, e6, e7, e8, e9, e10, e11].forEach((e, i) => { if (ids[KEYS[i]!]) sensors[KEYS[i]!] = e; });
  const days = Math.max(1, Math.min(14, Math.round(numOf(c.days) ?? 7)));
  const fcDays = Math.max(1, Math.min(14, Math.round(numOf(c.forecast_days) ?? 7)));
  const hourly = view !== "daily";
  const hours = hourly ? 48 : days * 24;
  const histIds = showStation ? [ids.temperature, ids.precipitation].filter((x): x is string => !!x) : [];
  const history = useHistory(histIds.length ? histIds : undefined, { hours, maxPoints: hourly ? 300 : 500 });
  const forecast = useForecast(showForecast ? weatherId : undefined, hourly ? "hourly" : "daily");

  const val = (k: string): number | undefined => { const e = sensors[k]; return e && !["unavailable", "unknown"].includes(e.state) ? numOf(e.state) : undefined; };
  const wa = weather.attributes as Record<string, unknown>;
  const wnum = (k: string) => numOf(wa[k]);
  const temp = val("temperature") ?? wnum("temperature");
  const night = sun.state === "below_horizon";
  const wind = val("wind_speed") ?? wnum("wind_speed");
  const windUnit = str(sensors.wind_speed?.attributes.unit_of_measurement) ?? str(wa.wind_speed_unit) ?? "km/h";
  const gust = val("gust_speed") ?? wnum("wind_gust_speed");
  const humidity = val("humidity") ?? wnum("humidity");
  const dew = val("dew_point") ?? wnum("dew_point");
  const pressure = val("pressure") ?? wnum("pressure");
  const uv = val("uv_index") ?? wnum("uv_index");
  const rate = val("precipitation_rate") ?? (val("precipitation") !== undefined ? undefined : undefined);
  const lux = val("illuminance");
  const cloud = cloudRatio(lux, str(sensors.illuminance?.attributes.unit_of_measurement));
  const station = Object.keys(sensors).length > 0;
  const condition = station
    ? liveCondition({ temp, rainRate: rate, windMs: wind !== undefined ? toMs(wind, windUnit) : undefined, gustMs: gust !== undefined ? toMs(gust, windUnit) : undefined, humidity, dew }, cloud, night, isObj(c.condition_mapping) ? c.condition_mapping : {})
    : weather.state;
  const tempUnit = str(sensors.temperature?.attributes.unit_of_measurement) ?? str(wa.temperature_unit) ?? "°C";
  const tz = str(c.time_zone);
  const fmtTime = (t: number, o: Intl.DateTimeFormatOptions) => { try { return new Date(t).toLocaleString(language, { ...o, timeZone: tz && tz !== "server" ? tz : undefined }); } catch { return new Date(t).toLocaleString(language, o); } };

  if (!station && !weatherId) return <Text color="error">{s.noSource}</Text>;
  if (str(c.weather_entity) && weather.state === "unavailable" && !station) return <Text color="error">{s.gone(weatherId!)}</Text>;

  // Chart series.
  const th = history.data?.[ids.temperature ?? ""] ?? [];
  const ph = history.data?.[ids.precipitation ?? ""] ?? [];
  const fc = forecast.forecast ?? [];
  const hi = colourOf(isObj(c.forecast) ? c.forecast.temperature1_color : undefined) ?? "#ff9800";
  const lo = colourOf(isObj(c.forecast) ? c.forecast.temperature2_color : undefined) ?? "#44739e";
  const rainC = colourOf(isObj(c.forecast) ? c.forecast.precipitation_color : undefined) ?? "#84d1fd";
  const t0 = view === "today" ? dayStart(now) : undefined;
  const clip = <T extends { t: number }>(x: T[]) => (t0 === undefined ? x : x.filter((p) => p.t >= t0 && p.t < t0 + DAY));
  const tempSeries: { name: string; color: string; x: number[]; y: (number | null)[] }[] = [];
  const rainSeries: { name: string; color: string; kind: "bar"; x: number[]; y: (number | null)[] }[] = [];
  if (!hourly) {
    const range = dailyRange(th);
    if (range.length) {
      tempSeries.push({ name: s.stationHigh, color: hi, x: range.map((r) => r.day + DAY / 2), y: range.map((r) => r.max) });
      tempSeries.push({ name: s.stationLow, color: lo, x: range.map((r) => r.day + DAY / 2), y: range.map((r) => r.min) });
    }
    const fcs = fc.map((f) => ({ t: Date.parse(f.datetime), f })).filter((x) => Number.isFinite(x.t)).slice(0, fcDays);
    if (fcs.length) {
      tempSeries.push({ name: s.forecastHigh, color: `${hi}88`, x: fcs.map((x) => x.t), y: fcs.map((x) => numOf(x.f.temperature) ?? null) });
      tempSeries.push({ name: s.forecastLow, color: `${lo}88`, x: fcs.map((x) => x.t), y: fcs.map((x) => numOf(x.f.templow) ?? null) });
      rainSeries.push({ name: s.forecast, color: `${rainC}88`, kind: "bar", x: fcs.map((x) => x.t), y: fcs.map((x) => numOf(x.f.precipitation) ?? 0) });
    }
    const inc = counterIncrements(ph, "day");
    if (inc.length) rainSeries.unshift({ name: s.station, color: rainC, kind: "bar", x: inc.map(([d]) => d + DAY / 2), y: inc.map(([, v]) => Math.round(v * 10) / 10) });
  } else {
    const means = bucketMeans(clip(th), "hour");
    if (means.length) tempSeries.push({ name: s.station, color: hi, x: means.map(([t]) => t), y: means.map(([, v]) => v) });
    const fcs = clip(fc.map((f) => ({ t: Date.parse(f.datetime), f })).filter((x) => Number.isFinite(x.t))).slice(0, view === "today" ? 24 : 36);
    if (fcs.length) {
      tempSeries.push({ name: s.forecast, color: `${hi}88`, x: fcs.map((x) => x.t), y: fcs.map((x) => numOf(x.f.temperature) ?? null) });
      rainSeries.push({ name: s.forecast, color: `${rainC}88`, kind: "bar", x: fcs.map((x) => x.t), y: fcs.map((x) => numOf(x.f.precipitation) ?? 0) });
    }
    const inc = counterIncrements(clip(ph), "hour");
    if (inc.length) rainSeries.unshift({ name: s.station, color: rainC, kind: "bar", x: inc.map(([d]) => d), y: inc.map(([, v]) => Math.round(v * 10) / 10) });
  }
  const chartH = Math.max(80, Math.min(300, numOf(isObj(c.forecast) ? c.forecast.chart_height : undefined) ?? 150));
  const roundT = !(isObj(c.forecast) && c.forecast.round_temp === false);
  const t = (v: number | undefined) => (v === undefined ? "–" : `${fmtNumber(roundT ? Math.round(v) : v, language, roundT ? 0 : 1)}°`);

  // Live panel and attribute row.
  const attr = (key: string, show: boolean | undefined, optIn: boolean, icon: string, text: string | undefined) => (text !== undefined && (optIn ? show === true : show !== false) ? { icon, text } : undefined);
  const rows = [
    attr("pressure", c.show_pressure as boolean | undefined, false, "mdi:gauge", pressure !== undefined ? `${fmtNumber(pressure, language, 0)} ${str(sensors.pressure?.attributes.unit_of_measurement) ?? str(wa.pressure_unit) ?? "hPa"}` : undefined),
    attr("humidity", c.show_humidity as boolean | undefined, true, "mdi:water-percent", humidity !== undefined ? `${fmtNumber(humidity, language, 0)} %` : undefined),
    attr("dew_point", c.show_dew_point as boolean | undefined, true, "mdi:thermometer-water", dew !== undefined ? t(dew) : undefined),
    attr("uv_index", c.show_uv_index as boolean | undefined, false, "mdi:weather-sunny-alert", uv !== undefined ? fmtNumber(uv, language, 1) : undefined),
    attr("illuminance", c.show_illuminance as boolean | undefined, true, "mdi:brightness-5", lux !== undefined ? `${fmtNumber(lux, language, 0)} ${str(sensors.illuminance?.attributes.unit_of_measurement) ?? "lx"}` : undefined),
    attr("precipitation", c.show_precipitation as boolean | undefined, false, "mdi:weather-rainy", rate !== undefined ? `${fmtNumber(rate, language, 1)} mm/h` : undefined),
    attr("wind_direction", c.show_wind_direction as boolean | undefined, false, "mdi:compass-outline", (val("wind_direction") ?? wnum("wind_bearing")) !== undefined ? compassPoint((val("wind_direction") ?? wnum("wind_bearing"))!, language) : undefined),
    attr("wind_speed", c.show_wind_speed as boolean | undefined, false, "mdi:weather-windy", wind !== undefined ? `${fmtNumber(wind, language, 0)} ${windUnit}` : undefined),
    attr("wind_gust_speed", c.show_wind_gust_speed as boolean | undefined, true, "mdi:weather-windy-variant", gust !== undefined ? `${fmtNumber(gust, language, 0)} ${windUnit}` : undefined),
    attr("sun", c.show_sun as boolean | undefined, true, "mdi:weather-sunset", sun.attributes.next_rising && sun.attributes.next_setting ? `${fmtTime(Date.parse(String(sun.attributes.next_rising)), { hour: "2-digit", minute: "2-digit", hour12: !uses24h || c.use_12hour_format === true })} / ${fmtTime(Date.parse(String(sun.attributes.next_setting)), { hour: "2-digit", minute: "2-digit", hour12: !uses24h || c.use_12hour_format === true })}` : undefined),
  ].filter((x): x is { icon: string; text: string } => !!x);
  const showAttrs = c.show_attributes === true && rows.length > 0;
  const perRow = width < 400 ? 2 : 3;
  const attrRows: (typeof rows)[] = [];
  for (let i = 0; i < rows.length; i += perRow) attrRows.push(rows.slice(i, i + perRow));

  const act = (a: unknown, which: string) => { setError(false); if (isObj(a)) run(a, str(isObj(a) ? a.entity : undefined) ?? ids.temperature).catch(() => setError(true)); void which; };
  const fcItems = fc.slice(0, hourly ? 6 : Math.min(fcDays, 7));
  const toggleOn = !(isObj(c.forecast) && c.forecast.show_mode_toggle === false);

  return (
    <Pressable onPress={() => act(c.tap_action, "tap")} onLongPress={isObj(c.hold_action) ? () => act(c.hold_action, "hold") : undefined} onDoubleTap={isObj(c.double_tap_action) ? () => act(c.double_tap_action, "double") : undefined} accessibilityLabel={str(c.title) ?? s.title}>
      <VStack spacing={10} align="leading">
        {str(c.title) ? <Text style="headline">{str(c.title)}</Text> : null}
        {c.show_main === true ? (
          <HStack spacing={10}>
            <Icon name={conditionIcon(condition, night)} size={46} color={conditionColor(condition, night)} />
            <VStack spacing={0} align="leading">
              {c.show_temperature !== false ? <Text size={34} weight="medium" monospacedDigit>{`${temp !== undefined ? fmtNumber(temp, language, 1) : "–"}${tempUnit}`}</Text> : null}
              {c.show_current_condition === true ? <Text size={14} color="secondary">{conditionLabel(condition, language)}</Text> : null}
              {c.show_apparent_temperature === true && val("apparent_temperature") !== undefined ? <Text size={12} color="secondary">{`${s.feelsLike} ${t(val("apparent_temperature"))}`}</Text> : null}
            </VStack>
            <Spacer />
            <VStack spacing={0} align="trailing">
              {c.show_time === true ? <Text size={24} weight="medium" monospacedDigit>{fmtTime(now, { hour: "2-digit", minute: "2-digit", second: c.show_time_seconds === true ? "2-digit" : undefined, hour12: c.use_12hour_format === true || !uses24h })}</Text> : null}
              {c.show_day === true ? <Text size={13} color="secondary">{fmtTime(now, { weekday: "long" })}</Text> : null}
              {c.show_date === true ? <Text size={13} color="secondary">{fmtTime(now, { day: "numeric", month: "short" })}</Text> : null}
            </VStack>
          </HStack>
        ) : null}
        {showAttrs ? <VStack spacing={4} align="leading">{attrRows.map((r, i) => <HStack key={i} spacing={14}>{r.map((a) => <HStack key={a.icon} spacing={4}><Icon name={a.icon} size={16} color="secondary" /><Text size={13} lineLimit={1}>{a.text}</Text></HStack>)}</HStack>)}</VStack> : null}
        {tempSeries.length || rainSeries.length ? (
          <VStack spacing={4} align="leading">
            <HStack>
              <Text size={12} color="secondary">{view === "daily" ? s.daily : view === "today" ? s.today : s.hourly}</Text>
              <Spacer />
              {toggleOn ? <Pressable onPress={() => setView(nextView(view))} accessibilityLabel={s.switchView} padding={4} background="off" backgroundOpacity={0.2} cornerRadius={8}><Icon name="mdi:chart-line" size={16} color="secondary" /></Pressable> : null}
            </HStack>
            {tempSeries.length ? <Chart kind="line" smooth axes="both" height={chartH} fillWidth lineWidth={2} xKind="time" series={tempSeries.map((x) => ({ name: x.name, color: x.color as never, x: x.x, y: x.y }))} accessibilityLabel={s.temperature} /> : null}
            {rainSeries.length ? <Chart kind="bar" axes="y" height={64} fillWidth xKind="time" series={rainSeries.map((x) => ({ name: x.name, color: x.color as never, kind: "bar" as const, x: x.x, y: x.y }))} accessibilityLabel={s.precipitation} /> : null}
          </VStack>
        ) : null}
        {showForecast && fcItems.length && forecast.forecast ? (
          <ScrollView axis="horizontal" spacing={10} showsIndicators={false}>
            {fcItems.map((f, i) => {
              const cond = typeof f.condition === "string" ? f.condition : undefined;
              const d = Date.parse(f.datetime);
              return (
                <VStack key={i} spacing={2} align="center" width={56}>
                  <Text size={11} color="secondary">{fmtTime(d, hourly ? { hour: "2-digit", minute: "2-digit", hour12: !uses24h } : { weekday: "short" })}</Text>
                  <Icon name={conditionIcon(cond)} size={24} color={conditionColor(cond)} />
                  <Text size={12} weight="medium">{t(numOf(f.temperature))}</Text>
                  {f.templow !== undefined ? <Text size={11} color="secondary">{t(numOf(f.templow))}</Text> : null}
                </VStack>
              );
            })}
          </ScrollView>
        ) : null}
        {showStation && !station && !showForecast ? <Text size={12} color="secondary">{s.noStation}</Text> : null}
        {history.error && histIds.length ? <Text size={12} color="secondary">{s.noHistory}</Text> : null}
        {error ? <Text style="caption" color="error">{s.failed}</Text> : null}
      </VStack>
    </Pressable>
  );
}
