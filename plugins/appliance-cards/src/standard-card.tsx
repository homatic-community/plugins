import type { ReactNode } from "react";
import { HStack, Icon, Path, Pressable, Progress, Spacer, Text, VStack, ZStack, arcPath, useAction, useConfig, useEntity, useLayout, useLocale, useNow, useService } from "@homatic/sdk";
import { Header, Tiles, arr, extraTiles, fmtCost, fmtNum, fmtPower, kwh, num, ok, priceOf, str, useMany, watts, type Cfg, type Tile } from "./common.tsx";
import { STATUS_COLORS, phaseOf, remainingSecs, statusOf, type Kind, type Phase } from "./standard.ts";
import { strings } from "./strings.ts";

const VB = "0 0 120 130";
const hhmm = (t: number, h24: boolean) => { const d = new Date(t); const h = d.getHours(); const m = String(d.getMinutes()).padStart(2, "0"); return h24 ? `${String(h).padStart(2, "0")}:${m}` : `${h % 12 || 12}:${m} ${h < 12 ? "AM" : "PM"}`; };

/** Washer, dryer, dishwasher, fridge and water heater: the standard cards of the collection. */
export default function StandardCard({ kind }: { kind: Kind }) {
  const cfg = useConfig<Cfg>();
  const { language: appLang, uses24h } = useLocale();
  const language = str(cfg.language) ?? appLang;
  const s = strings(language);
  const { width } = useLayout();
  const run = useAction();
  const call = useService();
  const now = useNow(30_000);
  const k = (key: string) => str(cfg[key]);
  const e = useEntity(k("entity"));
  const sw = useEntity(k("switch"));
  const powerE = useEntity(k("power"));
  const solarE = useEntity(k("power_solar"));
  const energyE = useEntity(k("energy"));
  const energySolarE = useEntity(k("energy_solar"));
  const costE = useEntity(k("cost"));
  const priceE = useEntity(typeof cfg.price_per_kwh === "string" ? cfg.price_per_kwh : undefined);
  const remE = useEntity(k("remaining"));
  const progE = useEntity(k("progress"));
  const programE = useEntity(k("program"));
  const doorE = useEntity(k("door"));
  const tempE = useEntity(k("temperature"));
  const targetE = useEntity(k("target_temperature"));
  const frzE = useEntity(k("freezer_temperature"));
  const frzDoorE = useEntity(k("freezer_door"));
  const levelE = useEntity(k("hot_water_level"));
  const volE = useEntity(k("hot_water_volume"));
  const tankE = useEntity(typeof cfg.tank_volume === "string" ? cfg.tank_volume : undefined);
  const outletE = useEntity(k("outlet_temperature"));
  const leakE = useEntity(k("leak"));
  const humE = useEntity(k("humidity"));
  const extras = arr(cfg.extra_tiles).map((x) => (typeof x === "string" ? { entity: x } : (x as Cfg))).filter((x) => str(x.entity)).slice(0, 6);
  const extraE = useMany(extras.map((x) => str(x.entity)), 6);

  if (!k("entity") && !k("power") && !k("switch") && !k("temperature")) return <VStack spacing={6} align="leading" fillWidth><Header name={str(cfg.name) ?? s.kinds[kind]!} /><Text style="caption" color="error">{s.missing}</Text></VStack>;

  const w = watts(powerE) !== undefined || watts(solarE) !== undefined ? (watts(powerE) ?? 0) + (watts(solarE) ?? 0) : undefined;
  const threshold = num(cfg.threshold) ?? (kind === "fridge" ? 20 : kind === "water-heater" ? 50 : 10);
  const { status, text } = statusOf(kind, k("entity") ? e : undefined, k("switch") ? sw : undefined, w, threshold);
  const cycle = kind === "washer" || kind === "dryer" || kind === "dishwasher";
  let phase: Phase | undefined = cycle && status === "running" ? phaseOf(`${e.state ?? ""} ${programE.state ?? ""}`) : undefined;
  if (cycle && status === "running" && !phase && w !== undefined && !k("entity")) {
    phase = kind === "dryer" ? "dry" : w >= (num(cfg.heating_power) ?? 1000) ? "heat" : kind === "washer" && w >= (num(cfg.spin_power) ?? 200) ? "spin" : "wash";
  }
  if (kind === "dryer" && status === "running" && !phase) phase = "dry";
  // Fridge alerts: too warm above max_temperature (8) / freezer above −12.
  const t = num(tempE.state);
  const ft = num(frzE.state);
  const warm = kind === "fridge" && ((t !== undefined && t > (num(cfg.max_temperature) ?? 8)) || (ft !== undefined && ft > (num(cfg.freezer_max_temperature) ?? -12)));
  const leak = ok(leakE) && leakE.state === "on";
  const labels = (cfg.state_labels && typeof cfg.state_labels === "object" ? cfg.state_labels : {}) as Record<string, unknown>;
  const raw = text ?? (phase ? s.phases[phase]! : s.status[status]!);
  const stateText = leak ? s.leakAlert : warm ? s.tooWarm : str(labels[status]) ?? str(labels[String(e.state)]) ?? raw;
  const color = leak || warm ? "#ef4444" : STATUS_COLORS[status];
  const active = status === "running" || status === "heating";

  // Progress and time left.
  const rem = k("remaining") && ok(remE) && (cycle || kind === "water-heater") ? remainingSecs(remE, now) : undefined;
  let prog = num(progE.state) !== undefined ? Math.max(0, Math.min(1, num(progE.state)! / 100)) : undefined;
  if (prog !== undefined && cfg.progress_reverse === true) prog = 1 - prog;
  const typical = num(cfg.typical_duration);
  if (prog === undefined && status === "running" && rem === undefined && typical && cfg.estimate === true) {
    const since = Date.parse(e.last_changed ?? powerE.last_changed ?? "");
    if (Number.isFinite(since)) prog = Math.min(0.99, (now - since) / (typical * 60000));
  }
  const level = kind === "water-heater" ? (num(levelE.state) ?? (num(volE.state) !== undefined && (num(cfg.tank_volume) ?? num(tankE.state)) ? (num(volE.state)! / (num(cfg.tank_volume) ?? num(tankE.state))!) * 100 : undefined)) : undefined;

  // Tiles.
  const tiles: Tile[] = [];
  const temp = (x: typeof tempE) => `${fmtNum(num(x.state)!, language)} ${String(x.attributes.unit_of_measurement ?? "°C")}`;
  if (rem !== undefined && rem > 0 && status !== "done" && status !== "off") tiles.push({ key: "remaining", icon: "mdi:timer-sand", label: s.remaining, value: `${s.dur(Math.floor(rem / 3600), Math.floor((rem % 3600) / 60))} · ${s.ends(hhmm(now + rem * 1000, uses24h))}`, entity: remE.entity_id });
  if (k("program") && ok(programE)) tiles.push({ key: "program", icon: "mdi:format-list-bulleted", label: s.program, value: String(programE.state), entity: programE.entity_id });
  if (kind === "fridge") {
    if (t !== undefined) tiles.push({ key: "temperature", icon: "mdi:fridge-top", label: s.fridge, value: temp(tempE), color: t > (num(cfg.max_temperature) ?? 8) ? "error" : undefined, entity: tempE.entity_id });
    if (ft !== undefined) tiles.push({ key: "freezer", icon: "mdi:snowflake", label: s.freezer, value: temp(frzE), color: ft > (num(cfg.freezer_max_temperature) ?? -12) ? "error" : undefined, entity: frzE.entity_id });
  } else if (t !== undefined && cfg.show_temperature !== false) {
    tiles.push({ key: "temperature", icon: "mdi:thermometer", label: s.temperature, value: num(targetE.state) !== undefined ? `${temp(tempE)} / ${fmtNum(num(targetE.state)!, language)}` : temp(tempE), entity: tempE.entity_id });
  }
  if (level !== undefined) tiles.push({ key: "hot_water", icon: "mdi:water-thermometer", label: s.hotWater, value: `${Math.round(level)}%`, entity: levelE.entity_id ?? volE.entity_id });
  const tank = num(cfg.tank_volume) ?? num(tankE.state);
  if (kind === "water-heater" && tank !== undefined && level !== undefined) tiles.push({ key: "volume", icon: "mdi:cup-water", label: s.volume, value: `${Math.round((level / 100) * tank)} L` });
  if (ok(outletE) && cfg.show_outlet_temperature !== false) tiles.push({ key: "outlet", icon: "mdi:water-pump", label: s.outlet, value: temp(outletE), entity: outletE.entity_id });
  if (ok(humE)) tiles.push({ key: "humidity", icon: "mdi:water-percent", label: s.humidity, value: `${fmtNum(num(humE.state) ?? 0, language)}%`, entity: humE.entity_id });
  for (const [key, de] of [["door", doorE], ["freezer_door", frzDoorE]] as const) {
    if (k(key) && ok(de)) tiles.push({ key, icon: de.state === "on" ? "mdi:door-open" : "mdi:door-closed", label: key === "door" ? s.door : `${s.freezer} · ${s.door}`, value: de.state === "on" ? s.doorOpen : s.doorClosed, color: de.state === "on" ? "warning" : undefined, entity: de.entity_id });
  }
  if (k("leak") && ok(leakE) && cfg.show_leak !== false) tiles.push({ key: "leak", icon: leak ? "mdi:water-alert" : "mdi:water-check", label: s.leak, value: leak ? s.leakAlert : "OK", color: leak ? "error" : undefined, entity: leakE.entity_id });
  if (cfg.show_power !== false && w !== undefined && !(cfg.hide_zero_power !== false && w < 1)) {
    tiles.push({ key: "power", icon: "mdi:flash", label: s.power, value: fmtPower(w, language), entity: powerE.entity_id });
    if (watts(solarE) !== undefined && watts(solarE)! >= 1) tiles.push({ key: "solar", icon: "mdi:solar-power", label: s.solar, value: fmtPower(watts(solarE)!, language), color: "#eab308", entity: solarE.entity_id });
  }
  const en = kwh(energyE) !== undefined || kwh(energySolarE) !== undefined ? (kwh(energyE) ?? 0) + (kwh(energySolarE) ?? 0) : undefined;
  if (cfg.show_energy !== false && en !== undefined && cfg.display !== "cost") tiles.push({ key: "energy", icon: "mdi:lightning-bolt", label: s.energy, value: `${fmtNum(en, language, 2)} kWh`, entity: energyE.entity_id });
  const price = priceOf(cfg, priceE);
  if (cfg.show_cost !== false && ok(costE)) tiles.push({ key: "cost", icon: "mdi:cash", label: s.cost, value: fmtCost(costE, language), entity: costE.entity_id });
  else if (cfg.show_cost !== false && price !== undefined && en !== undefined && cfg.display !== "energy") tiles.push({ key: "cost", icon: "mdi:cash", label: s.cost, value: fmtNum(en * price, language, 2) });
  tiles.push(...extraTiles(extras, extraE, language));

  // Drawing.
  const W = Math.round(Math.min(width * 0.5, 170) * Math.max(0.3, Math.min(3, (num(cfg.illustration_size) ?? 100) / 100)));
  const H = Math.round((W * 130) / 120);
  const kk = W / 120;
  const animate = cfg.animations !== false;
  const layers: ReactNode[] = [];
  const P = (key: string, d: string, p: Record<string, unknown>) => layers.push(<Path key={key} d={d} viewBox={VB} width={W} height={H} lineCap="round" lineJoin="round" {...p} />);
  const body = (x0: number, y0: number, x1: number, y1: number) => `M${x0 + 6} ${y0} H${x1 - 6} Q${x1} ${y0} ${x1} ${y0 + 6} V${y1 - 6} Q${x1} ${y1} ${x1 - 6} ${y1} H${x0 + 6} Q${x0} ${y1} ${x0} ${y1 - 6} V${y0 + 6} Q${x0} ${y0} ${x0 + 6} ${y0} Z`;
  const casing = "#e5e7eb";
  const spin = (px: number) => (animate ? px / kk : 0);
  if (cycle) {
    P("body", body(18, 8, 102, 124), { fill: casing });
    P("bodyo", body(18, 8, 102, 124), { stroke: "secondary", strokeWidth: 1.2, opacity: 0.6 });
    P("panel", "M18 30 H102", { stroke: "secondary", strokeWidth: 1, opacity: 0.5 });
    P("led", arcPath(88, 19, 3, 0, 360, { inner: 0 }), { fill: color });
    P("display", "M28 14 H62 V24 H28 Z", { fill: "#1f2937" });
    if (kind === "dishwasher") {
      P("handle", "M40 38 H80", { stroke: "secondary", strokeWidth: 3, opacity: 0.6 });
      P("door", "M24 46 H96 V118 H24 Z", { stroke: "secondary", strokeWidth: 1, opacity: 0.4 });
      if (active) for (const x of [40, 60, 80]) P(`spray${x}`, `M${x} 112 Q${x + 6} 80 ${x} 52`, { stroke: "#60a5fa", strokeWidth: 2.2, dash: [2, 5], flowSpeed: spin(14), opacity: 0.85 });
      if (phase === "dry" || phase === "heat") P("steam", "M50 60 Q56 52 50 44 M70 60 Q76 52 70 44", { stroke: "#f97316", strokeWidth: 2, dash: [3, 4], flowSpeed: spin(10), opacity: 0.7 });
    } else {
      P("ring", arcPath(60, 76, 33, 0, 360), { stroke: "#9ca3af", strokeWidth: 5 });
      P("glass", arcPath(60, 76, 28, 0, 360, { inner: 0 }), { fill: kind === "dryer" && active ? "#fed7aa" : "#dbeafe", opacity: 0.9 });
      if (kind === "washer" && active && phase !== "spin") P("water", "M33 82 Q46 78 60 82 Q74 86 87 82 A28 28 0 0 1 33 82 Z", { fill: "#3b82f6", opacity: 0.45 });
      P("drum", arcPath(60, 76, 21, 0, 360), { stroke: active ? color : "#9ca3af", strokeWidth: 3, dash: [6, 6], flowSpeed: active ? spin(phase === "spin" ? 32 : 14) : 0, opacity: 0.8 });
      if (doorE.state === "on") P("open", arcPath(60, 76, 33, 0, 360), { stroke: "#f59e0b", strokeWidth: 2 });
    }
  } else if (kind === "fridge") {
    const open = doorE.state === "on", fopen = frzDoorE.state === "on";
    P("body", body(30, 4, 90, 126), { fill: casing });
    P("bodyo", body(30, 4, 90, 126), { stroke: "secondary", strokeWidth: 1.2, opacity: 0.6 });
    P("split", "M30 46 H90", { stroke: "secondary", strokeWidth: 1.2, opacity: 0.6 });
    P("h1", "M82 18 V34 M82 58 V88", { stroke: "secondary", strokeWidth: 3, opacity: 0.6 });
    if (fopen) P("fo", "M31 5 H89 V45 H31 Z", { stroke: "#f59e0b", strokeWidth: 2 });
    if (open) P("o", "M31 47 H89 V125 H31 Z", { stroke: "#f59e0b", strokeWidth: 2 });
    if (active) P("cold", "M44 70 Q52 64 60 70 Q68 76 76 70 M44 90 Q52 84 60 90 Q68 96 76 90", { stroke: "#7dd3fc", strokeWidth: 1.6, dash: [3, 4], flowSpeed: spin(6), opacity: 0.8 });
  } else {
    const tankPath = "M38 18 Q60 4 82 18 V108 Q60 122 38 108 Z";
    P("tank", tankPath, { fill: "#60a5fa", opacity: 0.55 });
    const lv = level !== undefined ? Math.max(0, Math.min(100, level)) : status === "off" ? 0 : 70;
    // Hot water from the top, cold below.
    if (lv > 0) P("hot", `M38 18 Q60 4 82 18 V${(18 + (lv / 100) * 90).toFixed(1)} H38 Z`, { fill: "#ef4444", opacity: 0.7 });
    P("tanko", tankPath, { stroke: "secondary", strokeWidth: 1.4, opacity: 0.7 });
    P("pipes", "M48 6 V14 M72 6 V14", { stroke: "#ef4444", strokeWidth: 3 });
    if (status === "heating") P("coil", "M48 100 Q54 92 60 100 Q66 108 72 100", { stroke: "#f97316", strokeWidth: 3, dash: [4, 3], flowSpeed: spin(8) });
    if (leak) P("puddle", "M24 124 Q60 116 96 124 Q60 130 24 124 Z", { fill: "#3b82f6", opacity: 0.6 });
  }
  const overlay: ReactNode[] = [];
  if (kind === "fridge") {
    if (t !== undefined) overlay.push(<Text key="ft" size={Math.max(10, Math.round(9 * kk))} weight="bold" color={t > (num(cfg.max_temperature) ?? 8) ? "#ef4444" : "#0369a1"} offsetY={18 * kk}>{`${fmtNum(t, language)}°`}</Text>);
    if (ft !== undefined) overlay.push(<Text key="fz" size={Math.max(10, Math.round(9 * kk))} weight="bold" color={ft > (num(cfg.freezer_max_temperature) ?? -12) ? "#ef4444" : "#0369a1"} offsetY={-40 * kk}>{`${fmtNum(ft, language)}°`}</Text>);
  } else if (kind === "water-heater" && t !== undefined) {
    overlay.push(<Text key="wt" size={Math.max(11, Math.round(10 * kk))} weight="bold" color="#ffffff" offsetY={-6 * kk}>{`${Math.round(t)}°`}</Text>);
  } else if (cycle && rem !== undefined && rem > 0 && active) {
    overlay.push(<Text key="lcd" size={Math.max(8, Math.round(7 * kk))} weight="bold" color="#86efac" monospacedDigit offsetX={-15 * kk} offsetY={-46 * kk}>{`${Math.floor(rem / 3600)}:${String(Math.floor((rem % 3600) / 60)).padStart(2, "0")}`}</Text>);
  }

  const toggleId = k("switch") ?? (k("entity")?.startsWith("switch.") ? k("entity") : undefined);
  const toggleE = toggleId === k("switch") ? sw : e;
  const toggle = () => { if (!toggleId) return; const d = toggleId.split(".")[0]!; void call(d === "switch" || d === "input_boolean" ? d : "switch", "toggle", {}, { entity_id: toggleId }).catch(() => {}); };
  const tap = () => void run((cfg.tap_action as never) ?? { action: "more-info" }, k("entity") ?? k("power") ?? k("switch")).catch(() => {});
  return (
    <VStack spacing={10} fillWidth>
      <Header name={str(cfg.name) ?? (str(e.attributes.friendly_name) && k("entity") ? String(e.attributes.friendly_name) : s.kinds[kind]!)} state={cfg.show_state === false ? undefined : stateText} color={color} />
      <Pressable onPress={tap} fillWidth>
        <HStack fillWidth><Spacer /><ZStack width={W} height={H}>{layers}{overlay}</ZStack><Spacer /></HStack>
      </Pressable>
      {prog !== undefined && (cfg.progress_position === "top") ? <Progress value={prog} color={color} thickness={6} fillWidth /> : null}
      <Tiles tiles={tiles} sort={cfg.tile_sort} />
      {prog !== undefined && cfg.progress_position !== "top" ? <Progress value={prog} color={color} thickness={6} fillWidth /> : null}
      {toggleId && cfg.show_toggle !== false ? (
        <Pressable onPress={toggle} fillWidth padding={9} cornerRadius={12} background={toggleE.state === "on" ? "on" : "secondary"} backgroundOpacity={0.14} accessibilityLabel={s.toggle}>
          <HStack spacing={6} align="center" fillWidth><Spacer /><Icon name="mdi:power" size={18} color={toggleE.state === "on" ? "on" : "primary"} /><Text style="subheadline" weight="medium">{s.toggle}</Text><Spacer /></HStack>
        </Pressable>
      ) : null}
    </VStack>
  );
}
