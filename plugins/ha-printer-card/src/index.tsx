import type { ReactNode } from "react";
import {
  HStack, Icon, Image, Path, Pressable, Progress, Spacer, Text, VStack, ZStack,
  useAction, useConfig, useEntities, useEntity, useLayout, useLocale, useService, type HassEntity,
} from "@homatic/sdk";
import { STATE_COLORS, classify, counterFn, inkColor, num, printerState, shortName, type Fn, type PState } from "./model.ts";
import { strings } from "./strings.ts";

type Cfg = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const ref = (v: unknown): Cfg | undefined => (typeof v === "string" && v.includes(".") ? { entity: v } : v && typeof v === "object" && typeof (v as Cfg).entity === "string" ? (v as Cfg) : undefined);

interface Supply { entity: string; name: string; level?: number; color: string; waste: boolean; low: boolean; part: boolean }

function useMany(ids: (string | undefined)[], n: number): HassEntity[] {
  return Array.from({ length: n }, (_, i) => ids[i]).map((id) => useEntity(id)); // eslint-disable-line react-hooks/rules-of-hooks -- fixed length
}

/** The printer drawn in a 120×100 box. */
function drawPrinter(type: string, st: PState, color: string, inside: Supply[]): { d: string; fill?: string; stroke?: string; w?: number; o?: number; dash?: number[]; flow?: number }[] {
  const tall = type === "office" ? 8 : type === "inkjet" ? -6 : 0;
  const top = 26 - tall;
  const out: ReturnType<typeof drawPrinter> = [];
  if (type === "mfp" || type === "office") {
    out.push({ d: `M18 ${top - 12} H102 V${top} H18 Z`, fill: "secondary", o: 0.35 });
    out.push({ d: `M18 ${top - 12} H102 V${top} H18 Z`, stroke: "secondary", w: 1.2, o: 0.6 });
  }
  const body = `M12 ${top + 4} Q12 ${top} 16 ${top} H104 Q108 ${top} 108 ${top + 4} V70 Q108 74 104 74 H16 Q12 74 12 70 Z`;
  out.push({ d: body, fill: "secondary", o: 0.22 });
  out.push({ d: body, stroke: "secondary", w: 1.4, o: 0.7 });
  out.push({ d: `M26 ${top + 14} H94`, stroke: "primary", w: 2.4, o: 0.55 }); // output slot
  out.push({ d: "M22 74 H98 V84 H22 Z", fill: "secondary", o: 0.3 }); // tray
  out.push({ d: "M92 62 A3 3 0 1 0 98 62 A3 3 0 1 0 92 62 Z", fill: color }); // status light
  if (st === "printing") {
    out.push({ d: `M38 ${top + 14} V${top - 8} H82 V${top + 14}`, fill: "#ffffff", o: 0.95 });
    out.push({ d: `M38 ${top + 14} V${top - 8} H82 V${top + 14}`, stroke: "secondary", w: 0.8, o: 0.6 });
    out.push({ d: `M44 ${top + 10} V${top - 4} M52 ${top + 10} V${top - 4} M60 ${top + 10} V${top - 4} M68 ${top + 10} V${top - 4} M76 ${top + 10} V${top - 4}`, stroke: color, w: 1.2, dash: [3, 3], flow: -8, o: 0.7 });
  }
  if (inside.length) {
    const n = inside.length;
    const w = Math.min(10, 56 / n - 2);
    inside.forEach((s, i) => {
      const x = 26 + i * (w + 2);
      const h = 22;
      const y0 = 46;
      out.push({ d: `M${x} ${y0} H${x + w} V${y0 + h} H${x} Z`, fill: "secondary", o: 0.25 });
      const lv = Math.max(0, Math.min(100, s.level ?? 0)) / 100;
      if (lv > 0) out.push({ d: `M${x} ${y0 + h * (1 - lv)} H${x + w} V${y0 + h} H${x} Z`, fill: s.color });
    });
  }
  return out;
}

export default function PrinterCard() {
  const cfg = useConfig<Cfg>();
  const { language: appLang } = useLocale();
  const s = strings(str(cfg.language) ?? appLang);
  const { width } = useLayout();
  const run = useAction();
  const call = useService();
  const id = str(cfg.entity);
  const e = useEntity(id);
  const plugE = useEntity(str(cfg.plug_entity));
  const powerE = useEntity(str(cfg.power_entity));
  const paperE = useEntity(str(cfg.paper_entity));
  const lowE = useEntity(typeof cfg.low_threshold === "string" ? cfg.low_threshold : undefined);
  const fullE = useEntity(typeof cfg.full_threshold === "string" ? cfg.full_threshold : undefined);
  const cartCfg = arr(cfg.cartridges).map(ref).filter((x): x is Cfg => !!x).slice(0, 12);
  const cartE = useMany(cartCfg.map((c) => String(c.entity)), 12);
  const counterIds = arr(cfg.counters).filter((x): x is string => typeof x === "string").slice(0, 12);
  const counterE = useMany(counterIds, 12);
  const extraCfg = arr(cfg.extra_entities).map(ref).filter((x): x is Cfg => !!x).slice(0, 8);
  const extraE = useMany(extraCfg.map((c) => String(c.entity)), 8);
  // Entities sharing the printer's entity id prefix (granted through `entities.prefixes`), for discovery.
  const sensors = useEntities({ domain: "sensor" });

  const printerName = str(e.attributes.friendly_name) ?? "";
  const name = str(cfg.name) ?? printerName ?? id ?? "";
  if (!id) return <VStack spacing={6} align="leading" fillWidth><Text style="headline">{name || "Printer"}</Text><Text style="caption" color="error">{s.missing}</Text></VStack>;

  let st = printerState(e, cfg.state_map as Record<string, unknown> | undefined);
  if (str(cfg.plug_entity) && plugE.state === "off") st = "offline";
  const watts = num(powerE.state);
  const pw = num(cfg.printing_watts);
  if (pw && watts !== undefined && watts > pw && (st === "idle" || st === "sleep" || st === "unknown")) st = "printing";
  const color = STATE_COLORS[st];

  // Supplies and counters: the configured ones, else those discovered by prefix.
  const prefix = `${id.split(".")[1] ?? ""}_`;
  const discovered = sensors.filter((x) => x.entity_id !== id && x.entity_id.split(".")[1]?.startsWith(prefix));
  const lowThr = Math.max(num(cfg.low_threshold) ?? num(lowE.state) ?? 20, 0);
  const fullThr = num(cfg.full_threshold) ?? num(fullE.state) ?? 90;
  const toSupply = (x: HassEntity, c: Cfg = {}): Supply => {
    const kindCfg = str(c.kind);
    const k = classify(x);
    const nm = str(c.name) ?? shortName(String(x.attributes.friendly_name ?? x.entity_id), printerName);
    const level = num(x.state);
    const waste = kindCfg === "waste_fill";
    const markerLow = num(x.attributes.marker_low_level);
    const thr = Math.max(lowThr, markerLow ?? 0);
    return {
      entity: x.entity_id, name: nm, level, waste, part: kindCfg === "part" || (!kindCfg && k === "part"),
      color: inkColor(`${nm} ${x.entity_id}`, c.color, x.attributes.marker_color) ?? (k === "waste" || waste ? "#8d6e63" : "#607d8b"),
      low: level !== undefined && (waste ? level >= fullThr : level <= thr),
    };
  };
  let supplies: Supply[] = cartCfg.length ? cartCfg.map((c, i) => toSupply(cartE[i]!, c)) : discovered.filter((x) => ["supply", "waste", "part"].includes(classify(x))).map((x) => toSupply(x));
  if (cfg.cartridge_order === "level") supplies = [...supplies].sort((a, b) => (a.level ?? 1e9) - (b.level ?? 1e9));
  const inks = supplies.filter((x) => !x.part);
  const parts = supplies.filter((x) => x.part);
  const counters = (counterIds.length ? counterE.filter((x) => x.state !== "unavailable") : discovered.filter((x) => classify(x) === "counter"));
  const hideFns = new Set(arr(cfg.hide_counters).map(String));
  const byFn = new Map<Fn, { total?: number; color?: number; black?: number; entity: string }>();
  for (const c of counters) {
    const v = num(c.state);
    if (v === undefined) continue;
    const { fn, color: isColor } = counterFn(c);
    if (hideFns.has(fn)) continue;
    const row = byFn.get(fn) ?? { entity: c.entity_id };
    if (isColor === true) row.color = (row.color ?? 0) + v; else if (isColor === false) row.black = (row.black ?? 0) + v; else row.total = (row.total ?? 0) + v;
    byFn.set(fn, row);
  }

  // Paper.
  let paperEmpty: boolean | undefined;
  if (str(cfg.paper_entity) && paperE.state !== "unavailable") {
    if (paperE.entity_id.startsWith("binary_sensor.")) paperEmpty = paperE.attributes.device_class === "problem" ? paperE.state === "on" : paperE.state === "off";
    else paperEmpty = num(paperE.state) === 0 || /empty|out|vide|leer|ures/i.test(paperE.state);
  }
  if (paperEmpty && st === "idle") st = "warning";

  const more = (entity?: string) => (cfg.more_info === false || !entity ? undefined : () => void run({ action: "more-info" }, entity).catch(() => {}));
  const fire = (entity: string) => {
    const d = entity.split(".")[0]!;
    const svc = d === "button" || d === "input_button" ? "press" : d === "script" ? "turn_on" : "turn_on";
    void call(d, svc, {}, { entity_id: entity }).catch(() => {});
  };
  const message = str(e.attributes.state_message) ?? str(e.attributes.printer_state_message) ?? str(e.attributes.status_message);
  const lowNames = inks.filter((x) => x.low).map((x) => x.name);
  const compact = cfg.compact === true ? "icon" : cfg.compact === "side" ? "side" : "full";
  const style = compact !== "full" ? "bars" : String(cfg.cartridge_style ?? "cartridges");
  const inside = style === "inside" && !str(cfg.image);
  const showAlert = cfg.alerts === "always" || (cfg.alerts !== "never" && inside && lowNames.length > 0);
  const type = ["mfp", "inkjet", "laser", "office"].includes(String(cfg.printer_type)) ? String(cfg.printer_type) : "mfp";

  // The drawing (or the user's photo).
  const imgW = typeof cfg.image_size === "number" ? cfg.image_size : typeof cfg.image_size === "string" && cfg.image_size.endsWith("%") ? (width * Number.parseFloat(cfg.image_size)) / 100 : 190;
  const W = Math.round(Math.min(width, compact === "side" ? 96 : imgW));
  const H = Math.round(W * (100 / 120));
  const shapes = drawPrinter(type, st, color, inside && cfg.show_supplies !== false ? inks : []);
  const photo = str(cfg.image)?.startsWith("/local/") ? String(cfg.image) : undefined;
  const drawing = (
    <ZStack width={W} height={photo ? W : H} opacity={st === "offline" ? 0.45 : 1}>
      {photo ? <Image path={photo} width={W} height={W} contentMode="fit" /> : shapes.map((p, i) => <Path key={i} d={p.d} viewBox="0 0 120 100" width={W} height={H} fill={p.fill} stroke={p.stroke} strokeWidth={p.w} opacity={p.o} dash={p.dash} flowSpeed={p.flow} lineCap="round" />)}
      {st === "stopped" || st === "warning" ? <Icon name="mdi:alert" size={Math.round(W * 0.2)} color={color} offsetX={inside ? W * 0.3 : 0} offsetY={inside ? -H * 0.3 : 0} /> : null}
    </ZStack>
  );

  // Supplies as cartridges or bars.
  const rowsN = cfg.cartridge_rows === undefined || cfg.cartridge_rows === "auto" ? (inks.length > 5 ? 2 : 1) : Math.max(1, Math.min(3, Number(cfg.cartridge_rows) || 1));
  const perRow = Math.ceil(inks.length / rowsN);
  const chunks: Supply[][] = [];
  for (let i = 0; i < inks.length; i += perRow) chunks.push(inks.slice(i, i + perRow));
  const pct = (x: Supply) => (x.level === undefined ? "—" : `${Math.round(x.level)}%`);
  const cartridge = (x: Supply) => (
    <Pressable key={x.entity} fillWidth onPress={more(x.entity)}>
      <VStack spacing={4} align="center" fillWidth>
        <ZStack align="bottom" width={24} height={52} background="secondary" backgroundOpacity={0.15} cornerRadius={5} borderColor={x.low ? "error" : undefined} borderWidth={x.low ? 1.5 : undefined}>
          <VStack width={24} height={Math.max(0, Math.round(52 * Math.min(100, x.level ?? 0) / 100))} background={x.color} backgroundOpacity={1} cornerRadius={4} />
        </ZStack>
        <Text size={12} weight="medium" color={x.low ? "error" : "primary"} lineLimit={1}>{pct(x)}</Text>
        <Text size={10} color="secondary" lineLimit={1} alignment="center">{x.name}</Text>
      </VStack>
    </Pressable>
  );
  const bar = (x: Supply) => (
    <Pressable key={x.entity} fillWidth onPress={more(x.entity)}>
      <VStack spacing={3} fillWidth>
        <HStack fillWidth><Text size={12} color="secondary" lineLimit={1}>{x.name}</Text><Spacer /><Text size={12} weight="medium" color={x.low ? "error" : "primary"}>{pct(x)}</Text></HStack>
        <Progress value={Math.max(0, Math.min(1, (x.level ?? 0) / 100))} color={x.color} thickness={6} fillWidth />
      </VStack>
    </Pressable>
  );
  const supplyNode = cfg.show_supplies === false || inks.length === 0 || inside ? null : style === "bars" ? (
    <VStack spacing={8} fillWidth>
      {cfg.cartridge_rows === undefined || cfg.cartridge_rows === "auto" ? inks.map(bar) : chunks.map((c, i) => <HStack key={i} spacing={10} fillWidth>{c.map(bar)}</HStack>)}
    </VStack>
  ) : (
    <VStack spacing={10} fillWidth>{chunks.map((c, i) => <HStack key={i} spacing={6} align="top" fillWidth>{c.map(cartridge)}</HStack>)}</VStack>
  );
  const partsNode = cfg.show_parts === false || parts.length === 0 ? null : <VStack spacing={6} fillWidth><Text style="caption" color="secondary">{s.parts}</Text>{parts.map(bar)}</VStack>;

  const line = (k: string, icon: string, label: string, value: string, entity?: string, c?: string) => (
    <Pressable key={k} fillWidth onPress={more(entity)}>
      <HStack spacing={8} align="center" fillWidth>
        <Icon name={icon} size={16} color={c ?? "secondary"} />
        <Text size={14} color="secondary" lineLimit={1}>{label}</Text>
        <Spacer minLength={6} />
        <Text size={14} weight="medium" color={c ?? "primary"} lineLimit={1}>{value}</Text>
      </HStack>
    </Pressable>
  );
  const fmtN = (n: number) => n.toLocaleString(appLang.startsWith("hu") ? "hu-HU" : "en-US");
  const lines: ReactNode[] = [];
  if (paperEmpty !== undefined) lines.push(line("paper", "mdi:tray-full", s.paper, paperEmpty ? s.paperEmpty : s.paperOk, paperE.entity_id, paperEmpty ? "error" : undefined));
  extraCfg.forEach((c, i) => {
    const x = extraE[i]!;
    if (x.state === "unavailable" && !x.attributes.friendly_name) return;
    const n = num(x.state);
    const unit = String(x.attributes.unit_of_measurement ?? "");
    const value = x.attributes.device_class === "timestamp" && Number.isFinite(Date.parse(x.state)) ? new Date(Date.parse(x.state)).toLocaleDateString(appLang) : n !== undefined ? `${fmtN(n)}${unit ? ` ${unit}` : ""}` : x.state;
    lines.push(line(`x${i}`, str(c.icon) ?? "mdi:information-outline", str(c.name) ?? shortName(String(x.attributes.friendly_name ?? x.entity_id), printerName), value, x.entity_id));
  });
  const counterNode = cfg.show_counters === false || byFn.size === 0 ? null : (
    <VStack spacing={5} fillWidth>
      {[...byFn.entries()].map(([fn, r]) => {
        const parts2 = [r.total !== undefined ? fmtN(r.total) : undefined, r.black !== undefined ? `${fmtN(r.black)} ${s.black}` : undefined, r.color !== undefined ? `${fmtN(r.color)} ${s.color}` : undefined].filter(Boolean);
        return line(fn, fn === "scan" ? "mdi:scanner" : fn === "copy" ? "mdi:content-copy" : fn === "fax" ? "mdi:fax" : "mdi:file-document-multiple-outline", s.fns[fn]!, parts2.join(" · "), r.entity);
      })}
    </VStack>
  );

  const buttons: { k: string; icon: string; label: string; on?: boolean; press: () => void }[] = [];
  if (str(cfg.plug_entity)) buttons.push({ k: "plug", icon: "mdi:power", label: s.power, on: plugE.state === "on", press: () => { const d = String(cfg.plug_entity).split(".")[0]!; void call(d, "toggle", {}, { entity_id: String(cfg.plug_entity) }).catch(() => {}); } });
  if (str(cfg.print_entity)) buttons.push({ k: "print", icon: "mdi:printer", label: s.testPrint, press: () => fire(String(cfg.print_entity)) });
  if (str(cfg.refresh_entity)) buttons.push({ k: "refresh", icon: "mdi:refresh", label: s.refresh, press: () => fire(String(cfg.refresh_entity)) });
  const buttonRow = buttons.length === 0 ? null : (
    <HStack spacing={8} fillWidth>
      {buttons.map((b) => (
        <Pressable key={b.k} fillWidth onPress={b.press} padding={compact === "full" ? 9 : 6} cornerRadius={12} background={b.on ? "on" : "secondary"} backgroundOpacity={0.12} accessibilityLabel={b.label}>
          <HStack spacing={6} align="center" fillWidth><Spacer /><Icon name={b.icon} size={18} color={b.on ? "on" : "primary"} />{compact === "full" && buttons.length <= 2 ? <Text style="subheadline" weight="medium" lineLimit={1}>{b.label}</Text> : null}<Spacer /></HStack>
        </Pressable>
      ))}
    </HStack>
  );
  const powerNode = cfg.show_power !== false && watts !== undefined ? <HStack spacing={2} align="center"><Icon name="mdi:flash" size={14} color="secondary" /><Text style="caption" color="secondary">{`${Math.round(watts)} W`}</Text></HStack> : null;
  const head = (align: "center" | "leading") => (
    <Pressable onPress={more(id)} fillWidth>
      <VStack spacing={2} align={align} fillWidth>
        <Text style="headline" lineLimit={1}>{name}</Text>
        <Text style="subheadline" weight="medium" color={color} lineLimit={1}>{s.states[st]!}</Text>
        {cfg.show_message !== false && message ? <Text style="caption" color="secondary" lineLimit={2} alignment={align === "center" ? "center" : "leading"}>{message}</Text> : null}
      </VStack>
    </Pressable>
  );
  const alertNode = showAlert && lowNames.length ? (
    <HStack spacing={6} align="center" fillWidth padding={8} background="warning" backgroundOpacity={0.14} cornerRadius={10}>
      <Icon name="mdi:water-alert" size={16} color="warning" /><Text style="caption" color="warning" lineLimit={2}>{s.low(lowNames.join(", "))}</Text><Spacer />
    </HStack>
  ) : null;
  const body = (
    <>
      {supplyNode}
      {alertNode}
      {partsNode}
      {lines.length ? <VStack spacing={6} fillWidth>{lines}</VStack> : null}
      {counterNode}
      {buttonRow}
    </>
  );
  if (compact === "full") {
    const top = cfg.name_position === "top";
    return (
      <VStack spacing={10} fillWidth>
        {top ? <HStack spacing={8} align="center" fillWidth><Text style="headline" lineLimit={1}>{name}</Text><Spacer />{powerNode}</HStack> : powerNode ? <HStack fillWidth><Spacer />{powerNode}</HStack> : null}
        <Pressable onPress={more(id)} fillWidth><HStack fillWidth><Spacer />{drawing}<Spacer /></HStack></Pressable>
        {top ? <VStack spacing={2} align="center" fillWidth><Text style="subheadline" weight="medium" color={color}>{s.states[st]!}</Text>{message && cfg.show_message !== false ? <Text style="caption" color="secondary" lineLimit={2} alignment="center">{message}</Text> : null}</VStack> : head("center")}
        {body}
      </VStack>
    );
  }
  return (
    <VStack spacing={10} fillWidth>
      <HStack spacing={12} align="center" fillWidth>
        {compact === "side" ? drawing : <Icon name={st === "offline" ? "mdi:printer-off" : st === "stopped" || st === "warning" ? "mdi:printer-alert" : "mdi:printer"} size={26} color={color} padding={8} background={color} backgroundOpacity={0.15} cornerRadius={20} />}
        {head("leading")}
        {powerNode}
      </HStack>
      {body}
    </VStack>
  );
}
