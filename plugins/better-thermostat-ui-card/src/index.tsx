import { useEffect, useState } from "react";
import { HStack, Icon, Path, Pressable, Spacer, Text, VStack, ZStack, arcPath, useAction, useConfig, useEntity, useLayout, useLocale, useService } from "@homatic/sdk";
import type { ActionConfig, HassEntity, JSONValue } from "@homatic/sdk";
import {
  ACTION_ICON, ACTION_MODE, buttonModes, clamp, colorsOf, errorEntity, finite, fmt, isBt, isObj, isOpenAttr, lowBattery, modeIcon, num, round3, snap, str, withAlpha, type Obj,
} from "./model.ts";
import { strings, type Strings } from "./strings.ts";

type Cfg = Obj;
type Colors = Record<string, string>;

const unitOf = (a: Record<string, JSONValue>) => (num(a.max_temp) >= 50 ? "°F" : "°C");

/** Everything both cards derive from the entity and the shared options. */
function useBt() {
  const config = useConfig<Cfg>();
  const { language } = useLocale();
  const s = strings(language);
  const id = str(config.entity);
  const e = useEntity(id);
  const windowSensor = useEntity(str(config.window_sensor));
  const humiditySensor = useEntity(str(config.humidity_sensor));
  const call = useService();
  const [failed, setFailed] = useState(false);
  const send = (domain: string, service: string, data: Record<string, JSONValue>) => {
    setFailed(false);
    call(domain, service, { ...data, ...(domain === "better_thermostat" ? { entity_id: id! } : {}) }, domain === "better_thermostat" ? undefined : { entity_id: id! }).catch(() => setFailed(true));
  };
  const a = e.attributes;
  const bt = isBt(a);
  const unavailable = e.state === "unavailable";
  const colors = colorsOf(config.colors);
  const windowOpen = bt ? isOpenAttr(a.window_open) : str(config.window_sensor) !== undefined && ["on", "open", "true"].includes(windowSensor.state.toLowerCase());
  const doorOpen = bt && isOpenAttr(a.door_open);
  const summer = a.call_for_heat === false;
  const threshold = num(config.low_battery_threshold) >= 0 ? num(config.low_battery_threshold) : 10;
  const battery = config.debug_battery === true ? "Debug Battery" : config.disable_battery_warning === true ? undefined : lowBattery(a.batteries, threshold);
  const connection = config.debug_connection === true ? "Debug Connection" : config.disable_connection_lost_warning === true ? undefined : errorEntity(a.errors);
  const degraded = config.debug_degraded === true || (config.disable_degraded_warning !== true && a.degraded_mode === true);
  let humidity: string | undefined;
  if (config.disable_humidity !== true) {
    if (a.current_humidity !== undefined && a.current_humidity !== null) humidity = `${Math.round(num(a.current_humidity))}%`;
    else if (!bt && str(config.humidity_sensor) && Number.isFinite(num(humiditySensor.state))) {
      const u = humiditySensor.attributes.unit_of_measurement;
      humidity = `${humiditySensor.state}${typeof u === "string" ? u : "%"}`;
    }
  }
  const hvacModes = Array.isArray(a.hvac_modes) ? (a.hvac_modes as unknown[]).map(String) : ["off", "heat", "cool"];
  const presets = (Array.isArray(a.preset_modes) ? (a.preset_modes as unknown[]).map(String) : []).filter((p) => p !== "none");
  const features = num(a.supported_features);
  const supportsValue = (!Number.isFinite(features) || (features & 1) !== 0) && finite(num(a.temperature));
  const supportsRange = (!Number.isFinite(features) || (features & 2) !== 0) && finite(num(a.target_temp_low), num(a.target_temp_high));
  const min = Number.isFinite(num(a.min_temp)) ? num(a.min_temp) : 0;
  const max = Number.isFinite(num(a.max_temp)) ? num(a.max_temp) : 100;
  const step = num(a.target_temp_step) > 0 ? num(a.target_temp_step) : unitOf(a) === "°F" ? 1 : 0.5;
  const setMode = (mode: string) => {
    if (hvacModes.includes(mode)) send("climate", "set_hvac_mode", { hvac_mode: mode });
    else if (presets.includes(mode)) send("climate", "set_preset_mode", { preset_mode: mode === a.preset_mode ? "none" : mode });
  };
  const eco = a.preset_mode === "eco" || a.eco_mode === true;
  const toggleEco = () => {
    if (presets.includes("eco")) send("climate", "set_preset_mode", { preset_mode: eco ? "none" : "eco" });
    else send("better_thermostat", "set_eco_mode", { enable: !eco });
  };
  const preset = typeof a.preset_mode === "string" && a.preset_mode !== "none" ? a.preset_mode : undefined;
  const hvacAction = typeof a.hvac_action === "string" ? a.hvac_action : undefined;
  return { config, s, id, e, a, bt, unavailable, colors, windowOpen, doorOpen, summer, battery, connection, degraded, humidity, hvacModes, presets, supportsValue, supportsRange, min, max, step, setMode, eco, toggleEco, preset, hvacAction, send, failed, unit: unitOf(a) };
}
type Bt = ReturnType<typeof useBt>;

function invalid(b: Bt): JSX.Element | undefined {
  if (!b.id) return <Text color="error">{b.s.noEntity}</Text>;
  if (!b.id.startsWith("climate.")) return <Text color="error">{b.s.notClimate}</Text>;
  if (b.e.state === "unavailable" && Object.keys(b.e.attributes).length === 0) return <Text color="warning">{b.s.notFound(b.id)}</Text>;
  return undefined;
}

/** The colour of the current state, like the original's dial. */
function stateColors(b: Bt): { state: string; action: string | undefined } {
  const c = b.colors;
  let state = b.unavailable ? c.grey! : c[b.e.state] ?? c.off!;
  let action: string | undefined;
  const active = b.e.state !== "off" && !b.unavailable;
  if (b.hvacAction && b.hvacAction !== "idle" && b.hvacAction !== "off" && active) action = c[ACTION_MODE[b.hvacAction] ?? "off"];
  const contact = b.windowOpen || b.doorOpen;
  if (contact) { action = c.info; state = c.info!; }
  else if (b.preset) { state = c[b.preset] ?? state; action = state; }
  if (b.e.state === "off" && !contact) {
    if (b.summer) { state = c.summer!; action = c.summer; } else { state = c.grey!; action = c.grey; }
  }
  return { state, action };
}

function Warnings({ b, onTap }: { b: Bt; onTap: () => void }) {
  const items = [
    b.degraded ? { icon: "mdi:alert", color: b.colors.warning!, label: b.s.degraded } : undefined,
    b.connection ? { icon: "mdi:wifi-strength-off-outline", color: b.colors.error!, label: b.s.connectionLost } : undefined,
    b.battery ? { icon: "mdi:battery-alert", color: b.colors.error!, label: b.s.lowBattery } : undefined,
  ].filter((x): x is { icon: string; color: string; label: string } => x !== undefined);
  return <>{items.map((w) => <Pressable key={w.icon} accessibilityLabel={w.label} padding={2} onPress={onTap}><Icon name={w.icon} size={18} color={w.color} /></Pressable>)}</>;
}

/** The mode and preset buttons. */
function ModeButtons({ b, presetsOpen, setPresetsOpen, only, hvacOnly }: { b: Bt; presetsOpen: boolean; setPresetsOpen: (v: boolean) => void; only?: string[]; hvacOnly?: boolean }) {
  const { a, colors, s } = b;
  const withPresets = b.config.disable_presets !== true && b.presets.length > 0 && !hvacOnly;
  let modes = buttonModes(b.hvacModes, withPresets);
  if (only) modes = modes.filter((m) => only.includes(m) || m === "presets");
  const cell = (key: string, icon: string, active: boolean, color: string, label: string, onPress: () => void) => (
    <Pressable key={key} accessibilityLabel={label} disabled={b.unavailable} fillWidth onPress={onPress}>
      <HStack fillWidth height={40} cornerRadius={12} background={active ? color : "none"} backgroundOpacity={0.2} align="center">
        <Spacer /><Icon name={icon} size={22} color={b.unavailable ? "off" : active ? color : colors.grey!} /><Spacer />
      </HStack>
    </Pressable>
  );
  const presetColor = b.preset ? colors[b.preset] ?? colors.grey! : colors.grey!;
  return (
    <>
      {modes.map((m) => m === "presets"
        ? cell("presets", modeIcon(b.preset ?? "none"), b.preset !== undefined, presetColor, s.presets, () => {
          if (b.presets.length === 1) b.setMode(b.presets[0]!); else setPresetsOpen(!presetsOpen);
        })
        : cell(m, modeIcon(m), m === b.e.state, m === "off" ? colors.grey! : colors[m] ?? colors.grey!, s.mode[m] ?? m, () => b.setMode(m)))}
      {b.config.disable_eco !== true && hvacOnly && (b.presets.includes("eco") || a.eco_mode === true)
        ? cell("eco", "mdi:leaf", b.eco, colors.eco!, s.eco, b.toggleEco) : null}
    </>
  );
}

function PresetRow({ b, onDone }: { b: Bt; onDone: () => void }) {
  return (
    <HStack spacing={8} fillWidth>
      {b.presets.map((p) => {
        const c = b.colors[p] ?? b.colors.grey!;
        const active = b.preset === p;
        return (
          <Pressable key={p} accessibilityLabel={b.s.preset[p] ?? p} disabled={b.unavailable} fillWidth onPress={() => { b.setMode(p); onDone(); }}>
            <HStack fillWidth height={40} cornerRadius={12} background={active ? c : b.colors.grey!} backgroundOpacity={active ? 0.3 : 0.2} align="center">
              <Spacer /><Icon name={modeIcon(p)} size={22} color={active ? c : b.colors.grey!} /><Spacer />
            </HStack>
          </Pressable>
        );
      })}
    </HStack>
  );
}

const SLIDER_MODE: Record<string, "start" | "end" | "full"> = { heat: "start", cool: "end", off: "full", auto: "full" };

function Normal() {
  const b = useBt();
  const { config, s, id, e, a, colors } = b;
  const layout = useLayout();
  const run = useAction();
  const [target, setTarget] = useState<{ value?: number; low?: number; high?: number } | null>(null);
  const [selected, setSelected] = useState<"low" | "high">("low");
  const [presetsOpen, setPresetsOpen] = useState(false);
  const attrKey = `${a.temperature}|${a.target_temp_low}|${a.target_temp_high}`;
  useEffect(() => { setTarget(null); }, [attrKey]);

  const bad = invalid(b);
  if (bad) return bad;
  const current = num(a.current_temperature);
  const hasCurrent = Number.isFinite(current);
  const shown = { value: target?.value ?? num(a.temperature), low: target?.low ?? num(a.target_temp_low), high: target?.high ?? num(a.target_temp_high) };
  const editable = !b.unavailable && (b.supportsValue || b.supportsRange);
  const { min, max, step, unit } = b;
  const showCurrentAsBig = hasCurrent && (config.show_current_as_primary === true || (!b.supportsValue && !b.supportsRange));
  const { state: stateColor, action: actionColor } = stateColors(b);
  const fill = actionColor ?? stateColor;

  const size = Math.round(clamp(layout.width - 24, 180, 300));
  const D = 300, cx = 150, r = 120, from = -135, to = 135;
  const angleOf = (v: number) => from + clamp((v - min) / (max - min), 0, 1) * (to - from);
  const track = arcPath(cx, cx, r, from, to);
  const arc = (v1: number, v2: number) => arcPath(cx, cx, r, angleOf(Math.min(v1, v2)), angleOf(Math.max(v1, v2)) + 0.001);
  const point = (v: number) => arcPath(cx, cx, r, angleOf(v) - 0.6, angleOf(v) + 0.6);
  let mode = SLIDER_MODE[e.state] ?? "full";
  if (mode === "full" && ["off", "auto"].includes(e.state) && !b.hvacModes.includes("heat_cool")) mode = b.hvacModes.includes("heat") ? "start" : b.hvacModes.includes("cool") ? "end" : "full";
  const active = e.state !== "off" && !b.unavailable;

  const change = (patch: { value?: number; low?: number; high?: number }) => {
    const next = { ...shown, ...patch };
    setTarget(next);
    if (b.supportsRange) b.send("climate", "set_temperature", { target_temp_low: next.low, target_temp_high: next.high });
    else b.send("climate", "set_temperature", { temperature: next.value });
  };
  const bump = (dir: 1 | -1) => {
    if (!editable) return;
    if (b.supportsRange) {
      const k = selected;
      let v = snap((shown[k] || min) + dir * step, min, max, step);
      if (k === "low") v = Math.min(v, snap(shown.high, min, max, step));
      else v = Math.max(v, snap(shown.low, min, max, step));
      change({ [k]: v });
    } else change({ value: snap((Number.isFinite(shown.value) ? shown.value : min) + dir * step, min, max, step) });
  };
  const onTap = ({ x, y }: { x: number; y: number }) => {
    if (!editable || config.disable_slider === true) return;
    const dx = x - 0.5, dy = y - 0.5;
    if (Math.hypot(dx, dy) * 2 < 0.6) return;
    const ang = (Math.atan2(dx, -dy) * 180) / Math.PI;
    const f = (ang - from) / (to - from);
    if (f < -0.04 || f > 1.04) return;
    const v = snap(min + clamp(f, 0, 1) * (max - min), min, max, step);
    if (b.supportsRange) {
      const low = Math.abs(v - shown.low) <= Math.abs(v - shown.high);
      setSelected(low ? "low" : "high");
      change(low ? { low: Math.min(v, shown.high) } : { high: Math.max(v, shown.low) });
    } else change({ value: v });
  };

  const labelText = b.unavailable ? s.unavailable : b.hvacAction && b.hvacAction !== "off" ? s.action[b.hvacAction] ?? b.hvacAction : s.mode[e.state] ?? e.state;
  const label = b.unavailable ? null : b.windowOpen ? <Icon name="mdi:window-open-variant" size={22} color={colors.info!} />
    : b.doorOpen ? <Icon name="mdi:door-open" size={22} color={colors.info!} />
    : b.summer ? <Icon name="mdi:white-balance-sunny" size={22} color={colors.summer!} /> : null;
  const secondary = config.show_secondary === false ? null
    : hasCurrent && !showCurrentAsBig ? { icon: "mdi:thermometer", text: `${fmt(current, 0.1)} ${unit}` }
    : showCurrentAsBig && b.supportsValue ? { icon: "mdi:thermostat", text: `${fmt(shown.value, step)} ${unit}` }
    : showCurrentAsBig && b.supportsRange ? { icon: "mdi:thermostat", text: `${fmt(shown.low, step)} · ${fmt(shown.high, step)}` } : null;
  const bigText = (v: number) => <Text size={clamp(Math.round(size * 0.2), 30, 64)} weight="semibold" lineLimit={1} monospacedDigit>{`${fmt(v, step)}`}</Text>;
  const primary = b.unavailable ? null : showCurrentAsBig ? bigText(current)
    : b.supportsValue ? bigText(shown.value)
    : b.supportsRange ? (
      <HStack spacing={10} align="center">
        {(["low", "high"] as const).map((k) => (
          <Pressable key={k} accessibilityLabel={k === "low" ? s.low : s.high} onPress={() => setSelected(k)}>
            <Text size={clamp(Math.round(size * 0.13), 22, 40)} weight={selected === k ? "bold" : "regular"} color={selected === k ? "primary" : "secondary"} monospacedDigit>{fmt(shown[k], step)}</Text>
          </Pressable>
        ))}
      </HStack>
    ) : null;

  const infoRow = (icon: string | undefined, text: string, color = "secondary") => (
    <HStack spacing={3} align="center">{icon ? <Icon name={icon} size={14} color={color} /> : null}<Text style="caption" color={color} lineLimit={1}>{text}</Text></HStack>
  );
  const showButtons = config.disable_buttons === false && editable;
  const hasPresets = b.presets.length > 0 && config.disable_presets !== true;
  const showActions = config.disable_all_buttons !== true || hasPresets;
  const onlyPresets = config.disable_all_buttons === true && hasPresets;
  const name = str(config.name) ?? String(a.friendly_name ?? id);

  return (
    <VStack spacing={10} align="center" fillWidth>
      <HStack spacing={8} align="center" fillWidth>
        <Text weight="medium" lineLimit={1}>{name}</Text>
        <Spacer />
        {config.disable_menu === true ? null : (
          <Pressable accessibilityLabel={s.more} padding={4} onPress={() => { run({ action: "more-info" }, id).catch(() => {}); }}>
            <Icon name="mdi:dots-vertical" size={22} color="secondary" />
          </Pressable>
        )}
      </HStack>

      <ZStack width={size} height={size}>
        <Pressable width={size} height={size} accessibilityLabel={name} disabled={!editable || config.disable_slider === true} onTapLocation={onTap} onDragLocation={onTap}>
          <ZStack width={size} height={size}>
            <Path d={track} viewBox={`0 0 ${D} ${D}`} stroke="#8e8e9340" strokeWidth={22} lineCap="round" width={size} height={size} />
            {b.supportsRange ? (
              <>
                <Path d={arc(shown.low, (shown.low + shown.high) / 2)} viewBox={`0 0 ${D} ${D}`} stroke={active ? colors.heat! : colors.off!} strokeWidth={22} lineCap="butt" width={size} height={size} />
                <Path d={arc((shown.low + shown.high) / 2, shown.high)} viewBox={`0 0 ${D} ${D}`} stroke={active ? colors.cool! : colors.off!} strokeWidth={22} lineCap="butt" width={size} height={size} />
              </>
            ) : b.supportsValue && mode !== "full" ? (
              <Path d={mode === "start" ? arc(min, shown.value) : arc(shown.value, max)} viewBox={`0 0 ${D} ${D}`} stroke={fill} strokeWidth={22} lineCap="round" opacity={active ? 1 : 0.5} width={size} height={size} />
            ) : null}
            {hasCurrent ? <Path d={point(current)} viewBox={`0 0 ${D} ${D}`} stroke="#8e8e93" strokeWidth={14} lineCap="round" width={size} height={size} /> : null}
            {(b.supportsRange ? [shown.low, shown.high] : b.supportsValue ? [shown.value] : []).map((v, i) => (
              <Path key={i} d={point(v)} viewBox={`0 0 ${D} ${D}`} stroke={b.supportsRange && ((i === 0) === (selected === "low")) ? fill : "#ffffff"} strokeWidth={b.supportsRange && ((i === 0) === (selected === "low")) ? 32 : 26} lineCap="round" width={size} height={size} />
            ))}
          </ZStack>
        </Pressable>
        <VStack spacing={2} align="center">
          <HStack spacing={4} align="center">
            <Warnings b={b} onTap={() => { run({ action: "more-info" }, id).catch(() => {}); }} />
            {label ?? <Text style="caption" color={actionColor ?? "secondary"} lineLimit={1}>{labelText}</Text>}
          </HStack>
          {primary}
          {b.unavailable ? null : secondary ? infoRow(secondary.icon, secondary.text) : null}
          {b.humidity && !b.unavailable ? infoRow("mdi:water-percent", b.humidity) : null}
        </VStack>
        {showButtons ? (
          <HStack spacing={16} offsetY={Math.round(size * 0.4)}>
            <Pressable accessibilityLabel={s.minus} onPress={() => bump(-1)}><Icon name="mdi:minus" size={24} color="primary" padding={6} borderColor="secondary" borderWidth={1} cornerRadius={20} /></Pressable>
            <Pressable accessibilityLabel={s.plus} onPress={() => bump(1)}><Icon name="mdi:plus" size={24} color="primary" padding={6} borderColor="secondary" borderWidth={1} cornerRadius={20} /></Pressable>
          </HStack>
        ) : null}
      </ZStack>

      {b.failed ? <Text style="caption" color="error">{s.failed}</Text> : null}

      {showActions ? (
        <VStack spacing={8} fillWidth>
          {presetsOpen && hasPresets ? <PresetRow b={b} onDone={() => setPresetsOpen(false)} /> : null}
          <HStack spacing={8} fillWidth>
            <ModeButtons b={b} presetsOpen={presetsOpen} setPresetsOpen={setPresetsOpen} only={onlyPresets ? [] : undefined} />
          </HStack>
        </VStack>
      ) : null}
    </VStack>
  );
}

const asAction = (a: unknown, fallback: ActionConfig): ActionConfig => {
  const o = typeof a === "string" ? { action: a } : isObj(a) ? a : undefined;
  if (!o || typeof o.action !== "string") return fallback;
  return o.action === "url" || o.action === "fire-dom-event" ? { action: "none" } : (o as ActionConfig);
};

function Mini() {
  const b = useBt();
  const { config, s, id, e, a, colors } = b;
  const run = useAction();
  const [control, setControl] = useState<"temperature" | "hvac">("temperature");
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [pending, setPending] = useState<number | null>(null);
  useEffect(() => { setPending(null); }, [a.temperature]);

  const bad = invalid(b);
  if (bad) return bad;
  const name = str(config.name) ?? String(a.friendly_name ?? id);
  const tempControl = config.show_temperature_control === true && b.supportsValue;
  const hvacControl = b.hvacModes.some((m) => m === "heat" || m === "off");
  const active = tempControl && !hvacControl ? "temperature" : !tempControl ? "hvac" : control;
  const contact = b.windowOpen || b.doorOpen;
  const { state: stateColor, action: actionColor } = stateColors(b);
  const iconColor = contact ? colors.info! : b.summer ? colors.summer! : b.eco && a.eco_mode === true ? colors.eco! : b.hvacAction && b.hvacAction !== "idle" && b.hvacAction !== "off" ? colors[ACTION_MODE[b.hvacAction] ?? "off"] ?? stateColor : colors[e.state] ?? colors.off!;
  const lowActive = e.state !== "off" && !b.unavailable;
  const collapsed = config.collapsible_controls === true && !lowActive;
  const showControls = config.disable_all_buttons !== true && !collapsed && (tempControl || hvacControl);
  const hasPresets = b.presets.length > 0 && config.disable_presets !== true;
  const showPresetOnly = !showControls && hasPresets && !collapsed;

  // Texts: primary and secondary info, state with the temperature and humidity.
  const current = num(a.current_temperature);
  const status = contact ? `(${b.windowOpen ? s.windowOpen : s.doorOpen})` : b.summer ? `(${s.summer})` : "";
  const baseState = b.unavailable ? s.unavailable : b.hvacAction && b.hvacAction !== "off" ? s.action[b.hvacAction] ?? b.hvacAction : s.mode[e.state] ?? e.state;
  const extras = [[status, Number.isFinite(current) ? `${fmt(current, 0.1)} ${b.unit}` : ""].filter(Boolean).join(" "), b.humidity ?? ""].filter(Boolean);
  const stateText = extras.length ? `${baseState} ⸱ ${extras.join(" ⸱ ")}` : baseState;
  const info = (v: unknown, fallback: string) => {
    const k = typeof v === "string" ? v : fallback;
    return k === "name" ? name : k === "state" ? stateText : k === "last-changed" ? `${e.last_changed}` : k === "last-updated" ? `${e.last_updated}` : "";
  };
  const primaryText = info(config.primary_info, "name");
  const secondaryText = info(config.secondary_info, "state");
  const layoutH = config.layout === "horizontal";
  const iconNode = config.icon_type === "none" ? null : (
    <Icon name={str(config.icon) ?? ACTION_ICON[b.hvacAction ?? ""] ?? modeIcon(e.state === "off" ? "heat" : e.state)} size={26} color={b.unavailable ? "off" : iconColor}
      padding={8} background={b.unavailable ? "off" : iconColor} backgroundOpacity={0.2} cornerRadius={20} />
  );
  const badge = b.unavailable ? null : b.degraded ? "mdi:alert" : b.connection ? "mdi:wifi-strength-off-outline" : b.battery ? "mdi:battery-alert"
    : contact ? (b.windowOpen ? "mdi:window-open-variant" : "mdi:door-open") : b.summer ? "mdi:white-balance-sunny"
    : b.hvacAction && b.hvacAction !== "off" ? ACTION_ICON[b.hvacAction] : undefined;
  const badgeColor = b.degraded ? colors.warning! : b.connection || b.battery ? colors.error! : contact ? colors.info! : b.summer ? colors.summer! : actionColor ?? stateColor;

  const tap = asAction(config.tap_action, { action: "toggle" });
  const hold = asAction(config.hold_action, { action: "more-info" });
  const dbl = asAction(config.double_tap_action, { action: "none" });
  const doIt = (act: ActionConfig) => () => { run({ ...act, entity: str(act.entity) ?? id }, id).catch(() => {}); };

  const min = b.min, max = b.max, step = b.step;
  const value = pending ?? num(a.temperature);
  const bump = (dir: 1 | -1) => {
    const v = snap((Number.isFinite(value) ? value : min) + dir * step, min, max, step);
    setPending(v);
    b.send("climate", "set_temperature", { temperature: v });
  };

  const head = (
    <HStack spacing={12} align="center" fillWidth>
      {iconNode}
      <VStack spacing={2} align="leading">
        {primaryText ? <Text weight="medium" lineLimit={1}>{primaryText}</Text> : null}
        {secondaryText ? <Text style="caption" color="secondary" lineLimit={1}>{secondaryText}</Text> : null}
      </VStack>
      <Spacer />
      {badge ? <Icon name={badge} size={16} color={badgeColor} /> : null}
    </HStack>
  );
  const controlsRow = (
    <HStack spacing={8} align="center" fillWidth>
      {active === "temperature" ? (
        <HStack spacing={10} align="center" fillWidth>
          <Pressable accessibilityLabel={s.minus} disabled={b.unavailable} onPress={() => bump(-1)}><Icon name="mdi:minus" size={22} color="primary" padding={8} background="secondary" cornerRadius={12} /></Pressable>
          <Spacer />
          <Text size={22} weight="semibold" monospacedDigit>{Number.isFinite(value) ? `${fmt(value, step)} ${b.unit}` : "—"}</Text>
          <Spacer />
          <Pressable accessibilityLabel={s.plus} disabled={b.unavailable} onPress={() => bump(1)}><Icon name="mdi:plus" size={22} color="primary" padding={8} background="secondary" cornerRadius={12} /></Pressable>
        </HStack>
      ) : (
        <HStack spacing={8} fillWidth>
          <ModeButtons b={b} presetsOpen={presetsOpen} setPresetsOpen={setPresetsOpen} only={["heat", "off"]} hvacOnly />
          {hasPresets ? <PresetsSlot b={b} presetsOpen={presetsOpen} setPresetsOpen={setPresetsOpen} /> : null}
        </HStack>
      )}
      {tempControl && hvacControl ? (
        <Pressable accessibilityLabel={active === "temperature" ? s.hvacModes : s.temperature} onPress={() => setControl(active === "temperature" ? "hvac" : "temperature")}>
          <Icon name={active === "temperature" ? "mdi:thermostat" : "mdi:thermometer"} size={22} color="secondary" padding={8} background="secondary" cornerRadius={12} />
        </Pressable>
      ) : null}
    </HStack>
  );
  return (
    <VStack spacing={10} align="leading" fillWidth>
      <Pressable accessibilityLabel={name} fillWidth onPress={tap.action === "none" ? undefined : doIt(tap)} onLongPress={hold.action === "none" ? undefined : doIt(hold)}
        onDoubleTap={dbl.action === "none" ? undefined : doIt(dbl)}>{head}</Pressable>
      {b.failed ? <Text style="caption" color="error">{s.failed}</Text> : null}
      {presetsOpen && hasPresets ? <PresetRow b={b} onDone={() => setPresetsOpen(false)} /> : null}
      {showControls ? (layoutH ? controlsRow : controlsRow) : showPresetOnly ? <HStack spacing={8} fillWidth><PresetsSlot b={b} presetsOpen={presetsOpen} setPresetsOpen={setPresetsOpen} /></HStack> : null}
    </VStack>
  );
}

/** The presets button of the mini card. */
function PresetsSlot({ b, presetsOpen, setPresetsOpen }: { b: Bt; presetsOpen: boolean; setPresetsOpen: (v: boolean) => void }) {
  const c = b.preset ? b.colors[b.preset] ?? b.colors.grey! : b.colors.grey!;
  return (
    <Pressable accessibilityLabel={b.s.presets} disabled={b.unavailable} fillWidth onPress={() => { if (b.presets.length === 1) b.setMode(b.presets[0]!); else setPresetsOpen(!presetsOpen); }}>
      <HStack fillWidth height={40} cornerRadius={12} background={b.preset ? c : "none"} backgroundOpacity={0.2} align="center">
        <Spacer /><Icon name={modeIcon(b.preset ?? "none")} size={22} color={b.unavailable ? "off" : b.preset ? c : b.colors.grey!} /><Spacer />
      </HStack>
    </Pressable>
  );
}

export default function BetterThermostat() {
  const config = useConfig<Cfg>();
  return String(config.type ?? "").includes("mini") ? <Mini /> : <Normal />;
}

