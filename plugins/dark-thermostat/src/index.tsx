import { useEffect, useRef, useState } from "react";
import { HStack, Icon, Path, Pressable, Text, VStack, ZStack, arcPath, useAction, useConfig, useEntity, useLayout, useLocale, useService, useTheme } from "@homatic/sdk";
import type { JSONValue } from "@homatic/sdk";
import { PRESET_DEFAULT, PRESET_ICON, SKINS, actionOf, clamp, finite, formatTemp, hex, isObj, num, palette, round3, snap, str, valueAt, type Colors, type Skin } from "./model.ts";
import { strings } from "./strings.ts";

type Cfg = Record<string, JSONValue>;
interface Draft { single?: number; low?: number; high?: number }

export default function DarkThermostat() {
  const config = useConfig<Cfg>();
  const { language } = useLocale();
  const s = strings(language);
  const { colorScheme } = useTheme();
  const layout = useLayout();
  const id = str(config.entity);
  const e = useEntity(id);
  const ambient = useEntity(str(config.ambient_temperature));
  const statusEntity = useEntity(str(config.status_entity));
  const call = useService();
  const run = useAction();

  const [edit, setEdit] = useState(false);
  const [touch, setTouch] = useState(0);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [dirty, setDirty] = useState(false);
  const [which, setWhich] = useState<"low" | "high">("low");
  const [failed, setFailed] = useState(false);
  const draftRef = useRef<Draft | null>(null);
  draftRef.current = draft;

  const pendingMs = Math.max(0, num(config.pending) >= 0 ? num(config.pending) : 3) * 1000;
  const editMs = Math.max(pendingMs, 1000, (num(config.edit_timeout) >= 0 ? num(config.edit_timeout) * 1000 : pendingMs));
  const mode = e.state;

  // A change waiting to be sent is dropped when the HVAC mode changes: the same number means something else.
  useEffect(() => { setDraft(null); setDirty(false); }, [mode]);

  const commit = (d: Draft) => {
    setDirty(false);
    const data: Record<string, JSONValue> = d.single !== undefined ? { temperature: d.single } : { target_temp_low: d.low as number, target_temp_high: d.high as number };
    call("climate", "set_temperature", data, { entity_id: id! }).catch(() => { setDraft(null); setFailed(true); });
  };
  useEffect(() => {
    if (!dirty || !draftRef.current) return;
    const t = setTimeout(() => { if (draftRef.current) commit(draftRef.current); }, pendingMs);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty, draft]);
  useEffect(() => {
    if (!edit) return;
    const t = setTimeout(() => { setEdit(false); if (!dirty) setDraft(null); }, editMs);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edit, touch, dirty]);

  if (!id) return <Text color="error">{s.noEntity}</Text>;
  if (!id.startsWith("climate.")) return <Text color="error">{s.notClimate(id)}</Text>;
  if (e.state === "unavailable" && Object.keys(e.attributes).length === 0) return <Text color="warning">{s.notFound(id)}</Text>;

  const a = e.attributes;
  const unavailable = e.state === "unavailable";
  const readonly = config.readonly === true || unavailable;
  const dual = mode === "heat_cool" && finite(num(a.target_temp_low), num(a.target_temp_high));
  const hasSetpoint = dual || finite(num(a.temperature));
  const step = Math.max(0.01, num(config.step) > 0 ? num(config.step) : num(a.target_temp_step) > 0 ? num(a.target_temp_step) : num(a.target_temperature_step) > 0 ? num(a.target_temperature_step) : 0.5);
  const lo = finite(num(config.range_min)) ? num(config.range_min) : finite(num(a.min_temp)) ? num(a.min_temp) : 7;
  const hi = finite(num(config.range_max)) ? num(config.range_max) : finite(num(a.max_temp)) ? num(a.max_temp) : 35;
  const idle = Math.max(0, num(config.idle_zone) || 0);
  const ambientNum = num(ambient.state);
  const current = str(config.ambient_temperature) && Number.isFinite(ambientNum) ? ambientNum : num(a.current_temperature);
  const hasCurrent = Number.isFinite(current);
  const singleNow = num(a.temperature), lowNow = num(a.target_temp_low), highNow = num(a.target_temp_high);
  const shown: Draft = draft && (edit || dirty) ? draft : dual ? { low: lowNow, high: highNow } : { single: singleNow };
  const action = actionOf(a, mode, current, dual ? NaN : singleNow);

  const skin: Skin = SKINS.includes(config.skin as Skin) ? (config.skin as Skin) : "auto";
  const cc = isObj(config.colors) ? config.colors : {};
  const colors: Colors = { heating: hex(cc.heating), cooling: hex(cc.cooling), idle: hex(cc.idle), off: hex(cc.off), text: hex(cc.text) };
  const pal = palette(skin, unavailable ? "off" : action, unavailable ? "off" : mode, colorScheme, colors);

  // Geometry (the viewBox is `diameter` wide; everything is relative to it).
  const D = clamp(num(config.diameter) > 0 ? num(config.diameter) : 400, 100, 2000);
  const cx = D / 2;
  const rTick = D * 0.425;
  const tickDeg = clamp(num(config.tick_degrees) > 0 ? num(config.tick_degrees) : 300, 60, 340);
  const numTicks = Math.round(clamp(num(config.num_ticks) > 0 ? num(config.num_ticks) : 150, 10, 400));
  const showTicks = config.show_ticks !== false;
  const size = Math.round(clamp(layout.width - 24, 160, 300));
  const unit = size / D;
  const start = -tickDeg / 2;
  const frac = (v: number) => clamp((v - lo) / (hi - lo), 0, 1);
  const angleOf = (v: number) => start + frac(v) * tickDeg;
  const period = ((rTick * tickDeg * Math.PI) / 180) / numTicks;
  const ring = arcPath(cx, cx, rTick, start, start + tickDeg);
  const tickWidth = D * 0.04;
  const dash = [round3(period * 0.35), round3(period * 0.65)];
  const pointerAt = (v: number) => arcPath(cx, cx, rTick, angleOf(v) - 1.4, angleOf(v) + 1.4);

  // The active arc runs between the current temperature and the setpoint (or between the two setpoints).
  const sp = dual ? [shown.low as number, shown.high as number] : [shown.single as number];
  let on: [number, number] | undefined;
  if (hasSetpoint && finite(...sp)) {
    if (dual) on = [frac(sp[0]!), frac(sp[1]!)];
    else if (hasCurrent && action !== "off" && action !== "idle") on = [Math.min(frac(current), frac(sp[0]!)), Math.max(frac(current), frac(sp[0]!))];
  }

  const bump = (dir: 1 | -1) => {
    if (readonly || !hasSetpoint) return;
    const d: Draft = { ...shown };
    const key = dual ? which : "single";
    const base = (d as Record<string, number>)[key]!;
    let next = clamp(round3(snap(base, step) + dir * step), lo, hi);
    if (dual && key === "low") next = Math.min(next, (d.high as number) - idle);
    if (dual && key === "high") next = Math.max(next, (d.low as number) + idle);
    if (next === base) return;
    (d as Record<string, number>)[key] = next;
    change(d);
  };
  const change = (d: Draft) => {
    setFailed(false);
    setDraft(d);
    setTouch((n) => n + 1);
    setEdit(true);
    if (pendingMs === 0) commit(d); else setDirty(true);
  };
  const onTap = ({ x, y }: { x: number; y: number }) => {
    if (readonly) return;
    setTouch((n) => n + 1);
    if (!edit || !hasSetpoint) { setEdit(true); return; }
    const hit = valueAt(x, y, { min: lo, max: hi, tickDeg });
    if (!hit.ring) return;
    const v = clamp(round3(snap(hit.value, step)), lo, hi);
    const d: Draft = { ...shown };
    if (dual) {
      const pickLow = Math.abs(v - (shown.low as number)) <= Math.abs(v - (shown.high as number));
      setWhich(pickLow ? "low" : "high");
      if (pickLow) d.low = Math.min(v, (shown.high as number) - idle); else d.high = Math.max(v, (shown.low as number) + idle);
    } else d.single = v;
    change(d);
  };

  // Text.
  const name = config.name === false || config.hide_name === true ? undefined : str(config.name) ?? String(a.friendly_name ?? id);
  const statusRaw = str(config.status_entity) && statusEntity.state !== "unavailable" ? statusEntity.state : undefined;
  const statusUnit = str(config.status_entity) && typeof statusEntity.attributes.unit_of_measurement === "string" ? ` ${statusEntity.attributes.unit_of_measurement}` : "";
  const status = unavailable ? s.unavailable : statusRaw !== undefined ? `${statusRaw}${statusUnit}` : s.action[action] ?? action;
  const primaryCurrent = config.show_current_as_primary !== false;
  const fmt = (v: number) => formatTemp(v, step);
  const setpointText = dual ? `${fmt(shown.low as number)} – ${fmt(shown.high as number)}` : fmt(shown.single as number);
  const currentText = hasCurrent ? fmt(current) : "";
  // The setpoint takes the middle while editing: it is the value the chevrons change.
  const middleIsSetpoint = edit || !primaryCurrent || !hasCurrent;
  const middleText = middleIsSetpoint && hasSetpoint ? setpointText : currentText;
  const showWarning = !hasCurrent && !(edit && hasSetpoint) && !unavailable;
  // A notch smaller while editing, so the chevrons clear the current temperature on the rim; and never wider than
  // the inside of the ticks ("19.0 – 24.0").
  const inner = 2 * (rTick - tickWidth) * unit * 0.85;
  const bigSize = Math.round(clamp(Math.min(size * (dual && middleIsSetpoint ? 0.15 : edit ? 0.19 : 0.22), inner / (0.6 * Math.max(4, middleText.length))), 24, 72));
  const rimSize = Math.round(clamp(size * 0.075, 11, 22));
  // The other temperature rides the rim at its pointer.
  const rimValue = middleIsSetpoint ? (hasCurrent ? current : NaN) : dual ? NaN : (shown.single as number);
  const rimAngle = finite(rimValue) ? ((angleOf(rimValue) * Math.PI) / 180) : 0;
  // Just inside the ticks, clear of the centre column (status, chevrons and the big number while editing).
  const rimR = (rTick - tickWidth / 2) * unit - rimSize * 0.8;
  const rimText = finite(rimValue) ? fmt(rimValue) : "";

  const presetKey = typeof a.preset_mode === "string" ? a.preset_mode : undefined;
  const mapped = isObj(config.preset_icons) && presetKey ? str(config.preset_icons[presetKey]) : undefined;
  const presetIcon = presetKey ? PRESET_ICON[mapped ?? PRESET_DEFAULT[presetKey] ?? ""] : undefined;
  const features = num(a.supported_features);
  const canPower = finite(features) ? (features & 384) !== 0 || Array.isArray(a.hvac_modes) && (a.hvac_modes as unknown[]).includes("off") : true;
  const showPower = config.show_power_toggle !== false && canPower;
  const chevron = Math.round(clamp(size * 0.13, 26, 44));
  const touchPad = layout.width < 260 ? 10 : 4;

  const dialTree = (
    <ZStack width={size} height={size}>
      <Pressable width={size} height={size} accessibilityLabel={s.dial} disabled={readonly}
        onTapLocation={onTap} onDragLocation={(p) => { if (edit && hasSetpoint) onTap(p); }} onLongPress={() => { run({ action: "more-info" }, id).catch(() => {}); }}>
        <ZStack width={size} height={size}>
          {pal.disc !== "none" ? <Path d={arcPath(cx, cx, D * 0.5, 0, 360)} viewBox={`0 0 ${D} ${D}`} fill={pal.disc} width={size} height={size} /> : null}
          {showTicks ? <Path d={ring} viewBox={`0 0 ${D} ${D}`} stroke={pal.tickOff} strokeWidth={tickWidth} dash={dash} width={size} height={size} /> : null}
          {showTicks && on ? <Path d={ring} viewBox={`0 0 ${D} ${D}`} stroke={pal.tickOn} strokeWidth={tickWidth} dash={dash} trimStart={on[0]} trimEnd={on[1]} width={size} height={size} /> : null}
          {hasSetpoint && finite(...sp) ? sp.map((v, i) => <Path key={i} d={pointerAt(v)} viewBox={`0 0 ${D} ${D}`} stroke={pal.pointer} strokeWidth={tickWidth * 1.9} width={size} height={size} />) : null}
        </ZStack>
      </Pressable>
      <VStack spacing={2} align="center">
        {name && !edit ? <Text style="caption" color={pal.sub} lineLimit={1}>{name}</Text> : null}
        {/* While editing the chevrons take the status line's room, below the current temperature on the rim. */}
        {edit && hasSetpoint && !readonly ? null : <Text style="caption" color={pal.sub} lineLimit={1}>{status}</Text>}
        {edit && hasSetpoint && !readonly ? (
          <Pressable accessibilityLabel={s.up} padding={touchPad} onPress={() => bump(1)}><Icon name="mdi:chevron-up" size={chevron} color={pal.text} /></Pressable>
        ) : null}
        {showWarning ? <Icon name="mdi:alert-outline" size={Math.round(bigSize * 0.9)} color={pal.text} /> : <Text size={bigSize} weight="semibold" color={pal.text} lineLimit={1} monospacedDigit>{middleText}</Text>}
        {dual && !middleIsSetpoint ? <Text style="caption" color={pal.sub} lineLimit={1} monospacedDigit>{setpointText}</Text> : null}
        {dual && edit ? (
          <HStack spacing={8}>
            <Pressable accessibilityLabel={s.low} padding={4} onPress={() => setWhich("low")}><Text style="caption" weight={which === "low" ? "bold" : "regular"} color={pal.text}>{s.low}</Text></Pressable>
            <Pressable accessibilityLabel={s.high} padding={4} onPress={() => setWhich("high")}><Text style="caption" weight={which === "high" ? "bold" : "regular"} color={pal.text}>{s.high}</Text></Pressable>
          </HStack>
        ) : null}
        {edit && hasSetpoint && !readonly ? (
          <Pressable accessibilityLabel={s.down} padding={touchPad} onPress={() => bump(-1)}><Icon name="mdi:chevron-down" size={chevron} color={pal.text} /></Pressable>
        ) : null}
      </VStack>
      {rimText !== "" ? <Text size={rimSize} weight="medium" color={pal.sub} offsetX={Math.round(rimR * Math.sin(rimAngle))} offsetY={Math.round(-rimR * Math.cos(rimAngle))}>{rimText}</Text> : null}
      {presetIcon && config.show_preset_indicator !== false ? <Icon name={presetIcon} size={Math.round(size * 0.08)} color={pal.sub} offsetY={Math.round(size * 0.4)} offsetX={Math.round(-size * 0.17)} /> : null}
      {showPower ? (
        <Pressable accessibilityLabel={s.power} disabled={readonly} padding={4} offsetY={Math.round(size * 0.4)}
          onPress={() => { setFailed(false); call("climate", mode === "off" ? "turn_on" : "turn_off", {}, { entity_id: id }).catch(() => setFailed(true)); }}>
          <Icon name="mdi:power" size={Math.round(size * 0.1)} color={mode === "off" ? pal.sub : pal.text} />
        </Pressable>
      ) : null}
    </ZStack>
  );

  return (
    <VStack spacing={6} align="center" fillWidth>
      {dialTree}
      {failed ? <Text style="caption" color="error">{s.failed}</Text> : null}
    </VStack>
  );
}
