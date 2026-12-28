import { HStack, Icon, Path, Pressable, Spacer, Text, VStack, ZStack, useAction, useConfig, useEntity, useLayout, useLocale } from "@homatic/sdk";
import { useState } from "react";
import { MOON_ICON, PHASE_ICON, TIME_ICON, arcPathOf, daylightMinutes, fmtDuration, isObj, numOf, phaseOf, str, sunOnArc, thresholdsOf, type Obj } from "./model.ts";
import { strings } from "./strings.ts";
import { conditionColor, conditionIcon, conditionLabel, fmtNumber } from "./weather.ts";

const DEFAULT_TIMES = ["next_rising", "next_setting"];

export default function Card() {
  const c = useConfig<Obj>();
  const { language, uses24h } = useLocale();
  const { width } = useLayout();
  const s = strings(str(c.language), language);
  const run = useAction();
  const sun = useEntity(str(c.entity));
  const moon = useEntity(str(c.moon_entity));
  const weather = useEntity(str(c.weather_entity));
  const tempE = useEntity(str(c.temp_entity));
  const solar = useEntity(str(c.solar_entity));
  const [error, setError] = useState(false);
  if (!str(c.entity)) return <Text color="error">{s.noEntity}</Text>;
  if (sun.state === "unavailable" && !Object.keys(sun.attributes).length) return <Text color="error">{s.gone(str(c.entity)!)}</Text>;

  const a = sun.attributes as Record<string, unknown>;
  const elevation = numOf(a.elevation) ?? (sun.state === "below_horizon" ? -10 : 30);
  const azimuth = numOf(a.azimuth) ?? 180;
  const south = c.hemisphere === "south";
  const phase = phaseOf(elevation, azimuth, thresholdsOf(c), south);
  const below = sun.state === "below_horizon" || elevation < 0;
  const hour12 = c.use_12h_format === true || (!uses24h && c.use_12h_format !== false);
  const time = (iso: unknown) => { const t = typeof iso === "string" ? Date.parse(iso) : NaN; return Number.isFinite(t) ? new Date(t).toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit", hour12 }) : "–"; };
  const view = c.view_mode === "calculated" || c.view_mode === "arc" || c.view_mode === "dome" ? c.view_mode : "classic";
  const moonState = str(moon.state) && moon.state !== "unavailable" ? moon.state : undefined;
  const moonIcon = moonState ? MOON_ICON[moonState] ?? "mdi:moon-waxing-crescent" : "mdi:moon-waxing-crescent";
  const moonText = moonState ? s.moon[moonState] ?? moonState : undefined;
  const hideMoonOnDay = c.hide_moon_phase_on_day === true && !below;
  const wTemp = str(c.temp_entity) ? numOf(tempE.state) : numOf(weather.attributes.temperature);
  const dec = (v: number, d: unknown) => (numOf(d) !== undefined ? fmtNumber(v, language, numOf(d)!, numOf(d)!) : fmtNumber(v, language, 2));
  const wCondition = str(c.weather_entity) && weather.state !== "unavailable" ? weather.state : undefined;
  const solarW = str(c.solar_entity) ? numOf(solar.state) : undefined;

  // The picture.
  const W = Math.floor(width);
  const position = str(c.time_position) ?? "below";
  const imgW = position === "right" ? Math.floor(W * 0.52) : W;
  const sunSize = Math.max(16, Math.min(96, numOf(c.sun_size) ?? 50));
  const H = view === "classic" ? 110 : 132;
  const arcW = imgW - 24, arcH = H - 30;
  const p = sunOnArc(azimuth, below ? 0 : elevation, arcW, arcH, south);
  const bodyIcon = below ? moonIcon : "mdi:white-balance-sunny";
  const body = (x: number, y: number) => <Icon name={bodyIcon} size={sunSize > 56 ? 56 : sunSize} color={(below ? "#cfd8dc" : "#ffc107") as never} offsetX={x} offsetY={y} />;
  const half = Math.min(sunSize, 56) / 2;
  const showArcBody = !below || c.show_night_arc === true;
  const picture = c.show_image === false ? null : (
    <ZStack align="topLeading" width={imgW} height={H}>
      {view === "classic" ? (
        <Icon name={below ? moonIcon : PHASE_ICON[phase]} size={64} color={(below ? "#cfd8dc" : phase === "dawn" || phase === "dusk" ? "#ff9800" : "#ffc107") as never} offsetX={imgW / 2 - 32} offsetY={14} />
      ) : (
        <>
          <Path d={`M0 ${arcH + 1}L${arcW} ${arcH + 1}`} viewBox={`0 0 ${arcW} ${arcH + 2}`} width={arcW} height={arcH + 2} stroke="secondary" strokeWidth={1} opacity={0.5} offsetX={12} offsetY={12} />
          {view !== "calculated" ? <Path d={arcPathOf(arcW, arcH)} viewBox={`0 0 ${arcW} ${arcH + 2}`} width={arcW} height={arcH + 2} stroke="secondary" strokeWidth={1.5} dash={[3, 5]} opacity={0.6} offsetX={12} offsetY={12} /> : null}
          {view === "dome" ? <>
            <Text size={11} color="secondary" offsetX={14} offsetY={H - 18}>{s.compass[1]}</Text>
            <Text size={11} color="secondary" offsetX={imgW / 2 - 4} offsetY={H - 18}>{s.compass[2]}</Text>
            <Text size={11} color="secondary" offsetX={imgW - 26} offsetY={H - 18}>{s.compass[3]}</Text>
          </> : null}
          {view === "calculated" ? body(imgW / 2 - half, 12 + Math.max(0, (arcH - (Math.max(0, Math.min(60, below ? 0 : elevation)) / 60) * arcH)) - half + 6) : showArcBody ? body(12 + p.x - half, 12 + p.y - half) : null}
          {below && !showArcBody ? body(imgW / 2 - half, 24) : null}
        </>
      )}
      {c.show_weather_badge !== false && wCondition ? (
        <HStack spacing={3} offsetX={6} offsetY={4}><Icon name={conditionIcon(wCondition, below)} size={18} color={conditionColor(wCondition, below)} />{wTemp !== undefined ? <Text size={12} weight="medium">{`${dec(wTemp, c.temperature_decimals)}°`}</Text> : null}</HStack>
      ) : null}
      {c.show_solar_badge !== false && solarW !== undefined ? (
        <HStack spacing={3} offsetX={imgW - 80} offsetY={4}><Icon name="mdi:solar-power" size={16} color="#ffc107" /><Text size={12} weight="medium">{`${dec(solarW, c.solar_decimals)} ${str(solar.attributes.unit_of_measurement) ?? "W"}`}</Text></HStack>
      ) : null}
    </ZStack>
  );

  // The times list.
  const wanted = Array.isArray(c.times_to_show) ? c.times_to_show.map(String) : DEFAULT_TIMES;
  const rows: { key: string; icon: string; label: string; value: string }[] = [];
  for (const k of wanted) {
    if (k === "daylight_duration") { const m = daylightMinutes(Date.parse(String(a.next_rising)), Date.parse(String(a.next_setting))); if (m !== undefined) rows.push({ key: k, icon: TIME_ICON[k]!, label: s.time[k]!, value: fmtDuration(m) }); }
    else if (k === "moon_phase") { if (moonText && !(hideMoonOnDay) && c.moon_phase_position !== "above") rows.push({ key: k, icon: c.show_moon_icon_in_text === true ? moonIcon : TIME_ICON[k]!, label: s.time[k]!, value: moonText }); }
    else if (k === "weather") { if (wCondition) rows.push({ key: k, icon: conditionIcon(wCondition, below), label: s.time[k]!, value: `${conditionLabel(wCondition, language)}${wTemp !== undefined ? ` ${dec(wTemp, c.temperature_decimals)}°` : ""}` }); }
    else if (TIME_ICON[k] && s.time[k]) rows.push({ key: k, icon: TIME_ICON[k]!, label: s.time[k]!, value: time(a[k]) });
  }
  if (c.state_position !== "above" && c.state_position !== "hide") rows.unshift({ key: "state", icon: PHASE_ICON[phase], label: s.current, value: below ? s.phase.below_horizon : s.phase[phase] });
  if (c.show_degrees_in_list === true) rows.push({ key: "deg", icon: "mdi:angle-acute", label: s.current, value: `${fmtNumber(azimuth, language, 0)}° / ${fmtNumber(elevation, language, 0)}°` });
  const dividers = c.show_dividers !== false;
  const block = c.time_list_format === "block";
  const list = rows.length ? (
    <VStack spacing={4} align={block ? "leading" : "center"} width={position === "right" ? W - imgW - 8 : W}>
      {rows.map((r, i) => (
        <VStack key={r.key} spacing={4} align="leading" width={position === "right" ? W - imgW - 8 : W}>
          {dividers && i > 0 ? <HStack height={1} fillWidth background="off" backgroundOpacity={0.3} /> : null}
          <HStack spacing={6}><Icon name={r.icon} size={16} color="secondary" /><Text size={13} color="secondary" lineLimit={1}>{r.label}</Text><Spacer /><Text size={13} weight="medium" monospacedDigit lineLimit={1}>{r.value}</Text></HStack>
        </VStack>
      ))}
    </VStack>
  ) : null;

  const stateText = c.state_position === "hide" ? null : <Text size={15} weight="medium" alignment="center">{below ? s.phase.below_horizon : s.phase[phase]}</Text>;
  const stateAbove = c.state_position === "above";
  const moonAbove = c.moon_phase_position === "above" && moonText && !hideMoonOnDay;
  const degrees = c.show_degrees === true ? <Text size={12} color="secondary">{`${s.azimuth} ${fmtNumber(azimuth, language, 1)}° · ${s.elevation} ${fmtNumber(elevation, language, 1)}°`}</Text> : null;
  const act = (which: "tap_action" | "hold_action" | "double_tap_action") => { setError(false); if (isObj(c[which])) run(c[which] as Obj, str(c.entity)).catch(() => setError(true)); };

  return (
    <Pressable onPress={() => act("tap_action")} onLongPress={isObj(c.hold_action) ? () => act("hold_action") : undefined} onDoubleTap={isObj(c.double_tap_action) ? () => act("double_tap_action") : undefined} accessibilityLabel={str(c.title) ?? "Sun"}>
      <VStack spacing={8} align="center">
        {str(c.title) ? <Text style="headline">{str(c.title)}</Text> : null}
        {stateAbove ? stateText : null}
        {moonAbove ? <HStack spacing={4}>{c.show_moon_icon_in_text === true ? <Icon name={moonIcon} size={16} color="secondary" /> : null}<Text size={13} color="secondary">{moonText}</Text></HStack> : null}
        {degrees}
        {position === "above" ? list : null}
        {position === "right" ? <HStack spacing={8} align="center">{picture}{list}</HStack> : picture}
        {position === "below" ? list : null}
        {error ? <Text style="caption" color="error">{s.failed}</Text> : null}
      </VStack>
    </Pressable>
  );
}
