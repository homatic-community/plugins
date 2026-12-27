import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  HStack, Icon, Path, Pressable, Progress, Spacer, Text, VStack, ZStack, arcPath, entityIcon, stateActive,
  useAction, useConfig, useEntity, useLayout, useLocale, useNow, useService, type HassEntity,
} from "@homatic/sdk";
import {
  ACTIVE, COLORS, HANDLED, IN_CYCLE, alertRaised, canonOf, cleanProgram, controlCall, entry, formatValue, hhmm, list, num,
  remainingSeconds, stepOf, type Canon, type Cfg, type Step,
} from "./model.ts";
import { strings, type Strings } from "./strings.ts";
import { TYPES, detectType } from "./types.ts";

type Kind = "start" | "pause" | "resume" | "stop" | "toggle";
interface Line { key: string; icon: string; label: string; value: string; color?: string; entity?: string }

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);
const isOff = (v: unknown) => v === false || v === "off";
const dur = (s: Strings, secs: number) => (secs < 60 ? s.durS(secs) : s.dur(Math.floor(secs / 3600), Math.floor((secs % 3600) / 60)));
const ring = arcPath(50, 50, 44, 0, 360);
const inner = arcPath(50, 50, 36, 0, 360);
const disc = arcPath(50, 50, 48, 0, 360, { inner: 0 });

/** Up to 8 extra entities the card config names, read in one place so hooks stay in a fixed order. */
function useEntities8(ids: (string | undefined)[]): HassEntity[] {
  const padded = [...ids.slice(0, 8), ...Array(Math.max(0, 8 - ids.length)).fill(undefined)];
  return padded.map((id) => useEntity(id)); // eslint-disable-line react-hooks/rules-of-hooks -- fixed length
}

export default function ApplianceCard() {
  const cfg = useConfig<Cfg>();
  const { language: appLang, uses24h } = useLocale();
  const language = str(cfg.language) && cfg.language !== "auto" ? String(cfg.language) : appLang;
  const s = strings(language);
  const now = useNow(30_000);
  const { width } = useLayout();
  const run = useAction();
  const call = useService();

  const stateId = str(cfg.state_entity);
  const powerId = str(cfg.power_entity);
  const se = useEntity(stateId);
  const pe = useEntity(powerId);
  const toggleE = useEntity(str(cfg.toggle_entity));
  const programE = useEntity(str(cfg.program_entity));
  const activeProgramE = useEntity(str(cfg.active_program_entity));
  const remainingE = useEntity(str(cfg.remaining_time_entity));
  const progressE = useEntity(str(cfg.progress_entity));
  const delayE = useEntity(str(cfg.delay_entity));
  const doorE = useEntity(str(cfg.door_entity));
  const phaseE = useEntity(str(cfg.phase_entity));
  const curTempE = useEntity(str(cfg.current_temperature_entity));
  const tgtTempE = useEntity(str(cfg.target_temperature_entity));
  const energyE = useEntity(str(cfg.energy_entity));
  const priceE = useEntity(typeof cfg.energy_price === "string" ? cfg.energy_price : undefined);
  const connE = useEntity(str(cfg.connectivity_entity));
  const alertsE = useEntity(str(cfg.alerts_entity));
  const controlE = { start: useEntity(str(cfg.start_entity)), pause: useEntity(str(cfg.pause_entity)), resume: useEntity(str(cfg.resume_entity)), stop: useEntity(str(cfg.stop_entity)), toggle: toggleE };

  // Type-specific `*_entity` keys the card has no special drawing for become lines, in config order.
  const genericKeys = Object.keys(cfg).filter((k) => k.endsWith("_entity") && !HANDLED.has(k) && str(cfg[k])).slice(0, 8);
  const genericE = useEntities8(genericKeys.map((k) => str(cfg[k])));
  const infos = list(cfg.info_entities).map(entry).filter((x): x is NonNullable<typeof x> => !!x).slice(0, 8);
  const infoE = useEntities8(infos.map((i) => i.entity));
  const alertDefs = list(cfg.alerts_entities).map(entry).filter((x): x is NonNullable<typeof x> => !!x).slice(0, 8);
  const alertE = useEntities8(alertDefs.map((a) => a.entity));
  const corners = list(cfg.corner_entities).map(entry).filter((x): x is NonNullable<typeof x> => !!x).slice(0, 4);
  const cornerE = useEntities8(corners.map((c) => c.entity));

  const seenRunning = useRef(false);
  const [armed, setArmed] = useState<string | undefined>();
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(undefined), 3000);
    return () => clearTimeout(t);
  }, [armed]);

  const friendly = str(cfg.name) ?? str(se.attributes.friendly_name) ?? str(pe.attributes.friendly_name);
  const type = detectType(cfg.appliance_type, stateId ?? powerId ?? "", friendly ?? "");
  const t = TYPES[type]!;
  const name = friendly ?? s.types[type] ?? type;

  if (!stateId && !powerId) {
    return <VStack spacing={6} align="leading" fillWidth><Text style="headline">{name}</Text><Text style="caption" color="error">{s.missing}</Text></VStack>;
  }

  // State: the entity's own word, or what a smart plug's meter says.
  const stateDomain = stateId?.split(".")[0] ?? "";
  let { canon, step } = stateId ? canonOf(se, cfg.state_map as Record<string, unknown> | undefined) : { canon: "idle" as Canon, step: undefined as Step | undefined };
  const watts = num(pe.state);
  const plugRead = powerId !== undefined && watts !== undefined && cfg.source !== "integration" && (
    cfg.source === "plug" || !stateId || stateId === powerId || ["switch", "input_boolean", "sensor"].includes(stateDomain) ||
    (cfg.power_on_threshold !== undefined && ["on", "off", "idle", "standby", "unavailable"].includes(canon))
  );
  if (plugRead) {
    const switchedOff = stateId && stateId !== powerId && stateDomain !== "sensor" && canon === "off";
    const thr = num(cfg.power_on_threshold) ?? t.watts ?? 10;
    if (switchedOff) canon = "off";
    else if (watts! > thr) {
      canon = "running";
      if (type === "washer" || type === "dishwasher") step = watts! >= (num(cfg.heat_threshold) ?? 1000) ? "heating" : type === "washer" && watts! >= (num(cfg.spin_threshold) ?? 200) ? "spinning" : "washing";
      else if (type === "dryer") step = watts! >= (num(cfg.heat_threshold) ?? 600) ? "drying" : "cooling";
      else if (!t.cycle) canon = type === "kettle" || type === "iron" || type === "water_heater" || type === "space_heater" ? "heating" : "on";
    } else canon = seenRunning.current && t.cycle ? "done" : stateId && stateId !== powerId && stateDomain !== "sensor" ? "standby" : "off";
  }
  if (canon === "running" || IN_CYCLE.has(canon)) seenRunning.current = true;
  else if (canon === "off") seenRunning.current = false;
  if (!plugRead && canon === "on" && t.cycle) canon = "idle";
  const toggleOff = str(cfg.toggle_entity) && toggleE.state === "off";
  if (toggleOff && cfg.hide_when_off === true) canon = "off";
  if (!step && IN_CYCLE.has(canon) && str(cfg.phase_entity) && phaseE.state !== "unavailable") {
    const pm = cfg.phase_map as Record<string, unknown> | undefined;
    const mapped = pm?.[phaseE.state] ?? pm?.[String(num(phaseE.state) ?? "")];
    step = stepOf(String(mapped ?? phaseE.state));
  }
  const phaseWords = IN_CYCLE.has(canon) && str(cfg.phase_entity) && !step && phaseE.state !== "unavailable" ? cleanProgram(String((cfg.phase_map as Cfg | undefined)?.[phaseE.state] ?? phaseE.state)) : undefined;

  // Delayed start counts down.
  const delaySecs = str(cfg.delay_entity) ? remainingSeconds(delayE, undefined, now) : undefined;
  if (delaySecs && delaySecs > 0 && ["idle", "on", "standby", "delayed"].includes(canon)) canon = "delayed";

  const color = COLORS[canon] ?? (canon === "unavailable" ? "off" : "secondary");
  const active = ACTIVE.has(canon);
  const cycle = IN_CYCLE.has(canon);

  // Time left and progress.
  const remSecs = str(cfg.remaining_time_entity) && (cfg.remaining_time_hide_when_idle !== true || cycle) ? remainingSeconds(remainingE, cfg.remaining_time_unit, now) : undefined;
  let progress: number | undefined = num(progressE.state) !== undefined ? Math.max(0, Math.min(1, num(progressE.state)! / 100)) : undefined;
  if (progress === undefined && cycle && remSecs !== undefined) {
    const start = Date.parse(se.last_changed ?? "");
    const elapsed = Number.isFinite(start) ? (now - start) / 1000 : 0;
    if (elapsed > 0 && elapsed + remSecs > 0) progress = Math.max(0, Math.min(1, elapsed / (elapsed + remSecs)));
  }
  if (canon === "done") progress = 1;
  if (!cycle && canon !== "done") progress = progress !== undefined && str(cfg.progress_entity) && canon !== "off" && canon !== "idle" ? progress : undefined;

  // State line. A plain reading (a fridge's probe as its state entity) shows the reading.
  const reading = !plugRead && stateDomain === "sensor" && num(se.state) !== undefined && !cfg.state_map && !t.cycle;
  let stateText = reading ? formatValue(se, { on: s.on, off: s.off, language }) : cfg.state_show_raw === true && stateId ? String(se.state) : step ? s.steps[step]! : phaseWords ?? s.states[canon] ?? canon;
  if (cfg.show_state_duration === true && stateId) {
    const since = Date.parse(se.last_changed ?? "");
    if (Number.isFinite(since) && now > since) {
      const secs = Math.round((now - since) / 1000);
      stateText += ` · ${secs >= 86400 ? `${Math.floor(secs / 86400)}d ${Math.floor((secs % 86400) / 3600)}h` : dur(s, secs)}`;
    }
  }

  // Lines.
  const lines: Line[] = [];
  const fv = (e: HassEntity, o: { hideUnit?: boolean; valueMap?: Record<string, unknown> } = {}) => formatValue(e, { ...o, on: s.on, off: s.off, language });
  const usable = (e: HassEntity) => !["unavailable", "unknown", "", "none", "None"].includes(String(e.state ?? ""));
  const progSrc = cycle && usable(activeProgramE) ? activeProgramE : programE;
  if ((str(cfg.program_entity) || str(cfg.active_program_entity)) && usable(progSrc)) {
    lines.push({ key: "program", icon: "mdi:format-list-bulleted", label: s.lines.program!, value: cfg.program_format === "raw" ? String(progSrc.state) : cleanProgram(String(progSrc.state)), entity: progSrc.entity_id });
  }
  if (remSecs !== undefined && remSecs > 0 && canon !== "done" && canon !== "off") {
    // Between cycles the time is the program's length: no finish time yet.
    const end = cycle && cfg.remaining_time_split !== true ? ` · ${s.endsAt(hhmm(now + remSecs * 1000, uses24h))}` : "";
    lines.push({ key: "remaining", icon: "mdi:timer-sand", label: s.lines.remaining!, value: `${dur(s, remSecs)}${end}`, entity: remainingE.entity_id });
  }
  if (canon === "delayed" && delaySecs) {
    lines.push({ key: "delay", icon: "mdi:timer-outline", label: s.lines.delay!, value: `${dur(s, delaySecs)} · ${s.startsAt(hhmm(now + delaySecs * 1000, uses24h))}`, color: COLORS.delayed, entity: delayE.entity_id });
  }
  if (str(cfg.door_entity) && usable(doorE) && cfg.door_hide_in_list !== true && cfg.door_corner !== true) {
    const openStates = list(cfg.door_open_state).map(String);
    let open = openStates.length ? openStates.includes(doorE.state) : ["on", "open", "opened", "true"].includes(doorE.state.toLowerCase()) || /\.open$/i.test(doorE.state);
    if (cfg.door_invert === true) open = !open;
    lines.push({ key: "door", icon: open ? "mdi:door-open" : "mdi:door-closed", label: s.lines.door!, value: open ? s.open : s.closed, color: open ? "warning" : undefined, entity: doorE.entity_id });
  }
  if (usable(curTempE) || usable(tgtTempE)) {
    const value = usable(curTempE) && usable(tgtTempE) ? `${fv(curTempE, { hideUnit: true })} / ${fv(tgtTempE)}` : fv(usable(curTempE) ? curTempE : tgtTempE);
    lines.push({ key: "temperature", icon: "mdi:thermometer", label: s.lines.temperature!, value, entity: (usable(curTempE) ? curTempE : tgtTempE).entity_id });
  }
  const devicePrefix = (str(se.attributes.friendly_name) ?? "").toLowerCase();
  genericKeys.forEach((k, i) => {
    const e = genericE[i]!;
    if (!usable(e)) return;
    const base = k.replace(/_entity$/, "");
    let label = s.lines[base];
    if (!label) {
      const fn = str(e.attributes.friendly_name) ?? base.replace(/_/g, " ");
      const cut = devicePrefix && fn.toLowerCase().startsWith(devicePrefix) ? fn.slice(devicePrefix.length).trim() : fn;
      label = cut ? cut.charAt(0).toUpperCase() + cut.slice(1) : fn;
    }
    lines.push({ key: base, icon: entityIcon(e), label, value: fv(e), entity: e.entity_id });
  });
  infos.forEach((info, i) => {
    const e = infoE[i]!;
    const on = stateActive(e);
    const c = on ? str(info.color_on) : e.state === "off" ? str(info.color_off) : undefined;
    lines.push({
      key: info.entity, icon: str(info.icon) ?? entityIcon(e), label: str(info.label) ?? str(e.attributes.friendly_name) ?? info.entity,
      value: usable(e) ? fv(e, { hideUnit: info.hide_unit === true, valueMap: info.value_map as Record<string, unknown> | undefined }) : "—",
      color: c ?? (on && cfg.info_state_color !== false ? "on" : undefined), entity: info.entity,
    });
  });
  if (powerId && watts !== undefined && type !== "solar") lines.push({ key: "power", icon: str(cfg.power_icon) ?? "mdi:flash", label: s.lines.power!, value: fv(pe), entity: powerId });
  if (str(cfg.energy_entity) && usable(energyE)) {
    lines.push({ key: "energy", icon: "mdi:lightning-bolt", label: s.lines.energy!, value: fv(energyE), entity: energyE.entity_id });
    const kwh = (num(energyE.state) ?? 0) / (String(energyE.attributes.unit_of_measurement ?? "").toLowerCase() === "wh" ? 1000 : 1);
    const price = typeof cfg.energy_price === "number" ? cfg.energy_price : num(priceE.state);
    if (price !== undefined) {
      const unit = String(priceE.attributes.unit_of_measurement ?? "").split("/")[0]?.trim();
      lines.push({ key: "cost", icon: "mdi:cash", label: s.lines.cost!, value: `${(kwh * price).toFixed(2)}${unit ? ` ${unit}` : ""}` });
    }
  }
  const order = list(cfg.lines_order).map(String);
  const hidden = new Set(list(cfg.hidden_lines).map(String));
  const shown = lines
    .filter((l) => !hidden.has(l.key))
    .map((l, i) => ({ l, i, o: order.indexOf(l.key) }))
    .sort((a, b) => (a.o < 0 ? 1e3 + a.i : a.o) - (b.o < 0 ? 1e3 + b.i : b.o))
    .map((x) => x.l);

  // Alerts.
  const alerts: string[] = [];
  alertDefs.forEach((a, i) => {
    const r = alertRaised(alertE[i]!);
    if (r !== undefined) alerts.push(str(a.label) ?? (r || str(alertE[i]!.attributes.friendly_name) || a.entity));
  });
  if (str(cfg.alerts_entity)) {
    for (const [k, v] of Object.entries(alertsE.attributes)) if (v === true || v === "on" || v === "active") alerts.push(cleanProgram(k));
  }

  // Controls.
  const kinds: Kind[] = (["start", "pause", "resume", "stop", "toggle"] as Kind[]).filter((k) => str(cfg[`${k}_entity`]) && (cfg.show_unavailable_controls === true || controlE[k].state !== "unavailable"));
  const always = cfg.controls_always === true;
  const visible = kinds.filter((k) => {
    if (always) return true;
    if (k === "toggle") return cfg.toggle_hide_when_off !== true || canon !== "off";
    if (toggleOff) return false;
    if (k === "start") return !cycle && canon !== "delayed";
    if (k === "pause") return cycle && canon !== "paused";
    if (k === "resume") return canon === "paused";
    return cycle || canon === "delayed";
  });
  const activation = cfg.controls_activation === false ? "off" : String(cfg.controls_activation ?? "tap");
  const fire = (k: Kind) => {
    const id = String(cfg[`${k}_entity`]);
    const c = controlCall(id, k, controlE[k], cfg);
    if (!c) { void run({ action: "more-info" }, id).catch(() => {}); return; }
    if (c.domain === "homeassistant") { void run({ action: "toggle" }, id).catch(() => {}); return; }
    void call(c.domain, c.service, c.data, { entity_id: id }).catch(() => {});
  };
  const pressControl = (k: Kind) => {
    if (activation === "off" || activation === "hold") return;
    if (activation === "confirm" && armed !== k) { setArmed(k); return; }
    setArmed(undefined);
    fire(k);
  };
  const ICON: Record<Kind, string> = { start: "mdi:play", pause: "mdi:pause", resume: "mdi:play-pause", stop: "mdi:stop", toggle: toggleE.state === "on" ? str(cfg.toggle_icon_on) ?? str(cfg.toggle_icon) ?? "mdi:power" : str(cfg.toggle_icon) ?? "mdi:power" };
  const controlRow = cfg.show_controls === false || visible.length === 0 ? null : (
    <HStack spacing={8} fillWidth>
      {visible.map((k) => {
        const hot = armed === k;
        const on = k === "toggle" && toggleE.state === "on";
        return (
          <Pressable key={k} fillWidth onPress={() => pressControl(k)} onLongPress={activation === "hold" ? () => fire(k) : activation === "off" ? () => void run({ action: "more-info" }, String(cfg[`${k}_entity`])).catch(() => {}) : undefined}
            background={hot ? "error" : on ? "on" : "secondary"} backgroundOpacity={hot ? 0.25 : 0.12} cornerRadius={12} padding={8} accessibilityLabel={s.controls[k]}>
            <HStack spacing={6} align="center" fillWidth>
              <Spacer />
              <Icon name={str(cfg[`${k}_icon`]) ?? ICON[k]} size={18} color={hot ? "error" : on ? "on" : "primary"} />
              {visible.length > 3 && !hot ? null : <Text style="subheadline" weight="medium" lineLimit={1} color={hot ? "error" : "primary"}>{hot ? s.tapAgain : s.controls[k]!}</Text>}
              <Spacer />
            </HStack>
          </Pressable>
        );
      })}
    </HStack>
  );

  // Corner icons: connectivity, the door as an icon, switches and buttons.
  const cornerIcons: ReactNode[] = [];
  if (str(cfg.connectivity_entity)) {
    const ok = connE.state === String(cfg.connectivity_connected_state ?? "on");
    cornerIcons.push(<Icon key="conn" name={ok ? "mdi:wifi" : "mdi:wifi-off"} size={18} color={ok ? "secondary" : "warning"} />);
  }
  if (cfg.door_corner === true && str(cfg.door_entity)) {
    let open = ["on", "open", "true"].includes(doorE.state.toLowerCase());
    if (cfg.door_invert === true) open = !open;
    cornerIcons.push(<Icon key="door" name={open ? "mdi:door-open" : "mdi:door-closed"} size={18} color={open ? "warning" : "success"} />);
  }
  corners.forEach((c, i) => {
    const e = cornerE[i]!;
    const domain = c.entity.split(".")[0] ?? "";
    const press = () => {
      if (domain === "lock" || domain === "sensor" || domain === "binary_sensor") { void run({ action: "more-info" }, c.entity).catch(() => {}); return; }
      const cc = controlCall(c.entity, ["button", "input_button", "script", "scene", "automation"].includes(domain) ? "start" : "toggle", e, cfg);
      if (cc?.domain === "homeassistant") void run({ action: "toggle" }, c.entity).catch(() => {});
      else if (cc) void call(cc.domain, cc.service, cc.data, { entity_id: c.entity }).catch(() => {});
    };
    cornerIcons.push(
      <Pressable key={c.entity} onPress={press} padding={4} cornerRadius={8} accessibilityLabel={str(c.label) ?? str(e.attributes.friendly_name) ?? c.entity}>
        <Icon name={str(c.icon) ?? entityIcon(e)} size={18} color={stateActive(e) ? "on" : "secondary"} />
      </Pressable>,
    );
  });

  // The drawing: the appliance's icon in a ring that fills with the cycle and turns while it works.
  const tap = () => void run((cfg.tap_action as never) ?? { action: "more-info" }, stateId ?? powerId).catch(() => {});
  const illoTap = cfg.illustration_tap_action ? () => void run(cfg.illustration_tap_action as never, str(cfg.toggle_entity) ?? stateId ?? powerId).catch(() => {}) : tap;
  const size = Math.max(0.3, Math.min(1.6, num(cfg.illustration_size) ?? 1));
  const compact = cfg.compact === true ? "hide" : cfg.compact === "side" ? "side" : "full";
  const S = Math.round((compact === "side" ? 72 : Math.min(120, width * 0.36)) * size);
  const animate = cfg.animations !== false && active && canon !== "on";
  const backdrop = cfg.illustration_backdrop === "state" ? color : cfg.illustration_backdrop === "neutral" ? "secondary" : undefined;
  const illo = (
    <Pressable onPress={illoTap} accessibilityLabel={`${name}: ${stateText}`}>
      <ZStack width={S} height={S}>
        {backdrop ? <Path d={disc} fill={backdrop} opacity={0.14} width={S} height={S} /> : null}
        <Path d={ring} stroke="secondary" strokeWidth={5} opacity={0.18} width={S} height={S} />
        {progress !== undefined ? <Path d={ring} stroke={color} strokeWidth={5} lineCap="round" trimEnd={Math.max(0.001, progress)} width={S} height={S} /> : null}
        {animate ? <Path d={inner} stroke={color} strokeWidth={2.5} lineCap="round" dash={[5, 9]} flowSpeed={canon === "cooling" ? -24 : 24} opacity={0.6} width={S} height={S} /> : null}
        <Icon name={t.icon} size={Math.max(16, Math.min(64, Math.round(S * 0.46)))} color={canon === "off" || canon === "unavailable" ? "off" : active || canon === "done" || canon === "error" || canon === "paused" || canon === "delayed" ? color : "primary"} />
        {canon === "done" && cfg.done_alert === true ? <Icon name="mdi:check-circle" size={Math.max(14, Math.round(S * 0.2))} color="success" offsetX={S * 0.32} offsetY={-S * 0.32} /> : null}
      </ZStack>
    </Pressable>
  );

  const fontScale = Math.max(0.7, Math.min(1.4, num(cfg.font_scale) ?? 1));
  const nameNode = cfg.show_name === false ? null : <Text style="headline" size={Math.round(17 * fontScale)} lineLimit={2}>{name}</Text>;
  const stateNode = cfg.show_state === false ? null : <Text style="subheadline" size={Math.round(15 * fontScale)} weight="medium" color={color === "secondary" ? "secondary" : color} lineLimit={1}>{stateText}</Text>;
  const bar = progress !== undefined && cfg.show_lines !== false ? <Progress value={progress} color={color} thickness={6} fillWidth /> : null;
  const lineSize = Math.round(14 * fontScale);
  const lineNode = (l: Line) => (
    <Pressable key={l.key} fillWidth onPress={l.entity ? () => void run({ action: "more-info" }, l.entity).catch(() => {}) : undefined}>
      {cfg.lines_layout === "tiles" ? (
        <VStack spacing={2} align="leading" fillWidth padding={8} background="secondary" backgroundOpacity={0.08} cornerRadius={10}>
          <Text size={Math.round(11 * fontScale)} color="secondary" lineLimit={1}>{l.label}</Text>
          <Text size={lineSize} weight="medium" color={l.color ?? "primary"} lineLimit={1}>{l.value}</Text>
        </VStack>
      ) : (
        <HStack spacing={8} align="center" fillWidth>
          <Icon name={l.icon} size={16} color={l.color ?? "secondary"} />
          <Text size={lineSize} color="secondary" lineLimit={1}>{l.label}</Text>
          <Spacer minLength={6} />
          <Text size={lineSize} weight="medium" color={l.color ?? "primary"} lineLimit={1}>{l.value}</Text>
        </HStack>
      )}
    </Pressable>
  );
  const twoCols = cfg.lines_layout === "columns" || cfg.lines_layout === "tiles";
  const pairs: Line[][] = [];
  if (twoCols) for (let i = 0; i < shown.length; i += 2) pairs.push(shown.slice(i, i + 2));
  const linesNode = cfg.show_lines === false || shown.length === 0 ? null : (
    <VStack spacing={shown.length > 5 ? 4 : 7} fillWidth>
      {twoCols ? pairs.map((p, i) => <HStack key={i} spacing={10} align="top" fillWidth>{p.map(lineNode)}{p.length === 1 ? <VStack fillWidth /> : null}</HStack>) : shown.map(lineNode)}
    </VStack>
  );
  const alertNode = alerts.length === 0 ? null : (
    <HStack spacing={6} align="center" fillWidth padding={8} background="warning" backgroundOpacity={0.14} cornerRadius={10}>
      <Icon name="mdi:alert" size={16} color="warning" />
      <Text style="caption" color="warning" lineLimit={2}>{alerts.length === 1 ? alerts[0]! : `${s.alerts(alerts.length)}: ${alerts.join(", ")}`}</Text>
      <Spacer />
    </HStack>
  );
  const corner = cornerIcons.length ? <HStack spacing={4} align="center">{cornerIcons}</HStack> : null;

  if (compact === "full") {
    return (
      <VStack spacing={10} fillWidth>
        <ZStack align="top" fillWidth>
          <HStack fillWidth><Spacer />{illo}<Spacer /></HStack>
          {corner ? <HStack fillWidth align="top"><Spacer />{corner}</HStack> : null}
        </ZStack>
        <Pressable onPress={tap} fillWidth>
          <VStack spacing={3} align="center" fillWidth>{nameNode}{stateNode}</VStack>
        </Pressable>
        {bar}
        {linesNode}
        {alertNode}
        {controlRow}
      </VStack>
    );
  }
  const compactControls = visible.length ? (
    <HStack spacing={4}>
      {visible.map((k) => (
        <Pressable key={k} onPress={() => pressControl(k)} onLongPress={activation === "hold" ? () => fire(k) : undefined} padding={6} cornerRadius={10}
          background={armed === k ? "error" : "secondary"} backgroundOpacity={0.12} accessibilityLabel={s.controls[k]}>
          <Icon name={str(cfg[`${k}_icon`]) ?? ICON[k]} size={18} color={armed === k ? "error" : k === "toggle" && toggleE.state === "on" ? "on" : "primary"} />
        </Pressable>
      ))}
    </HStack>
  ) : null;
  return (
    <VStack spacing={10} fillWidth>
      <HStack spacing={12} align="center" fillWidth>
        {compact === "side" ? illo : null}
        <Pressable onPress={tap} fillWidth>
          <VStack spacing={3} align="leading" fillWidth>{nameNode}{stateNode}</VStack>
        </Pressable>
        {corner}
        {cfg.show_controls === false ? null : compactControls}
      </HStack>
      {bar}
      {linesNode}
      {alertNode}
    </VStack>
  );
}
