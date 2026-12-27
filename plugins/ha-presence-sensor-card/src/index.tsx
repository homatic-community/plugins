import type { ReactNode } from "react";
import {
  HStack, Icon, Path, Pressable, Spacer, Text, VStack, ZStack, arcPath, entityIcon,
  useAction, useConfig, useEntity, useLayout, useLocale, useNow, type HassEntity,
} from "@homatic/sdk";
import { metres, movement, num, occupancy, polygon, rangeOf, since, type Move, type Occ } from "./model.ts";
import { strings } from "./strings.ts";

type Cfg = Record<string, unknown>;
interface Line { key: string; icon: string; label: string; value: string; color?: string; entity?: string }

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);
const obj = (v: unknown): Cfg => (v && typeof v === "object" && !Array.isArray(v) ? (v as Cfg) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const MOVING = "#3b82f6";
const STILL = "#6366f1";
const ZONE_COLORS = ["#22c55e", "#f59e0b", "#ec4899", "#06b6d4", "#a855f7", "#84cc16", "#f97316", "#14b8a6"];
// The drawing's coordinates: the sensor at the bottom centre, the range arc 100 units away.
const VB_W = 200, VB_H = 116, SX = 100, SY = 110, R = 100;

/** A fixed number of entities, so hooks keep their order whatever the config holds. */
function useMany(ids: (string | undefined)[], n: number): HassEntity[] {
  const padded = Array.from({ length: n }, (_, i) => ids[i]);
  return padded.map((id) => useEntity(id)); // eslint-disable-line react-hooks/rules-of-hooks -- fixed length
}

export default function PresenceSensorCard() {
  const cfg = useConfig<Cfg>();
  const { language: appLang } = useLocale();
  const s = strings(str(cfg.language) ?? appLang);
  const { width } = useLayout();
  const now = useNow(60_000);
  const run = useAction();

  const id = str(cfg.entity);
  const e = useEntity(id);
  const moveE = useEntity(str(cfg.movement_entity));
  const countE = useEntity(str(cfg.target_count_entity));
  const distE = useEntity(str(cfg.distance_entity));
  const rangeE = useEntity(str(cfg.range_entity));
  const luxE = useEntity(str(cfg.illuminance_entity));
  const tempE = useEntity(str(cfg.temperature_entity));
  const humE = useEntity(str(cfg.humidity_entity));
  const heartE = useEntity(str(cfg.heart_rate_entity));
  const breathE = useEntity(str(cfg.breath_rate_entity));
  const battE = useEntity(str(cfg.battery_entity));
  const exitE = useEntity(str(cfg.exit_entity));
  const exitZoneE = useEntity(str(cfg.exit_zone_entity));
  const angleE = useEntity(str(cfg.angle_entity));
  const targets = arr(cfg.targets).map(obj).slice(0, 3);
  const tE = useMany(targets.flatMap((t) => [str(t.x), str(t.y), str(t.speed)]), 9);
  const zones = arr(cfg.zones).map(obj).slice(0, 8);
  const zE = useMany(zones.flatMap((z) => [str(z.x1), str(z.y1), str(z.x2), str(z.y2), str(z.points), str(z.count)]), 48);
  const extras = arr(cfg.entities).map((x) => (typeof x === "string" ? { entity: x } : obj(x))).filter((x) => str(x.entity)).slice(0, 8);
  const xE = useMany(extras.map((x) => str(x.entity)), 8);

  const name = str(cfg.name) ?? str(e.attributes.friendly_name) ?? id ?? "";
  if (!id) return <VStack spacing={6} align="leading" fillWidth><Text style="headline">{name || "Presence"}</Text><Text style="caption" color="error">{s.missing}</Text></VStack>;

  const occ: Occ = occupancy(e);
  const move: Move = occ === "occupied" ? movement(moveE) : undefined;
  const color = occ === "offline" ? "error" : occ === "clear" ? "off" : move === "still" ? STILL : MOVING;
  const count = Math.max(0, Math.round(num(countE.state) ?? (occ === "occupied" ? 1 : 0)));
  const range = rangeOf(rangeE, cfg.detection_range, cfg.gate_size);
  const dist = metres(distE);
  const cm = cfg.distance_unit === "cm";
  const scaleLabel = (m: number) => (cm ? `${Math.round(m * 100)} cm` : `${Number(m.toFixed(1))} m`);
  const fmtM = (m: number) => (cm ? `${Math.round(m * 100)} cm` : `${m.toFixed(m < 10 ? 2 : 1)} m`);
  const fmt = (x: HassEntity) => {
    const n = num(x.state);
    const unit = String(x.attributes.unit_of_measurement ?? "");
    if (n === undefined) return String(x.state);
    const digits = num(x.attributes.display_precision) ?? (Number.isInteger(n) || Math.abs(n) >= 100 ? 0 : 1);
    return `${n.toFixed(digits)}${unit ? (unit === "%" ? "%" : ` ${unit}`) : ""}`;
  };
  const ok = (x: HassEntity) => !["unavailable", "unknown", ""].includes(String(x.state ?? ""));

  let stateText = occ === "offline" ? s.offline : occ === "clear" ? s.clear : move === "moving" ? s.moving : move === "still" ? s.still : s.occupied;
  if (occ === "occupied" && count > 1) stateText += ` · ${count}`;

  // Lines.
  const lines: Line[] = [];
  if (cfg.show_since !== false && occ !== "offline") {
    const t = Date.parse(e.last_changed ?? "");
    if (Number.isFinite(t) && now >= t) {
      const d = since(now - t);
      lines.push({ key: "since", icon: "mdi:timer-outline", label: occ === "occupied" ? s.occupiedFor : s.clearFor, value: s.dur(d.d, d.h, d.m) });
    }
  }
  if (occ === "occupied" && count > 1) lines.push({ key: "people", icon: "mdi:account-multiple", label: s.people, value: String(count), entity: str(cfg.target_count_entity) });
  if (occ === "occupied" && dist !== undefined && dist > 0) lines.push({ key: "distance", icon: "mdi:signal-distance-variant", label: s.distance, value: fmtM(dist), entity: str(cfg.distance_entity) });
  if (ok(luxE)) lines.push({ key: "lux", icon: "mdi:brightness-5", label: s.illuminance, value: fmt(luxE), entity: luxE.entity_id });
  if (ok(tempE)) lines.push({ key: "temp", icon: "mdi:thermometer", label: s.temperature, value: fmt(tempE), entity: tempE.entity_id });
  if (ok(humE)) lines.push({ key: "hum", icon: "mdi:water-percent", label: s.humidity, value: fmt(humE), entity: humE.entity_id });
  if (occ === "occupied" && ok(heartE)) lines.push({ key: "heart", icon: "mdi:heart-pulse", label: s.heart, value: fmt(heartE), color: "#ef4444", entity: heartE.entity_id });
  if (occ === "occupied" && ok(breathE)) lines.push({ key: "breath", icon: "mdi:lungs", label: s.breath, value: fmt(breathE), entity: breathE.entity_id });
  if (ok(exitE)) {
    const t = Date.parse(exitE.last_changed ?? "");
    const ago = Number.isFinite(t) ? since(now - t) : undefined;
    const held = /held|hold|occupied/i.test(exitE.state);
    const zone = ok(exitZoneE) ? ` · ${exitZoneE.state}` : "";
    lines.push({ key: "exit", icon: held ? "mdi:account-lock" : "mdi:exit-run", label: held ? s.held : s.lastExit, value: `${ago ? s.ago(s.dur(ago.d, ago.h, ago.m)) : exitE.state}${zone}`, entity: exitE.entity_id });
  }

  // Plan view: targets at their x / y, zones on the floor.
  const pos = targets.map((t, i) => {
    const xm = metres(tE[i * 3]!, "mm");
    const ym = metres(tE[i * 3 + 1]!, "mm");
    const sp = num(tE[i * 3 + 2]!.state);
    return xm === undefined || ym === undefined || (xm === 0 && ym === 0) ? undefined : { x: cfg.flip_x === true ? -xm : xm, y: ym, speed: sp, n: i + 1, entity: str(t.x) };
  });
  const plan = cfg.show_plan !== false && targets.length > 0;
  if (plan && cfg.show_targets !== false) {
    for (const p of pos) if (p) lines.push({ key: `t${p.n}`, icon: "mdi:target-account", label: s.target(p.n), value: `${fmtM(p.x)} · ${fmtM(p.y)}${p.speed !== undefined && p.speed !== 0 ? ` · ${p.speed.toFixed(2)} m/s` : ""}`, entity: p.entity });
  }
  extras.forEach((x, i) => {
    const xe = xE[i]!;
    lines.push({ key: `x${i}`, icon: str(x.icon) ?? entityIcon(xe), label: str(x.name) ?? str(xe.attributes.friendly_name) ?? String(x.entity), value: ok(xe) ? fmt(xe) : "—", entity: String(x.entity) });
  });
  if (ok(battE)) {
    const b = num(battE.state) ?? 100;
    lines.push({ key: "battery", icon: b < 20 ? "mdi:battery-alert" : "mdi:battery", label: s.battery, value: fmt(battE), color: b < 20 ? "error" : undefined, entity: battE.entity_id });
  }

  // The drawing.
  const size = Math.max(0.3, Math.min(1.2, num(cfg.illustration_size) ?? 1));
  const compact = cfg.compact === true || cfg.compact === "hide" ? "hide" : cfg.compact === "side" ? "side" : "full";
  const W = Math.round((compact === "side" ? 96 : Math.min(width, 380)) * size);
  const H = Math.round((W * VB_H) / VB_W);
  const k = W / VB_W;
  const angle = num(angleE.state) ?? num(cfg.installation_angle) ?? 0;
  const toVb = (xm: number, ym: number): [number, number] => [SX + (xm / range) * R, SY - (ym / range) * R];
  const off = ([x, y]: [number, number]) => ({ offsetX: (x - SX) * k, offsetY: (y - VB_H / 2) * k });
  const layers: ReactNode[] = [];
  const vb = `0 0 ${VB_W} ${VB_H}`;
  const P = (key: string, d: string, p: Record<string, unknown>) => <Path key={key} d={d} viewBox={vb} width={W} height={H} {...p} />;
  layers.push(P("fan", arcPath(SX, SY, R, -60 + angle, 60 + angle, { inner: 0 }), { fill: color === "off" ? "secondary" : color, opacity: occ === "occupied" ? 0.16 : 0.08 }));
  const scale = cfg.show_scale !== false && compact === "full";
  for (const f of [1 / 3, 2 / 3, 1]) layers.push(P(`arc${f}`, arcPath(SX, SY, R * f, -60 + angle, 60 + angle), { stroke: "secondary", strokeWidth: 0.8, opacity: 0.35, dash: f < 1 ? [3, 3] : undefined }));
  const room = obj(cfg.room);
  if (plan && Object.keys(room).length) {
    const l = num(room.left), r = num(room.right), dpt = num(room.depth);
    const top = Math.min(dpt ?? range, range);
    const segs: string[] = [];
    if (l !== undefined) { const [a, b] = toVb(cfg.flip_x === true ? l : -l, 0); const [, c] = toVb(0, top); segs.push(`M${a} ${b} L${a} ${c}`); }
    if (r !== undefined) { const [a, b] = toVb(cfg.flip_x === true ? -r : r, 0); const [, c] = toVb(0, top); segs.push(`M${a} ${b} L${a} ${c}`); }
    if (dpt !== undefined && dpt <= range) { const [a, c] = toVb(-(l ?? range), dpt); const [b] = toVb(r ?? range, dpt); segs.push(`M${Math.max(0, a)} ${c} L${Math.min(VB_W, b)} ${c}`); }
    if (segs.length) layers.push(P("room", segs.join(" "), { stroke: "secondary", strokeWidth: 1.6, opacity: 0.6, lineCap: "round" }));
  }
  if (plan) {
    zones.forEach((z, i) => {
      const b = i * 6;
      let pts: [number, number][] = [];
      if (str(z.points)) pts = polygon(String(zE[b + 4]!.state ?? ""));
      else {
        const [x1, y1, x2, y2] = [0, 1, 2, 3].map((j) => metres(zE[b + j]!, "mm"));
        if ([x1, y1, x2, y2].every((v) => v !== undefined) && !(x1 === 0 && x2 === 0 && y1 === 0 && y2 === 0)) pts = [[x1!, y1!], [x2!, y1!], [x2!, y2!], [x1!, y2!]];
      }
      if (pts.length < 3) return;
      const d = pts.map((p, j) => { const [x, y] = toVb(cfg.flip_x === true ? -p[0] : p[0], p[1]); return `${j ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`; }).join(" ") + " Z";
      const type = str(z.type) ?? "detection";
      const zc = type === "filter" ? "#ef4444" : type === "entry" ? "#10b981" : ZONE_COLORS[i % ZONE_COLORS.length]!;
      const busy = (num(zE[b + 5]!.state) ?? 0) > 0;
      layers.push(P(`zf${i}`, d, { fill: zc, opacity: busy ? 0.3 : 0.12 }));
      layers.push(P(`zs${i}`, d, { stroke: zc, strokeWidth: 1, dash: type === "filter" ? [3, 2] : undefined, opacity: 0.8 }));
    });
  }
  const person = move === "still" ? "mdi:human-handsdown" : "mdi:walk";
  const iconSize = Math.max(14, Math.min(40, Math.round(30 * k)));
  const people: [number, number][] = [];
  if (occ === "occupied") {
    if (plan && pos.some(Boolean)) for (const p of pos) { if (p) people.push(toVb(p.x, Math.max(0, p.y))); }
    else {
      const r = dist !== undefined && dist > 0 ? Math.min(1, dist / range) * R : R * 0.55;
      const n = Math.min(3, Math.max(1, count));
      for (let i = 0; i < n; i++) people.push([SX + (i - (n - 1) / 2) * 22, SY - r]);
    }
  }
  const drawing = (
    <ZStack width={W} height={H}>
      {layers}
      {scale ? [1 / 3, 2 / 3, 1].map((f) => {
        const a = ((60 + angle) * Math.PI) / 180;
        const x = Math.min(VB_W - 16, Math.max(16, SX + Math.sin(a) * R * f - 12));
        return <Text key={`l${f}`} size={9} color="secondary" {...off([x, Math.min(VB_H - 4, SY - Math.cos(a) * R * f + 7)])}>{scaleLabel(range * f)}</Text>;
      }) : null}
      <Icon name="mdi:radar" size={Math.max(10, Math.round(14 * k))} color={color === "off" ? "secondary" : color} {...off([SX, SY - 4])} />
      {people.map((p, i) => <Icon key={`p${i}`} name={person} size={iconSize} color={color} {...off([p[0], Math.max(iconSize / 2 / k, p[1] - iconSize / 2 / k)])} />)}
      {occ === "offline" ? <Icon name="mdi:wifi-off" size={Math.round(28 * k)} color="error" /> : null}
    </ZStack>
  );
  const tap = () => void run((cfg.tap_action as never) ?? { action: "more-info" }, id).catch(() => {});
  const fs = Math.max(0.7, Math.min(1.4, num(cfg.font_scale) ?? 1));
  const head = (
    <Pressable onPress={tap} fillWidth>
      <VStack spacing={2} align={compact === "full" ? "center" : "leading"} fillWidth>
        {cfg.show_name === false ? null : <Text style="headline" size={Math.round(17 * fs)} lineLimit={1}>{name}</Text>}
        {cfg.show_state === false ? null : <Text style="subheadline" size={Math.round(15 * fs)} weight="medium" color={color === "off" ? "secondary" : color} lineLimit={1}>{stateText}</Text>}
      </VStack>
    </Pressable>
  );
  const lineNodes = lines.length === 0 ? null : (
    <VStack spacing={lines.length > 5 ? 4 : 7} fillWidth>
      {lines.map((l) => (
        <Pressable key={l.key} fillWidth onPress={l.entity ? () => void run({ action: "more-info" }, l.entity).catch(() => {}) : undefined}>
          <HStack spacing={8} align="center" fillWidth>
            <Icon name={l.icon} size={16} color={l.color ?? "secondary"} />
            <Text size={Math.round(14 * fs)} color="secondary" lineLimit={1}>{l.label}</Text>
            <Spacer minLength={6} />
            <Text size={Math.round(14 * fs)} weight="medium" color={l.color ?? "primary"} lineLimit={1}>{l.value}</Text>
          </HStack>
        </Pressable>
      ))}
    </VStack>
  );
  if (compact === "full") {
    return (
      <VStack spacing={10} fillWidth>
        <Pressable onPress={tap}><HStack fillWidth><Spacer />{drawing}<Spacer /></HStack></Pressable>
        {head}
        {lineNodes}
      </VStack>
    );
  }
  const badge = compact === "side" ? <Pressable onPress={tap}>{drawing}</Pressable> : (
    <Icon name={occ === "occupied" ? (move === "still" ? "mdi:account" : "mdi:motion-sensor") : occ === "offline" ? "mdi:motion-sensor-off" : "mdi:motion-sensor-off"} size={26} color={color} padding={8} background={color === "off" ? "secondary" : color} backgroundOpacity={0.15} cornerRadius={20} />
  );
  return (
    <VStack spacing={10} fillWidth>
      <HStack spacing={12} align="center" fillWidth>{badge}{head}</HStack>
      {lineNodes}
    </VStack>
  );
}
