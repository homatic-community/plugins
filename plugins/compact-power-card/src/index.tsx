import { useState } from "react";
import { HStack, Icon, Path, Pressable, Text, VStack, ZStack, useAction, useConfig, useEntities, useLayout, useLocale } from "@homatic/sdk";
import type { HassEntity } from "@homatic/sdk";
import { colourOf, mix } from "./colors.ts";
import { belowThreshold, clamp, combinedSoc, elbow, flowsOf, formatPower, isObj, list, numOf, str, toWatts, type Battery, type Obj } from "./model.ts";

const T = {
  en: { empty: "Add at least one of `entities.pv`, `entities.grid` or `entities.battery`.", home: "Home", failed: "The action failed." },
  hu: { empty: "Adj meg legalább egyet: `entities.pv`, `entities.grid` vagy `entities.battery`.", home: "Otthon", failed: "A művelet nem sikerült." },
};
const COLOR = { pv: "#f5b301", grid: "#4f9bd9", battery: "#e16d6d", home: "#9b7de0" };

type Reader = (id: string | undefined, attribute?: string) => { raw: number | undefined; unit: string | undefined; e: HassEntity | undefined };

export default function Card() {
  const c = useConfig<Obj>();
  const { language } = useLocale();
  const { width } = useLayout();
  const t = language.toLowerCase().startsWith("hu") ? T.hu : T.en;
  const run = useAction();
  const all = useEntities();
  const byId = new Map(all.map((x) => [x.entity_id, x]));
  const [error, setError] = useState<string | undefined>();
  const read: Reader = (id, attribute) => {
    const e = id ? byId.get(id) : undefined;
    if (!e || ["unavailable", "unknown"].includes(e.state)) return { raw: undefined, unit: undefined, e };
    const v = attribute ? e.attributes[attribute] : e.state;
    return { raw: numOf(v), unit: attribute ? str(c.unit) : str(e.attributes.unit_of_measurement), e };
  };
  const watts = (id: string | undefined, unit?: string): number | undefined => { const r = read(id); return r.raw === undefined ? undefined : toWatts(r.raw, unit ?? r.unit); };

  const ents = isObj(c.entities) ? c.entities : {};
  const pvCfg = isObj(ents.pv) ? ents.pv : undefined;
  const gridCfg = isObj(ents.grid) ? ents.grid : undefined;
  const homeCfg = isObj(ents.home) ? ents.home : undefined;
  const batCfgs = list(ents.battery);
  const mode = c.threshold_mode === "display_only" ? "display_only" : "calculations";
  const decimalsCard = numOf(c.decimal_places);
  const forcedUnit = str(c.power_unit);
  const thr = (o: Obj | undefined) => numOf(o?.threshold);
  const calc = (w: number | undefined, th: number | undefined) => (w === undefined ? 0 : mode === "calculations" && belowThreshold(w, th) ? 0 : w);

  // PV, grid, batteries.
  const pvRaw = pvCfg ? watts(str(pvCfg.entity)) : undefined;
  const gridDirectional = !!(gridCfg && (str(gridCfg.import_entity) || str(gridCfg.export_entity)));
  let gridRaw: number | undefined;
  if (gridCfg) {
    if (gridDirectional) {
      const imp = watts(str(gridCfg.import_entity)), exp = watts(str(gridCfg.export_entity));
      gridRaw = imp === undefined && exp === undefined ? undefined : (exp ?? 0) - (imp ?? 0);
    } else {
      const w = watts(str(gridCfg.entity));
      gridRaw = w === undefined ? undefined : gridCfg.invert_state_values === true ? -w : w;
    }
  }
  const batItems = batCfgs.map((b) => {
    const directional = !!(str(b.charge_entity) || str(b.discharge_entity));
    let w: number | undefined;
    if (directional) {
      const ch = watts(str(b.charge_entity)), di = watts(str(b.discharge_entity));
      w = ch === undefined && di === undefined ? undefined : (di ?? 0) - (ch ?? 0);
    } else {
      const raw = watts(str(b.entity));
      w = raw === undefined ? undefined : b.invert_state_values === true ? -raw : raw;
    }
    const soc = read(str(b.battery_soc)).raw;
    return { cfg: b, w, soc, capacity: numOf(b.battery_capacity), showSoc: b.show_soc === true };
  });
  const pv = pvCfg ? calc(pvRaw, thr(pvCfg)) : 0;
  const grid = gridCfg ? calc(gridRaw, thr(gridCfg)) : 0;
  const battery = batItems.reduce((a, b) => a + calc(b.w, thr(b.cfg)), 0);
  const homeRead = homeCfg ? watts(str(homeCfg.entity)) : undefined;

  // Devices.
  const devices = list(c.devices);
  const subtractAll = c.subtract_devices_from_home === true;
  const deviceRows = devices.map((d) => {
    const attr = str(d.attribute);
    const r = read(str(d.entity), attr);
    const isPower = !attr && r.e?.attributes.device_class === "power";
    const w = r.raw === undefined ? undefined : isPower || ["W", "kW", "MW"].includes(r.unit ?? "") ? toWatts(r.raw, r.unit) : undefined;
    const subtract = d.subtract_from_home !== undefined ? d.subtract_from_home === true : subtractAll;
    const th = numOf(d.threshold);
    const below = w !== undefined ? belowThreshold(w, th) : false;
    return { cfg: d, r, w, isPower, subtract, below, th };
  });
  const devicesTotal = deviceRows.reduce((a, d) => (d.subtract && d.isPower && d.w !== undefined && !(mode === "calculations" && d.below) && d.w > 0 ? a + d.w : a), 0);
  const f = flowsOf(pv, grid, battery, homeRead, devicesTotal);

  if (!pvCfg && !gridCfg && !batCfgs.length) return <Text color="error">{t.empty}</Text>;

  // Geometry.
  const W = Math.floor(width);
  const cx = W / 2;
  const topY = 0, lineY0 = 100, homeY = 152;
  const nodes: { key: string; x: number; cfg: Obj | undefined }[] = [];
  if (gridCfg) nodes.push({ key: "grid", x: batCfgs.length || pvCfg ? 56 : cx, cfg: gridCfg });
  if (pvCfg) nodes.push({ key: "pv", x: cx, cfg: pvCfg });
  if (batCfgs.length) nodes.push({ key: "battery", x: W - 56, cfg: batCfgs[0] });
  const factor = clamp(numOf(c.curve_factor) ?? 1, 0, 5);
  const cols = Math.max(1, Math.floor((W + 6) / 90));
  const deviceRowsCount = Math.ceil(deviceRows.filter((d) => !(d.cfg.force_hide_under_threshold === true && (d.w === undefined ? false : d.below || (d.th === undefined && d.w <= 0)))).length / cols);
  const H = 196 + (deviceRowsCount ? deviceRowsCount * 62 + 4 : 0);
  const speed = (w: number, th?: number) => (w > 0 && !belowThreshold(w, th) ? 26 : 0);
  const colourFor = (key: "pv" | "grid" | "battery" | "home", o: Obj | undefined) => colourOf(o?.color) ?? COLOR[key];
  const pvColour = colourFor("pv", pvCfg), gridColour = colourFor("grid", gridCfg), batColour = colourFor("battery", batCfgs[0]);
  const homeColour = c.disable_home_gradient === true ? colourFor("home", homeCfg) : (() => {
    const parts: [string, number][] = [[pvColour, Math.min(pv, f.home)], [gridColour, f.gridImport], [batColour, f.batteryDischarge]];
    const sum = parts.reduce((a, p) => a + p[1], 0);
    if (sum <= 0) return colourFor("home", homeCfg);
    let acc = parts[0]![0], w = parts[0]![1];
    for (let i = 1; i < parts.length; i++) { const p = parts[i]!; if (p[1] <= 0) continue; acc = w > 0 ? mix(acc, p[0], p[1] / (w + p[1])) : p[0]; w += p[1]; }
    return acc;
  })();

  const act = (cfg: Obj | undefined, id: string | undefined) => {
    setError(undefined);
    const nav = cfg?.tap_action === "navigate" && str(cfg.navigation_path) ? { action: "navigate", navigation_path: str(cfg.navigation_path)! } : { action: "more-info" };
    run(nav, id).catch(() => setError(t.failed));
  };
  const toggle = (id: string) => { setError(undefined); run({ action: "toggle" }, id).catch(() => setError(t.failed)); };
  const fmt = (w: number, o: Obj | undefined) => formatPower(w, str(o?.unit) ?? str(o?.unit_of_measurement) ?? forcedUnit, numOf(o?.decimal_places) ?? decimalsCard, language);

  const labelsOf = (o: Obj | undefined, extra: Obj[] = []) => [...list(o?.labels), ...extra].slice(0, 2).map((l) => {
    const r = read(str(l.entity), str(l.attribute));
    const d = numOf(l.decimal_places) ?? decimalsCard;
    const unit = str(l.unit) ?? str(l.unit_of_measurement) ?? r.unit ?? "";
    let text = r.raw !== undefined ? (d !== undefined ? r.raw.toFixed(d) : String(r.raw)) : (r.e && !["unavailable", "unknown"].includes(r.e.state) ? r.e.state : "–");
    if (r.raw !== undefined && r.raw > 999 && ["kWh"].includes(unit)) text = (r.raw / 1000).toFixed(d ?? 1);
    return { icon: str(l.icon), text: `${text}${unit && !(r.raw !== undefined && r.raw > 999 && unit === "kWh") ? ` ${unit}` : unit === "kWh" && r.raw !== undefined && r.raw > 999 ? " MWh" : ""}`, colour: colourOf(l.color), dim: belowThreshold(r.raw ?? 0, numOf(l.threshold)) && l.threshold !== undefined };
  });
  const soc = combinedSoc(batItems.map((b): Battery => ({ watts: b.w ?? 0, soc: b.soc, capacity: b.capacity })));
  const showSoc = batItems.some((b) => b.showSoc) && soc !== undefined;

  const node = (key: string, x: number, icon: string, colour: string, value: number | undefined, o: Obj | undefined, active: boolean, labels: { icon?: string; text: string; colour?: string; dim: boolean }[], id: string | undefined, suffix?: string) => (
    <Pressable key={key} onPress={() => act(o, id)} accessibilityLabel={key} width={104} height={96} offsetX={x - 52} offsetY={topY}>
      <VStack spacing={1} align="center" width={104} opacity={active ? 1 : 0.55}>
        <Icon name={icon} size={30} color={colour as never} />
        <Text size={15} weight="semibold" monospacedDigit lineLimit={1}>{value === undefined ? "–" : `${fmt(value, o).text} ${fmt(value, o).unit}${suffix ?? ""}`}</Text>
        {labels.map((l, i) => (
          <HStack key={i} spacing={2} opacity={l.dim ? 0.45 : 1}>
            {l.icon ? <Icon name={l.icon} size={12} color={(l.colour ?? "secondary") as never} /> : null}
            <Text size={11} color={(l.colour ?? "secondary") as never} lineLimit={1}>{l.text}</Text>
          </HStack>
        ))}
      </VStack>
    </Pressable>
  );
  const pvIcon = str(pvCfg?.icon) ?? "mdi:solar-power";
  const gridIcon = str(gridCfg?.icon) ?? "mdi:transmission-tower";
  const batIcon = str(batCfgs[0]?.icon) ?? (soc !== undefined ? (soc > 90 ? "mdi:battery" : soc > 60 ? "mdi:battery-70" : soc > 30 ? "mdi:battery-40" : "mdi:battery-10") : "mdi:battery");
  const homeIcon = str(homeCfg?.icon) ?? "mdi:home";
  const view = `0 0 ${W} ${H}`;
  const flowPath = (key: string, d: string, colour: string, s: number) => <Path key={key} d={d} viewBox={view} width={W} height={H} stroke={colour as never} strokeWidth={3} lineCap="round" lineJoin="round" dash={[6, 6]} flowSpeed={s} opacity={s !== 0 ? 1 : 0.3} />;
  const gridNode = nodes.find((n) => n.key === "grid"), pvNode = nodes.find((n) => n.key === "pv"), batNode = nodes.find((n) => n.key === "battery");
  const visibleDevices = deviceRows.filter((d) => !(d.cfg.force_hide_under_threshold === true && (d.w === undefined ? false : d.below || (d.th === undefined && d.w <= 0))));

  return (
    <VStack spacing={4} align="leading">
      <ZStack align="topLeading" width={W} height={H}>
        {pvNode ? flowPath("p-pv", elbow(pvNode.x, lineY0, cx, homeY - 24, 0), pvColour, speed(f.pv, thr(pvCfg))) : null}
        {gridNode ? flowPath("p-grid", elbow(gridNode.x, lineY0, cx - 30, homeY, factor), gridColour, f.gridImport > 0 ? speed(f.gridImport, thr(gridCfg)) : -speed(f.gridExport, thr(gridCfg))) : null}
        {batNode ? flowPath("p-bat", elbow(batNode.x, lineY0, cx + 30, homeY, factor), batColour, f.batteryDischarge > 0 ? speed(f.batteryDischarge, thr(batCfgs[0])) : -speed(f.batteryCharge, thr(batCfgs[0]))) : null}
        {pvNode ? node("pv", pvNode.x, pvIcon, pvColour, pvRaw === undefined ? undefined : Math.max(0, pv), pvCfg, !belowThreshold(pvRaw ?? 0, thr(pvCfg)), labelsOf(pvCfg), str(pvCfg?.entity)) : null}
        {gridNode ? node("grid", gridNode.x, gridIcon, gridColour, gridRaw === undefined ? undefined : Math.abs(grid), gridCfg, !belowThreshold(gridRaw ?? 0, thr(gridCfg)), labelsOf(gridCfg), str(gridCfg?.entity) ?? str(gridCfg?.import_entity)) : null}
        {batNode ? node("battery", batNode.x, batIcon, batColour, batItems.every((b) => b.w === undefined) ? undefined : Math.abs(battery), batCfgs[0], !belowThreshold(battery, thr(batCfgs[0])), [...labelsOf(undefined, list(ents.battery_labels)), ...(showSoc ? [{ icon: undefined, text: `${Math.round(soc!)}%`, colour: undefined, dim: false }] : [])].slice(0, 2), str(batCfgs[0]?.entity) ?? str(batCfgs[0]?.charge_entity)) : null}
        <Pressable onPress={() => act(homeCfg, str(homeCfg?.entity))} accessibilityLabel={t.home} width={120} height={64} offsetX={cx - 60} offsetY={homeY - 26}>
          <VStack spacing={1} align="center" width={120}>
            <HStack width={44} height={44} background={homeColour as never} backgroundOpacity={0.22} cornerRadius={22} align="center"><Icon name={homeIcon} size={28} color={homeColour as never} /></HStack>
            <Text size={15} weight="semibold" monospacedDigit>{`${formatPower(f.home, forcedUnit, numOf(homeCfg?.decimal_places) ?? decimalsCard, language).text} ${formatPower(f.home, forcedUnit, undefined, language).unit}`}</Text>
          </VStack>
        </Pressable>
        {visibleDevices.map((d, i) => {
          const col = i % cols, row = Math.floor(i / cols);
          const bw = Math.floor((W - 6 * (cols - 1)) / cols);
          const name = str(d.cfg.name);
          const label = name && byId.get(name) ? str(byId.get(name)!.attributes.friendly_name) ?? name : name;
          const colour = colourOf(d.cfg.color) ?? "#94a3b8";
          const text = d.w !== undefined && (d.isPower || ["W", "kW", "MW"].includes(d.r.unit ?? "")) ? `${formatPower(d.w, forcedUnit, numOf(d.cfg.decimal_places) ?? decimalsCard, language).text} ${formatPower(d.w, forcedUnit, undefined, language).unit}` : d.r.raw !== undefined ? `${numOf(d.cfg.decimal_places) !== undefined ? d.r.raw.toFixed(numOf(d.cfg.decimal_places)) : d.r.raw}${str(d.cfg.unit) ?? d.r.unit ? ` ${str(d.cfg.unit) ?? d.r.unit}` : ""}` : "–";
          const sw = str(d.cfg.switch_entity);
          return (
            <Pressable key={i} onPress={() => (sw ? toggle(sw) : act(d.cfg, str(d.cfg.entity)))} accessibilityLabel={label ?? str(d.cfg.entity) ?? "device"} width={bw} height={56} offsetX={col * (bw + 6)} offsetY={196 + row * 62}>
              <VStack spacing={1} align="center" width={bw} padding={4} background="off" backgroundOpacity={0.14} cornerRadius={12} opacity={d.below ? 0.5 : 1}>
                <Icon name={str(d.cfg.icon) ?? "mdi:flash"} size={20} color={colour as never} />
                <Text size={12} weight="semibold" monospacedDigit lineLimit={1}>{text}</Text>
                {label ? <Text size={10} color="secondary" lineLimit={1}>{label}</Text> : null}
              </VStack>
            </Pressable>
          );
        })}
      </ZStack>
      {error ? <Text style="caption" color="error">{error}</Text> : null}
    </VStack>
  );
}
