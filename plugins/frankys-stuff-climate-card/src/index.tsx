import { useEffect, useRef, useState } from "react";
import { Chart, HStack, Icon, Path, Pressable, Text, VStack, ZStack, arcPath, useConfig, useEntity, useHistory, useLayout, useLocale, useService } from "@homatic/sdk";
import type { JSONValue } from "@homatic/sdk";
import { SWEEP, SWEEP_START, angleOf, autoHvacMode, clamp, isObj, modeActionOf, modeOfOption, numOf, optionFor, str, valueAt, type Mode, type Obj } from "./model.ts";
import { strings } from "./strings.ts";

const MODES: Mode[] = ["off", "auto", "manual"];

export default function Card() {
  const c = useConfig<Obj>();
  const { language } = useLocale();
  const { width } = useLayout();
  const lang = str(c.language) && str(c.language) !== "auto" ? str(c.language)! : language;
  const s = strings(lang);
  const call = useService();
  const displayId = str(c.display_entity) ?? str(c.control_entity);
  const controlId = str(c.control_entity) ?? displayId;
  const disp = useEntity(displayId);
  const tempE = useEntity(str(c.temperature_entity));
  const targetE = useEntity(str(c.target_entity));
  const modeE = useEntity(str(c.mode_entity));
  const heaterE = useEntity(str(c.heater_entity));
  const statusE = useEntity(str(c.heating_status_entity));
  const profile = str(c.profile) ?? "pool_heatpump";
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [manualArmed, setManualArmed] = useState(false);
  const [pending, setPending] = useState<number | undefined>();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const trendId = str(c.temperature_entity) ?? displayId;
  const history = useHistory(trendId, { hours: 24, maxPoints: 96, attribute: str(c.temperature_entity) ? undefined : "current_temperature" });

  if (!displayId) return <Text color="error">{s.noEntity}</Text>;
  if (disp.state === "unavailable" && !Object.keys(disp.attributes).length) return <Text color="error">{s.gone(displayId)}</Text>;

  const a = disp.attributes;
  const current = str(c.temperature_entity) ? numOf(tempE.state) : numOf(a.current_temperature);
  const remoteTarget = str(c.target_entity) ? numOf(targetE.state) : numOf(a.temperature);
  const target = pending ?? remoteTarget;
  const min = numOf(c.min_temp) ?? numOf(a.min_temp) ?? (profile === "thermostat" ? 5 : 5);
  const max = numOf(c.max_temp) ?? numOf(a.max_temp) ?? 35;
  const step = Math.max(0.1, numOf(c.step) ?? numOf(a.target_temp_step) ?? 0.5);
  const unavailable = disp.state === "unavailable" || disp.state === "unknown";

  // Mode.
  const helperMode = str(c.mode_entity) ? modeOfOption(modeE.state) : undefined;
  const heaterOn = str(c.heater_entity) ? heaterE.state === "on" : false;
  const mode: Mode = helperMode ?? (disp.state === "off" ? (profile === "thermostat" && (manualArmed || heaterOn) && str(c.heater_entity) ? "manual" : "off") : "auto");
  const hasManual = !!(str(c.heater_entity) || modeActionOf(c.mode_manual_action) || str(c.mode_entity) || str(c.manual_entity));
  const shownModes = MODES.filter((m) => m !== "manual" || hasManual);

  // Activity.
  let activity: string;
  if (unavailable) activity = s.unavailable;
  else if (str(c.heating_status_entity)) {
    activity = statusE.state === "on" ? s.active : statusE.state === "off" ? (disp.state === "off" ? s.off : s.ready) : s.unavailable;
  } else activity = mode === "manual" ? (heaterOn ? s.active : s.manual) : a.hvac_action === "heating" ? s.active : disp.state === "off" ? s.off : s.ready;

  const fail = (code?: unknown) => { setError(s.failed); void code; };
  const send = async (domain: string, service: string, data: Record<string, JSONValue>, target?: Record<string, JSONValue>): Promise<boolean> => {
    if (busy) return false;
    setBusy(true); setError(undefined);
    try { await call(domain, service, data, target as never); return true; } catch { fail(); return false; } finally { setBusy(false); }
  };
  const setTarget = (v: number) => {
    setPending(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const tid = str(c.target_entity);
      if (tid) { const d = tid.split(".")[0]!; await send(d, "set_value", { value: v }, { entity_id: tid }); }
      else if (controlId) await send("climate", "set_temperature", { temperature: v }, { entity_id: controlId });
      setPending(undefined);
    }, 700);
  };
  const nudge = (d: number) => { if (target !== undefined) setTarget(Math.round(clamp(target + d, min, max) * 100) / 100); };

  const setMode = async (m: Mode) => {
    const custom = modeActionOf(c[m === "off" ? "mode_off_action" : m === "auto" ? "mode_auto_action" : "mode_manual_action"]);
    if (custom === "invalid") { setError(s.invalidAction); return; }
    if (custom) { await send(custom.domain, custom.service, custom.data, custom.target); return; }
    if (!controlId) return;
    const helper = str(c.mode_entity);
    if (helper) {
      const d = helper.split(".")[0]!;
      const option = optionFor(modeE.attributes.options, m);
      if (!["input_select", "select"].includes(d) || !option || modeE.state === "unavailable") { setError(s.helper); return; }
      setManualArmed(false);
      if (modeE.state !== option) await send(d, "select_option", { option }, { entity_id: helper });
      return;
    }
    if (m === "off") {
      setManualArmed(false);
      await send("climate", "turn_off", {}, { entity_id: controlId });
      if (str(c.heater_entity) && heaterOn) await send("switch", "turn_off", {}, { entity_id: str(c.heater_entity)! });
    } else if (m === "auto") {
      const hv = autoHvacMode(a.hvac_modes, c.auto_hvac_mode === "auto");
      if (!hv) { setError(s.noAuto); return; }
      setManualArmed(false);
      await send("climate", "set_hvac_mode", { hvac_mode: hv }, { entity_id: controlId });
    } else if (str(c.heater_entity) && profile === "thermostat") {
      setManualArmed(true);
      await send("climate", "turn_off", {}, { entity_id: controlId });
    } else if (str(c.manual_entity)) {
      await send("input_boolean", "turn_on", {}, { entity_id: str(c.manual_entity)! });
    }
  };
  const toggleHeater = async () => {
    const h = str(c.heater_entity);
    if (!h || mode !== "manual") return;
    await send("switch", "toggle", {}, { entity_id: h });
  };

  // Dial.
  const S = Math.floor(Math.min(width - 16, 260));
  const k = S / 100;
  const heating = activity === s.active;
  const colour = mode === "off" || unavailable ? "#8a8f98" : heating ? "#ff7a1a" : "#3bb54a";
  const tA = target !== undefined ? angleOf(target, min, max) : undefined;
  const cA = current !== undefined ? angleOf(current, min, max) : undefined;
  const tick = (deg: number) => { const r = (deg * Math.PI) / 180, p = (q: number) => `${(50 + q * Math.sin(r)).toFixed(2)} ${(50 - q * Math.cos(r)).toFixed(2)}`; return `M${p(37.5)}L${p(46.5)}`; };
  const dot = (deg: number, r: number) => ({ x: r * Math.sin((deg * Math.PI) / 180) * k, y: -r * Math.cos((deg * Math.PI) / 180) * k });
  const fmt = (v: number | undefined) => (v === undefined ? "–" : v.toFixed(Number.isInteger(step) ? 0 : 1).replace(".", lang.startsWith("en") ? "." : ","));
  const pts = history.data?.[trendId ?? ""] ?? [];
  const series = pts.length > 1 ? [{ name: s.actual, color: colour as never, x: pts.map((p) => (p.t)), y: pts.map((p) => (p.a !== undefined ? numOf(p.a) ?? null : p.v ?? null)) }] : [];

  return (
    <VStack spacing={10} align="center">
      <HStack spacing={8}>
        <Text style="headline" lineLimit={1}>{str(c.name) ?? str(a.friendly_name) ?? "Klima"}</Text>
        <Text size={12} weight="semibold" color={colour as never} background={colour as never} backgroundOpacity={0.18} cornerRadius={8} padding={4}>{busy ? s.sending : activity}</Text>
      </HStack>
      <ZStack width={S} height={S}>
        <Path d={arcPath(50, 50, 49, 0, 360)} viewBox="0 0 100 100" width={S} height={S} fill="off" opacity={0.12} />
        <Path d={arcPath(50, 50, 42, SWEEP_START, SWEEP_START + SWEEP)} viewBox="0 0 100 100" width={S} height={S} stroke="off" strokeWidth={7} lineCap="round" opacity={0.35} />
        {tA !== undefined ? <Path d={arcPath(50, 50, 42, SWEEP_START, Math.max(SWEEP_START + 0.5, tA))} viewBox="0 0 100 100" width={S} height={S} stroke={colour as never} strokeWidth={7} lineCap="round" /> : null}
        {/* Current temperature: a short tick across the ring, pointing at the centre. */}
        {cA !== undefined ? <Path d={tick(cA)} viewBox="0 0 100 100" width={S} height={S} stroke="primary" strokeWidth={2.2} lineCap="round" opacity={0.75} /> : null}
        {tA !== undefined ? <HStack width={16} height={16} background="#ffffff" backgroundOpacity={1} borderColor={colour as never} borderWidth={3} cornerRadius={8} offsetX={dot(tA, 42).x} offsetY={dot(tA, 42).y} /> : null}
        <Pressable accessibilityLabel={s.target} width={S} height={S}
          onDragLocation={mode === "off" || unavailable ? undefined : ({ x, y }) => setTarget(valueAt(x, y, min, max, step))}>
          <VStack spacing={0} align="center" width={S} height={S}>
            <Text size={11} color="secondary">{s.actual}</Text>
            <Text size={40} weight="semibold" monospacedDigit>{current === undefined ? "–" : `${fmt(current)}°`}</Text>
            <Text size={11} color="secondary">{s.target}</Text>
            <Text size={22} weight="medium" monospacedDigit color={colour as never}>{target === undefined ? "–" : `${fmt(target)}°`}</Text>
          </VStack>
        </Pressable>
      </ZStack>
      <HStack spacing={24}>
        <Pressable onPress={() => nudge(-step)} accessibilityLabel={s.down} disabled={mode === "off" || target === undefined} padding={8} background="off" backgroundOpacity={0.25} cornerRadius={20}><Icon name="mdi:minus" size={26} color="primary" /></Pressable>
        {mode === "manual" && str(c.heater_entity) ? <Pressable onPress={toggleHeater} accessibilityLabel={s.heat} padding={8} background={heaterOn ? "warning" : "off"} backgroundOpacity={0.3} cornerRadius={20}><Icon name="mdi:heat-wave" size={26} color={heaterOn ? "warning" : "secondary"} /></Pressable> : null}
        <Pressable onPress={() => nudge(step)} accessibilityLabel={s.up} disabled={mode === "off" || target === undefined} padding={8} background="off" backgroundOpacity={0.25} cornerRadius={20}><Icon name="mdi:plus" size={26} color="primary" /></Pressable>
      </HStack>
      <HStack spacing={8}>
        {shownModes.map((m) => (
          <Pressable key={m} onPress={() => setMode(m)} accessibilityLabel={s[m]} disabled={busy} padding={10} cornerRadius={10} background={m === mode ? colour as never : "off"} backgroundOpacity={m === mode ? 0.9 : 0.2}>
            <Text size={13} weight="semibold" color={m === mode ? "#ffffff" : "secondary"}>{s[m]}</Text>
          </Pressable>
        ))}
      </HStack>
      {series.length ? <Chart kind="area" smooth axes="none" height={52} width={S} lineWidth={2} xKind="time" series={series} accessibilityLabel={s.trend} /> : null}
      {error ? <Text style="caption" color="error">{error}</Text> : null}
    </VStack>
  );
}
