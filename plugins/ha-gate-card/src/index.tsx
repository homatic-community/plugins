import { useEffect, useState, type ReactNode } from "react";
import { HStack, Icon, Path, Pressable, Spacer, Text, VStack, ZStack, useAction, useConfig, useEntity, useLayout, useLocale, useNow, useService } from "@homatic/sdk";
import { COLORS, FINISHES, commandCall, gateState, openFraction, type GateState } from "./model.ts";
import { strings } from "./strings.ts";

type Cfg = Record<string, unknown>;
type Cmd = "open" | "close" | "stop" | "pedestrian" | "vent" | "partial" | "light" | "unlock";
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);
const num = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : undefined);
const VB = "0 0 200 100";
const ICONS: Record<Cmd, string> = { open: "mdi:gate-open", close: "mdi:gate", stop: "mdi:stop", pedestrian: "mdi:walk", vent: "mdi:weather-windy", partial: "mdi:garage-open-variant", light: "mdi:lightbulb", unlock: "mdi:lock-open-variant" };

interface Shape { d: string; fill?: string; stroke?: string; w?: number; o?: number }

/** Infill lines of a leaf between x0..x1, y0..y1. */
function infill(x0: number, x1: number, y0: number, y1: number, fill: string): string {
  const parts: string[] = [];
  if (fill === "slats_h" || fill === "panel") for (let y = y0 + 7; y < y1 - 2; y += 7) parts.push(`M${x0.toFixed(1)} ${y} H${x1.toFixed(1)}`);
  if (fill === "slats_v" || fill === "bars" || fill === "semi") {
    const top = fill === "semi" ? y0 : y0;
    const bottom = fill === "semi" ? (y0 + y1) / 2 : y1;
    for (let x = x0 + 6; x < x1 - 2; x += 6) parts.push(`M${x.toFixed(1)} ${top} V${bottom}`);
  }
  if (fill === "grid") {
    for (let x = x0 + 8; x < x1 - 2; x += 8) parts.push(`M${x.toFixed(1)} ${y0} V${y1}`);
    for (let y = y0 + 8; y < y1 - 2; y += 8) parts.push(`M${x0.toFixed(1)} ${y} H${x1.toFixed(1)}`);
  }
  if (fill === "chevron") for (let x = x0; x < x1 - 8; x += 10) parts.push(`M${x.toFixed(1)} ${y1} L${(x + 5).toFixed(1)} ${y0} L${(x + 10).toFixed(1)} ${y1}`);
  return parts.join(" ");
}

/** The gate drawn in a 200×100 box, `p` = open fraction. */
function drawGate(type: string, p: number, c: Cfg, leafColor: string, solidColor: string | undefined): Shape[] {
  const shapes: Shape[] = [{ d: "M6 96 H194", stroke: "secondary", w: 1.5, o: 0.5 }];
  const style = str(c.gate_style);
  const fill = str(c.gate_fill) ?? (style === "solid" ? "solid" : style === "bars" ? "bars" : style === "semi" ? "semi" : type === "swing" && (!style || style === "bell") ? "bars" : "slats_h");
  const shape = str(c.gate_shape) ?? (type === "swing" && (!style || style === "bell") ? "bell" : "straight");
  const leaf = (x0: number, x1: number, y0 = 32, y1 = 92) => {
    if (x1 - x0 < 1) return;
    const xm = (x0 + x1) / 2;
    const top = shape === "bell" ? `M${x0} ${y0 + 6} Q${xm} ${y0 - 6} ${x1} ${y0 + 6}` : shape === "inverted" ? `M${x0} ${y0 - 2} Q${xm} ${y0 + 10} ${x1} ${y0 - 2}` : shape === "arched" ? `M${x0} ${y0 + 4} Q${xm} ${y0 - 8} ${x1} ${y0 + 4}` : shape === "peak" ? `M${x0} ${y0 + 6} L${xm} ${y0 - 4} L${x1} ${y0 + 6}` : shape === "bevel" ? `M${x0} ${y0 + 6} L${x0 + 6} ${y0} L${x1 - 6} ${y0} L${x1} ${y0 + 6}` : `M${x0} ${y0} H${x1}`;
    const outline = `${top} V${y1} H${x0} Z`;
    shapes.push({ d: outline, fill: solidColor ?? leafColor, o: fill === "solid" ? 0.85 : 0.14 });
    shapes.push({ d: outline, stroke: leafColor, w: 2 });
    const lines = infill(x0, x1, y0 + 4, y1, fill);
    if (lines) shapes.push({ d: lines, stroke: leafColor, w: 1.4, o: 0.9 });
    if (fill === "semi") shapes.push({ d: `M${x0} ${(y0 + y1) / 2} H${x1} V${y1} H${x0} Z`, fill: leafColor, o: 0.5 });
  };
  const post = (x: number) => shapes.push({ d: `M${x} 22 H${x + 6} V96 H${x} Z`, fill: "secondary", o: 0.55 });
  if (type === "garage") {
    shapes.push({ d: "M30 96 V20 H170 V96", stroke: "secondary", w: 3, o: 0.7 });
    const h = 74 * (1 - p);
    if (h > 0.5) {
      shapes.push({ d: `M33 22 H167 V${22 + h} H33 Z`, fill: solidColor ?? leafColor, o: solidColor ? 0.85 : 0.18 });
      shapes.push({ d: `M33 22 H167 V${22 + h} H33 Z`, stroke: leafColor, w: 1.6 });
      const gf = str(c.garage_fill) ?? "slats";
      const lines: string[] = [];
      const step = gf === "grooved" ? 4 : 10;
      for (let y = 22 + h - step; y > 24; y -= step) lines.push(`M33 ${y.toFixed(1)} H167`);
      if (gf === "cassette" || gf === "windows") for (let x = 55; x < 167; x += 22) lines.push(`M${x} 22 V${(22 + h).toFixed(1)}`);
      if (lines.length) shapes.push({ d: lines.join(" "), stroke: leafColor, w: 1, o: 0.8 });
    }
    return shapes;
  }
  if (type === "door") {
    shapes.push({ d: "M68 96 V12 H132 V96", stroke: "secondary", w: 3, o: 0.7 });
    const w = 60 * (1 - p * 0.78);
    shapes.push({ d: `M70 14 H${70 + w} V96 H70 Z`, fill: solidColor ?? leafColor, o: solidColor ? 0.85 : 0.2 });
    shapes.push({ d: `M70 14 H${70 + w} V96 H70 Z`, stroke: leafColor, w: 2 });
    if (style === "glazed" || style === "semi") shapes.push({ d: `M${70 + w * 0.2} 22 H${70 + w * 0.8} V${style === "glazed" ? 80 : 50} H${70 + w * 0.2} Z`, fill: "#93c5fd", o: 0.6 });
    if (style === "mouldings") shapes.push({ d: `M${70 + w * 0.18} 22 H${70 + w * 0.82} V50 H${70 + w * 0.18} Z M${70 + w * 0.18} 58 H${70 + w * 0.82} V88 H${70 + w * 0.18} Z`, stroke: leafColor, w: 1.2 });
    const kx = 70 + w - 7;
    if (w > 8) shapes.push({ d: `M${kx - 2.5} 56 A2.5 2.5 0 1 0 ${kx + 2.5} 56 A2.5 2.5 0 1 0 ${kx - 2.5} 56 Z`, fill: leafColor });
    return shapes;
  }
  post(16); post(178);
  if (type === "swing") {
    const single = str(c.single_leaf);
    if (single === "left" || single === "right") {
      const w = 156 * (1 - p * 0.88);
      if (single === "left") leaf(22, 22 + w); else leaf(178 - w, 178);
    } else {
      const w = 78 * (1 - p * 0.88);
      leaf(22, 22 + w);
      leaf(178 - w, 178);
    }
    return shapes;
  }
  // Sliding: the leaf runs along the ground towards its side, behind the drawing's edge.
  const shift = p * 150 * (c.slide_direction === "right" ? 1 : -1);
  leaf(Math.max(2, Math.min(198, 22 + shift)), Math.max(2, Math.min(198, 178 + shift)));
  return shapes;
}

export default function GateCard() {
  const cfg = useConfig<Cfg>();
  const { language: appLang, uses24h } = useLocale();
  const s = strings(str(cfg.language) ?? appLang);
  const { width } = useLayout();
  const run = useAction();
  const call = useService();
  const now = useNow(60_000);
  const entity = str(cfg.entity);
  const stateId = str(cfg.state_entity) ?? entity;
  const e = useEntity(entity);
  const se = useEntity(stateId);
  const contactE = useEntity(str(cfg.contact_entity));
  const battE = useEntity(str(cfg.battery_entity));
  const lightE = useEntity(str(cfg.light_entity));
  const [armed, setArmed] = useState<Cmd | undefined>();
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(undefined), 3000);
    return () => clearTimeout(t);
  }, [armed]);

  const name = str(cfg.name) ?? str(se.attributes.friendly_name) ?? str(e.attributes.friendly_name) ?? stateId ?? "";
  if (!stateId) return <VStack spacing={6} align="leading" fillWidth><Text style="headline">{name || "Gate"}</Text><Text style="caption" color="error">{s.missing}</Text></VStack>;

  const domain = entity?.split(".")[0] ?? "";
  let st: GateState = gateState(se, cfg.state_map as Record<string, unknown> | undefined);
  const doorOpen = str(cfg.contact_entity) ? contactE.state === "on" || contactE.state === "open" : undefined;
  if (doorOpen && domain === "lock" && st === "closed") st = "bolt_out";
  else if (doorOpen && st === "closed") st = "open";
  const type = ["sliding", "swing", "door", "garage"].includes(String(cfg.gate_type)) ? String(cfg.gate_type) : "sliding";
  const position = num(se.attributes.current_position) ?? num(e.attributes.current_position);
  const p = openFraction(st, position, cfg.draw_position === true);
  const color = COLORS[st];
  const finish = str(cfg.gate_color) && cfg.gate_color !== "state" ? FINISHES[String(cfg.gate_color)] ?? (/^#[0-9a-f]{6}$/i.test(String(cfg.gate_color)) ? String(cfg.gate_color) : undefined) : undefined;

  // Commands on offer.
  const moving = st === "opening" || st === "closing" || st === "moving";
  const cmdEntity = (c: Cmd): string | undefined =>
    c === "open" ? str(cfg.open_entity) ?? entity : c === "close" ? str(cfg.close_entity) ?? entity : c === "stop" ? str(cfg.stop_entity) ?? (domain === "cover" ? entity : undefined)
      : c === "light" ? str(cfg.light_entity) : c === "unlock" ? entity : str(cfg[`${c}_entity`]);
  const displayOnly = !entity || entity.startsWith("binary_sensor.") || (type === "door" && !str(cfg.open_entity) && !str(cfg.close_entity) && domain !== "lock" && domain !== "cover");
  const cmds: Cmd[] = [];
  if (!displayOnly && !(domain === "lock" && doorOpen)) {
    if (st !== "closed" && st !== "closing") cmds.push("close");
    if (st !== "open" && st !== "opening" && st !== "bolt_out") cmds.push("open");
    if (moving && cfg.show_stop === true && cmdEntity("stop")) cmds.push("stop");
    if (st === "closed") for (const c of ["pedestrian", "vent", "partial"] as Cmd[]) if (cmdEntity(c)) cmds.push(c);
    if (domain === "lock" && cfg.lock_open_action === "open" && cfg.show_unlock_button === true && st === "closed") cmds.push("unlock");
  }
  if (str(cfg.light_entity) && cfg.show_light_button !== false && cfg.show_spot !== false) cmds.push("light");
  const confirmFor = (c: Cmd) => c !== "light" && c !== "stop" && (cfg.confirm === undefined || cfg.confirm === true || (cfg.confirm === "open" && c !== "close"));
  const send = (c: Cmd) => {
    const id = cmdEntity(c);
    if (!id) return;
    if (c === "light") {
      const d = id.split(".")[0]!;
      void call(d === "light" || d === "switch" || d === "input_boolean" ? d : "homeassistant", "toggle", {}, { entity_id: id }).catch(() => {});
      return;
    }
    const kind = c === "close" ? "close" : c === "stop" ? "stop" : "open";
    const cc = c === "unlock" ? { domain: "lock", service: "unlock" } : commandCall(id, kind, cfg.lock_open_action === "open" ? "open" : "unlock");
    if (cc) void call(cc.domain, cc.service, {}, { entity_id: id }).catch(() => {});
  };
  const press = (c: Cmd) => {
    if (confirmFor(c) && armed !== c) { setArmed(c); return; }
    setArmed(undefined);
    send(c);
  };
  const label: Record<Cmd, string> = { open: s.open, close: s.close, stop: s.stop, pedestrian: s.pedestrian, vent: s.vent, partial: s.partial, light: s.light, unlock: s.unlock };
  const tapCmd: Cmd | undefined = cfg.card_tap === "open" || cfg.card_tap === "close" ? (cmds.includes(cfg.card_tap as Cmd) ? (cfg.card_tap as Cmd) : undefined)
    : cfg.card_tap === true ? (cmds.filter((c) => c !== "light").length === 1 ? cmds.find((c) => c !== "light") : undefined) : undefined;
  const buttons = cfg.card_tap === true && cfg.show_tap_button === false && tapCmd ? cmds.filter((c) => c !== tapCmd) : cmds;

  // State line.
  let stateText = cfg.show_state === false ? "" : s.states[st] ?? st;
  if (position !== undefined && (cfg.show_position === true || (cfg.show_position === "moving" && moving)) && stateText) stateText += ` · ${Math.round(position)}%`;
  let sinceText = "";
  if (cfg.show_since !== false) {
    const t = Date.parse(se.last_changed ?? "");
    if (Number.isFinite(t)) {
      const d = new Date(t);
      const hh = uses24h ? `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}` : `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${d.getHours() < 12 ? "AM" : "PM"}`;
      const today = new Date(now).toDateString() === d.toDateString();
      sinceText = s.today(today ? hh : `${d.getMonth() + 1}/${d.getDate()} ${hh}`);
    }
  }

  // Drawing.
  const W = Math.round(Math.min(width, 360));
  const H = Math.round(W / 2);
  const shapes = drawGate(type, p, cfg, finish ?? color, finish);
  const layers: ReactNode[] = shapes.map((sh, i) => <Path key={i} d={sh.d} viewBox={VB} width={W} height={H} fill={sh.fill} stroke={sh.stroke} strokeWidth={sh.w} opacity={sh.o} lineCap="round" lineJoin="round" />);
  const lightOn = str(cfg.light_entity) && lightE.state === "on" && cfg.show_spot !== false;
  if (lightOn) {
    const left = cfg.light_position === "left";
    layers.unshift(<Path key="spot" d={left ? "M14 8 L4 96 H90 Z" : "M186 8 L110 96 H196 Z"} viewBox={VB} width={W} height={H} fill="#facc15" opacity={0.25} />);
  }
  const picto = st === "open" && (type === "sliding" || type === "garage" || type === "swing") && cfg.show_car !== false ? "mdi:car-side"
    : st === "pedestrian" && cfg.show_runner !== false ? "mdi:walk" : st === "unlocked" && cfg.show_key !== false ? "mdi:key-variant"
      : st === "vent" && cfg.show_breeze !== false ? "mdi:weather-windy" : st === "jammed" ? "mdi:alert" : undefined;
  const k = W / 200;
  const drawing = (
    <ZStack width={W} height={H}>
      {layers}
      {picto ? <Icon name={picto} size={Math.max(16, Math.min(48, Math.round(30 * k)))} color={color} offsetY={H * 0.22} /> : null}
      {lightOn ? <Icon name="mdi:lightbulb-on" size={Math.round(16 * k)} color="#eab308" offsetX={(cfg.light_position === "left" ? -86 : 86) * k} offsetY={-42 * k} /> : null}
    </ZStack>
  );
  const batt = str(cfg.battery_entity) && num(battE.state) !== undefined ? num(battE.state)! : undefined;
  const battNode = batt !== undefined && cfg.compact !== true ? (
    <HStack spacing={2} align="center"><Icon name={batt < 20 ? "mdi:battery-alert" : "mdi:battery"} size={14} color={batt < 20 ? "error" : "secondary"} /><Text style="caption" color={batt < 20 ? "error" : "secondary"}>{`${Math.round(batt)}%`}</Text></HStack>
  ) : null;
  const tap = () => { if (tapCmd) press(tapCmd); else void run((cfg.tap_action as never) ?? { action: "more-info" }, stateId).catch(() => {}); };
  const titleBlock = cfg.single_line === true ? (
    <HStack spacing={6} align="center" fillWidth>
      <Text style="headline" lineLimit={1}>{name}</Text>
      {stateText ? <Text style="subheadline" weight="medium" color={color} lineLimit={1}>{stateText}</Text> : null}
      {sinceText ? <Text style="caption" color="secondary" lineLimit={1}>{sinceText}</Text> : null}
      <Spacer />
    </HStack>
  ) : (
    <VStack spacing={2} align={cfg.compact === true ? "leading" : "center"} fillWidth>
      <Text style="headline" lineLimit={1}>{name}</Text>
      {stateText ? <Text style="subheadline" weight="medium" color={color} lineLimit={1}>{stateText}</Text> : null}
      {sinceText ? <Text style="caption" color="secondary" lineLimit={1}>{sinceText}</Text> : null}
    </VStack>
  );
  const buttonRow = buttons.length === 0 ? null : (
    <HStack spacing={8} fillWidth>
      {buttons.map((c) => {
        const hot = armed === c;
        const lit = c === "light" && lightE.state === "on";
        return (
          <Pressable key={c} fillWidth onPress={() => press(c)} padding={9} cornerRadius={12} background={hot ? "error" : lit ? "#eab308" : "secondary"} backgroundOpacity={hot ? 0.25 : 0.12} accessibilityLabel={label[c]}>
            <HStack spacing={6} align="center" fillWidth>
              <Spacer />
              <Icon name={c === "open" && type === "garage" ? "mdi:garage-open" : c === "close" && type === "garage" ? "mdi:garage" : c === "open" && type === "door" ? "mdi:door-open" : c === "close" && (type === "door" || domain === "lock") ? (domain === "lock" ? "mdi:lock" : "mdi:door-closed") : ICONS[c]} size={18} color={hot ? "error" : lit ? "#eab308" : "primary"} />
              {buttons.length > 3 && !hot ? null : <Text style="subheadline" weight="medium" color={hot ? "error" : "primary"} lineLimit={1}>{hot ? s.confirm : label[c]}</Text>}
              <Spacer />
            </HStack>
          </Pressable>
        );
      })}
    </HStack>
  );
  if (cfg.compact === true) {
    const icon = type === "garage" ? (p > 0 ? "mdi:garage-open" : "mdi:garage") : type === "door" ? (domain === "lock" ? (st === "closed" ? "mdi:lock" : "mdi:lock-open-variant") : p > 0 ? "mdi:door-open" : "mdi:door-closed") : p > 0 ? "mdi:gate-open" : "mdi:gate";
    return (
      <VStack spacing={10} fillWidth>
        <Pressable onPress={tap} fillWidth>
          <HStack spacing={12} align="center" fillWidth>
            <Icon name={icon} size={26} color={color} padding={8} background={color} backgroundOpacity={0.15} cornerRadius={20} />
            {titleBlock}
          </HStack>
        </Pressable>
        {buttonRow}
      </VStack>
    );
  }
  return (
    <VStack spacing={10} fillWidth>
      {battNode ? <HStack fillWidth><Spacer />{battNode}</HStack> : null}
      <Pressable onPress={tap} fillWidth>
        <VStack spacing={8} fillWidth>
          <HStack fillWidth><Spacer />{drawing}<Spacer /></HStack>
          {titleBlock}
        </VStack>
      </Pressable>
      {buttonRow}
    </VStack>
  );
}
