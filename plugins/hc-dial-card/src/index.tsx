import { useEffect, useRef, useState } from "react";
import { HStack, Icon, Path, Picker, Pressable, Spacer, Text, VStack, ZStack, arcPath, entityIcon, useAction, useAreas, useConfig, useEntities, useEntity, useLayout, useLocale, useService, useUserMatch } from "@homatic/sdk";
import type { HassEntity } from "@homatic/sdk";
import { ACTION_ICON, AWAY, F_OFF, F_ON, F_PRESET, F_RANGE, F_TEMP, MODE_ICON, PRESET_ICON, SWEEP, SWEEP_START, angleOf, clamp, isObj, norm, numOf, roomsOf, str, valueAt, type Candidate, type Obj } from "./model.ts";
import { strings } from "./strings.ts";

const WEATHER_ICON: Record<string, string> = {
  "clear-night": "mdi:weather-night", cloudy: "mdi:weather-cloudy", fog: "mdi:weather-fog", hail: "mdi:weather-hail", lightning: "mdi:weather-lightning",
  "lightning-rainy": "mdi:weather-lightning-rainy", partlycloudy: "mdi:weather-partly-cloudy", pouring: "mdi:weather-pouring", rainy: "mdi:weather-rainy",
  snowy: "mdi:weather-snowy", "snowy-rainy": "mdi:weather-snowy-rainy", sunny: "mdi:weather-sunny", windy: "mdi:weather-windy", "windy-variant": "mdi:weather-windy-variant",
  exceptional: "mdi:alert-circle-outline",
};
const fmtT = (v: number | undefined, step: number) => (v === undefined ? "–" : v.toFixed(Number.isInteger(step) ? 0 : 1));
const isOn = (e: HassEntity) => e.state !== "off" && e.state !== "unavailable" && e.state !== "unknown";
const truthy = (e: HassEntity) => ["on", "open", "true"].includes(e.state.toLowerCase());

export default function Card() {
  const config = useConfig<Obj>();
  const { language } = useLocale();
  const { width } = useLayout();
  const s = strings(language);
  const call = useService();
  const run = useAction();
  const all = useEntities();
  const byId = new Map(all.map((x) => [x.entity_id, x]));
  const get = (id: string | undefined) => (id ? byId.get(id) : undefined);
  const areas = useAreas();

  // Room following: which thermostat to show.
  const follow = config.follow;
  const userMatch = useUserMatch(isObj(follow) ? "follow" : null);
  const sensorId = typeof follow === "string" ? follow : isObj(follow) && userMatch.data?.match ? str(follow[userMatch.data.match]) : undefined;
  const sensor = useEntity(sensorId);
  const rooms = roomsOf(config.rooms);
  const roomMap = isObj(config.room_map) ? config.room_map : {};
  const away = (Array.isArray(config.away_states) ? config.away_states.map(String) : AWAY).map(norm);
  let roomName: string | undefined;
  if (sensorId && sensor.state !== undefined) {
    const raw = sensor.state;
    const mapped = Object.entries(roomMap).find(([k]) => norm(k) === norm(raw))?.[1];
    const name = typeof mapped === "string" ? mapped : raw;
    if (!away.includes(norm(name))) roomName = name;
  }
  const room = roomName ? rooms.find((r) => norm(r.room) === norm(roomName)) : undefined;
  const pick = (r: { items: Candidate[] }) => r.items.find((c) => { const e = get(c.entity); return e && (c.trv ? isOn(get(str(config.entity)) ?? e) : isOn(e)); }) ?? r.items[0]!;
  const followed: Candidate | undefined = room ? pick(room) : undefined;
  const cycle: Candidate[] = [{ name: "", entity: str(config.entity) ?? "", window: [], trv: false }, ...rooms.flatMap((r) => r.items)].filter((c, i, a) => c.entity && a.findIndex((x) => x.entity === c.entity) === i);
  const [manual, setManual] = useState<string | undefined>();
  const manualTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const chosen = manual ? cycle.find((c) => c.entity === manual) ?? followed : followed;
  const id = chosen?.entity ?? str(config.entity);
  const e = useEntity(id);

  // Modes.
  const [mode, setMode] = useState<"view" | "set" | "menu">("view");
  const [pending, setPending] = useState<Record<string, number>>({});
  const [pOn, setPOn] = useState<boolean | undefined>();
  const [which, setWhich] = useState<"temperature" | "target_temp_low" | "target_temp_high">("temperature");
  const [error, setError] = useState<string | undefined>();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const timeoutS = numOf(config.timeout) ?? 15;
  useEffect(() => {
    if (mode === "view") return;
    timer.current = setTimeout(() => setMode("view"), timeoutS * 1000);
    return () => clearTimeout(timer.current);
  }, [mode, pending, pOn, which]);
  useEffect(() => () => { clearTimeout(manualTimer.current); }, []);

  // Extras of the shown thermostat.
  const extra = chosen && chosen.name ? chosen : undefined;
  const weather = useEntity(str(config.weather));
  const outdoor = useEntity(str(config.outdoor));
  const humidityId = extra?.humidity ?? str(config.humidity);
  const humiditySensor = useEntity(humidityId);
  const heatingSensor = useEntity(extra?.heating ?? str(config.heating));
  const powerSensor = useEntity(str(config.power));
  const windowIds = extra?.window.length ? extra.window : Array.isArray(config.window) ? config.window.filter((x): x is string => typeof x === "string") : typeof config.window === "string" ? [config.window] : [];
  const windowOpen = windowIds.some((w) => { const x = get(w); return x ? truthy(x) : false; }) || e.attributes.window_open === true || e.attributes.door_open === true;

  if (!str(config.entity) && !id) return <Text color="error">{s.noEntity}</Text>;
  if (!id || !Object.keys(e.attributes).length && e.state === "unavailable") return <Text color="error">{s.gone(id ?? "")}</Text>;

  const a = e.attributes;
  const feats = numOf(a.supported_features);
  const has = (bit: number) => feats === undefined || (feats & bit) !== 0;
  const range = has(F_RANGE) && typeof a.target_temp_low === "number" && typeof a.target_temp_high === "number";
  const single = !range && (has(F_TEMP) || a.temperature !== undefined);
  const min = numOf(a.min_temp) ?? 7, max = numOf(a.max_temp) ?? 35;
  const unit = max >= 50 ? "°F" : "°C";
  const step = extra?.step ?? numOf(config.step) ?? numOf(a.target_temp_step) ?? (unit === "°F" ? 1 : 0.5);
  const off = e.state === "off";
  const unavailable = e.state === "unavailable";
  const action = str(a.hvac_action);
  const presetModes = Array.isArray(a.preset_modes) ? a.preset_modes.map(String).filter((p) => p !== "none") : [];
  const preset = str(a.preset_mode);
  const presetIcon = preset && preset !== "none" ? PRESET_ICON[norm(preset)] : undefined;

  const cur = numOf(a.current_temperature);
  const target = range ? undefined : numOf(a.temperature);
  const low = numOf(a.target_temp_low), high = numOf(a.target_temp_high);
  const vals: Record<string, number> = { ...(range ? { target_temp_low: low ?? min, target_temp_high: high ?? max } : target !== undefined ? { temperature: target } : {}), ...pending };
  const active = range ? (which === "temperature" ? "target_temp_low" : which) : "temperature";
  const setting = mode === "set";
  const powered = pOn ?? !off;

  const modeIcon = MODE_ICON[e.state] ?? ["mdi:thermostat", "#888888"];
  const actIcon = action ? ACTION_ICON[action] : undefined;
  const heatingNow = heatingSensor.state !== "unavailable" && str(extra?.heating ?? config.heating) ? truthy(heatingSensor) : action === "heating";
  const ringColour = !powered || off ? "#888888" : action === "cooling" || e.state === "cool" ? "#2f8cff" : action === "heating" || heatingNow ? "#ff7a1a" : modeIcon[1];

  const area = areas.data?.areas.find((x) => x.entities.includes(id));
  const labelCfg = str(extra?.label) ?? (config.label === undefined ? undefined : String(config.label));
  const areaLabels = isObj(config.area_labels) ? config.area_labels : {};
  let label: string | undefined;
  if (labelCfg === "area") label = area ? (typeof areaLabels[area.name] === "string" ? String(areaLabels[area.name]) : area.name) : undefined;
  else if (labelCfg === "auto") label = roomName;
  else label = labelCfg;
  if (label) label = label.slice(0, 6);

  const save = () => {
    setError(undefined);
    const fail = () => setError(s.failed);
    const changed = Object.keys(pending).length > 0;
    const wantOn = powered;
    if (wantOn === off || (pOn !== undefined && pOn !== !off)) {
      if (!wantOn) call("climate", has(F_OFF) ? "turn_off" : "set_hvac_mode", has(F_OFF) ? {} : { hvac_mode: "off" }, { entity_id: id }).catch(fail);
      else call("climate", has(F_ON) ? "turn_on" : "set_hvac_mode", has(F_ON) ? {} : { hvac_mode: str(Array.isArray(a.hvac_modes) ? a.hvac_modes.find((m) => m === "heat" || m === "auto" || m === "heat_cool") : undefined) ?? "heat" }, { entity_id: id }).catch(fail);
    }
    if (changed && wantOn) call("climate", "set_temperature", vals, { entity_id: id }).catch(fail);
    setMode("view"); setPending({}); setPOn(undefined);
  };
  const enter = () => { setError(undefined); setPending({}); setPOn(undefined); setWhich(range ? "target_temp_low" : "temperature"); setMode("set"); };
  const shownVal = vals[active];
  const nudge = (d: number) => { if (shownVal !== undefined) setPending({ ...pending, [active]: Math.round(clamp(shownVal + d, min, max) * 100) / 100 }); };

  const tap = str(config.tap_action) ?? (isObj(config.tap_action) ? str(config.tap_action.action) : undefined) ?? "auto";
  const cycleNext = () => {
    const i = Math.max(0, cycle.findIndex((c) => c.entity === id));
    const next = cycle[(i + 1) % cycle.length]!;
    setManual(next.entity);
    clearTimeout(manualTimer.current);
    manualTimer.current = setTimeout(() => setManual(undefined), (numOf(config.switch_back) ?? 10) * 1000);
  };
  const more = () => run({ action: "more-info" }, id).catch(() => setError(s.failed));
  const onTap = () => {
    if (setting) { if (range) setWhich(active === "target_temp_low" ? "target_temp_high" : "target_temp_low"); return; }
    if (tap === "none") return;
    if (tap === "cycle") return cycleNext();
    more();
  };
  const onDouble = () => { if (!setting && cycle.length > 1 && (tap === "auto" || tap === "cycle")) cycleNext(); };

  // Geometry.
  const S = Math.floor(Math.min(width - 16, 280));
  const k = S / 100;
  const trackA = arcPath(50, 50, 42, SWEEP_START, SWEEP_START + SWEEP);
  const arcs: string[] = [];
  const dots: number[] = [];
  const shown = (setting ? vals : { ...vals });
  if (range) {
    const l = angleOf(shown.target_temp_low ?? min, min, max), h = angleOf(shown.target_temp_high ?? max, min, max);
    arcs.push(arcPath(50, 50, 42, l, Math.max(l + 0.5, h)));
    dots.push(l, h);
  } else if (shown.temperature !== undefined) {
    const t = angleOf(shown.temperature, min, max);
    arcs.push(arcPath(50, 50, 42, SWEEP_START, Math.max(SWEEP_START + 0.5, t)));
    dots.push(t);
  }
  const tickAt = (deg: number) => { const r = (deg * Math.PI) / 180, p = (q: number) => `${(50 + q * Math.sin(r)).toFixed(2)} ${(50 - q * Math.cos(r)).toFixed(2)}`; return `M${p(37.5)}L${p(46.5)}`; };
  const dotAt = (deg: number, r: number) => ({ x: r * Math.sin((deg * Math.PI) / 180) * k, y: -r * Math.cos((deg * Math.PI) / 180) * k });
  const curAngle = cur !== undefined ? angleOf(cur, min, max) : undefined;

  const weatherIcon = weather.state !== "unavailable" && str(config.weather) ? WEATHER_ICON[weather.state] : undefined;
  const outT = str(config.outdoor) && outdoor.state !== "unavailable" ? numOf(outdoor.state) : undefined;
  const hum = humidityId && humiditySensor.state !== "unavailable" && numOf(humiditySensor.state) !== undefined ? numOf(humiditySensor.state) : numOf(a.current_humidity);
  const pw = str(config.power) ? numOf(powerSensor.state) : undefined;

  const face = (
    <ZStack width={S} height={S}>
      <Path d={arcPath(50, 50, 49, 0, 360)} viewBox="0 0 100 100" width={S} height={S} fill="off" opacity={0.12} />
      <Path d={trackA} viewBox="0 0 100 100" width={S} height={S} stroke="off" strokeWidth={7} lineCap="round" opacity={0.35} />
      {arcs.map((d, i) => <Path key={i} d={d} viewBox="0 0 100 100" width={S} height={S} stroke={ringColour} strokeWidth={7} lineCap="round" opacity={setting || !off ? 1 : 0.4} />)}
      {/* Current temperature: a short tick across the ring, pointing at the centre. */}
      {curAngle !== undefined ? <Path d={tickAt(curAngle)} viewBox="0 0 100 100" width={S} height={S} stroke="primary" strokeWidth={2.2} lineCap="round" opacity={0.75} /> : null}
      {dots.map((d, i) => <HStack key={`d${i}`} width={16} height={16} background="#ffffff" backgroundOpacity={1} borderColor={ringColour} borderWidth={3} cornerRadius={8} offsetX={dotAt(d, 42).x} offsetY={dotAt(d, 42).y} />)}
      <VStack spacing={2} align="center">
        <HStack spacing={6}>
          {label ? <Text size={13} weight="semibold" color="secondary">{label}</Text> : null}
          <Icon name={modeIcon[0]} size={16} color={modeIcon[1] as never} />
          {actIcon ? <Icon name={actIcon[0]} size={16} color={actIcon[1] as never} /> : null}
          {presetIcon ? <Icon name={presetIcon[0]} size={16} color={presetIcon[1] as never} /> : null}
          {windowOpen ? <Icon name="mdi:window-open-variant" size={16} color="warning" /> : null}
        </HStack>
        {setting ? (
          <VStack spacing={0} align="center">
            <Text size={11} weight="semibold" color="secondary">{`${s.set}${range ? ` · ${active === "target_temp_low" ? s.heat : s.cool}` : ""}`}</Text>
            <Text size={46} weight="semibold" monospacedDigit>{powered ? `${fmtT(shownVal, step)}${unit}` : s.off}</Text>
            <HStack spacing={18}>
              <Pressable onPress={() => nudge(-step)} accessibilityLabel={s.down} padding={6} background="off" backgroundOpacity={0.25} cornerRadius={16}><Icon name="mdi:minus" size={20} color="primary" /></Pressable>
              <Pressable onPress={() => { setPOn(!powered); }} accessibilityLabel={powered ? s.turnOff : s.turnOn} padding={6} background={powered ? "off" : "accent"} backgroundOpacity={powered ? 0.25 : 0.6} cornerRadius={16}><Icon name="mdi:power" size={20} color={powered ? "primary" : "#ffffff"} /></Pressable>
              <Pressable onPress={() => nudge(step)} accessibilityLabel={s.up} padding={6} background="off" backgroundOpacity={0.25} cornerRadius={16}><Icon name="mdi:plus" size={20} color="primary" /></Pressable>
            </HStack>
          </VStack>
        ) : (
          <VStack spacing={0} align="center">
            <Text size={46} weight="semibold" monospacedDigit>{unavailable ? "–" : off ? s.off : `${fmtT(cur, 0.1)}${unit}`}</Text>
            {unavailable ? <Text size={15} color="secondary">{s.unavailable}</Text> : null}
            {!off && !unavailable ? (
              <Text size={15} color="secondary" monospacedDigit>{range ? `${fmtT(low, step)} – ${fmtT(high, step)}${unit}` : target !== undefined ? `→ ${fmtT(target, step)}${unit}` : ""}</Text>
            ) : null}
          </VStack>
        )}
      </VStack>
    </ZStack>
  );

  return (
    <VStack spacing={8} align="center">
      <HStack spacing={12}>
        {weatherIcon ? <Icon name={weatherIcon} size={18} color="secondary" /> : null}
        {outT !== undefined ? <Text style="subheadline" color="secondary">{`${outT.toFixed(1)}${unit}`}</Text> : null}
        {hum !== undefined ? <HStack spacing={2}><Icon name="mdi:water-percent" size={16} color="secondary" /><Text style="subheadline" color="secondary">{`${Math.round(hum)}%`}</Text></HStack> : null}
        {pw !== undefined ? <HStack spacing={2}><Icon name="mdi:flash" size={16} color="secondary" /><Text style="subheadline" color="secondary">{`${Math.round(pw)} W`}</Text></HStack> : null}
      </HStack>
      <Pressable
        accessibilityLabel={`${String(a.friendly_name ?? id)}: ${fmtT(cur, 0.1)}${unit}`}
        onPress={onTap} onLongPress={setting ? save : enter} onDoubleTap={cycle.length > 1 ? onDouble : undefined}
        onDragLocation={setting ? ({ x, y }) => setPending({ ...pending, [active]: valueAt(x, y, min, max, step) }) : undefined}
      >
        {face}
      </Pressable>
      <HStack spacing={10}>
        {setting ? <Text style="caption" color="secondary">{s.hint}</Text> : null}
        {!setting && presetModes.length && has(F_PRESET) && config.preset_menu !== false ? (
          <Picker value={preset ?? ""} accessibilityLabel={s.preset}
            options={presetModes.map((p) => ({ value: p, label: p.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()), ...(PRESET_ICON[norm(p)] ? { icon: PRESET_ICON[norm(p)]![0] } : {}) }))}
            onChange={({ value }) => { setError(undefined); call("climate", "set_preset_mode", { preset_mode: value }, { entity_id: id }).catch(() => setError(s.failed)); }} />
        ) : null}
        {!setting && cycle.length > 1 ? <Pressable onPress={cycleNext} accessibilityLabel={s.next}><Icon name="mdi:thermostat" size={22} color="secondary" /></Pressable> : null}
      </HStack>
      {error ? <Text style="caption" color="error">{error}</Text> : null}
      <Spacer minLength={0} />
    </VStack>
  );
}
