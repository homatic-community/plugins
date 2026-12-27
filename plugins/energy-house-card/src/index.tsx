import type { ReactNode } from "react";
import { HStack, Icon, Path, Pressable, Text, VStack, ZStack, useAction, useConfig, useEntity, useLayout, useLocale, type HassEntity } from "@homatic/sdk";
import { fmtW, num, shade, sky, split, watts } from "./model.ts";
import { strings } from "./strings.ts";

type Cfg = Record<string, unknown>;
const VB = "0 0 200 150";
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);
const obj = (v: unknown): Cfg => (v && typeof v === "object" && !Array.isArray(v) ? (v as Cfg) : {});
const hex = (v: unknown, d: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : d);
const ROLE_AT: Record<string, [number, number]> = { solar: [100, 22], home: [62, 120], grid: [176, 40], battery: [26, 74], car: [160, 138] };
const COLORS = { solar: "#f5b301", grid: "#6b7cff", battery: "#22c55e", home: "#06b6d4", car: "#a855f7", export: "#8b5cf6" };

function useMany(ids: (string | undefined)[], n: number): HassEntity[] {
  return Array.from({ length: n }, (_, i) => ids[i]).map((id) => useEntity(id)); // eslint-disable-line react-hooks/rules-of-hooks -- fixed length
}

export default function EnergyHouseCard() {
  const cfg = useConfig<Cfg>();
  const { language: appLang } = useLocale();
  const language = str(cfg.language) ?? appLang;
  const s = strings(language);
  const { width } = useLayout();
  const run = useAction();
  const ent = obj(cfg.entities);
  const e = (k: string) => str(ent[k]);
  const solarE = useEntity(e("solar_power")), homeE = useEntity(e("home_power")), gridE = useEntity(e("grid_power"));
  const batE = useEntity(e("battery_power")), socE = useEntity(e("battery_soc")), carE = useEntity(e("car_power"));
  const carSocE = useEntity(e("car_soc")), plugE = useEntity(e("car_plugged")), weatherE = useEntity(e("weather")), sunE = useEntity(e("weather") ? "sun.sun" : undefined);
  const totalsKeys = ["solar_energy_today", "home_energy_today", "grid_import_today", "grid_export_today", "car_energy_today"];
  const totE = useMany(totalsKeys.map(e), 5);
  const places = (Array.isArray(cfg.places) ? cfg.places : []).map(obj).slice(0, 8);
  const placeE = useMany(places.map((p) => str(p.entity)), 8);

  const names = { ...s.names, ...Object.fromEntries(Object.entries(obj(cfg.names)).filter(([, v]) => typeof v === "string")) } as Record<string, string>;
  const invG = cfg.invert_grid === true ? -1 : 1;
  const invB = cfg.invert_battery === true ? -1 : 1;
  const p = { solar: watts(solarE), home: watts(homeE), grid: watts(gridE) !== undefined ? watts(gridE)! * invG : undefined, battery: watts(batE) !== undefined ? watts(batE)! * invB : undefined, car: watts(carE) };
  if (Object.values(p).every((v) => v === undefined) && !Object.keys(ent).length) return <VStack fillWidth align="leading"><Text style="caption" color="error">{s.missing}</Text></VStack>;
  const show = obj(cfg.show);
  const has = { solar: e("solar_power") !== undefined && show.solar !== false, battery: e("battery_power") !== undefined && show.battery !== false, car: e("car_power") !== undefined && show.car !== false, grid: e("grid_power") !== undefined && show.grid !== false, veg: show.vegetation !== false };
  const f = split(p, cfg.home_includes_car !== false);
  const thr = num(cfg.flow_threshold) ?? 10;
  const animate = cfg.static_flows !== true && cfg.animations !== false;
  const colors = obj(cfg.colors);
  const walls = hex(colors.walls, "#f4f4f5");
  const deck = hex(colors.deck, "#a1887f");
  const carColor = hex(colors.car, "#e11d48");

  const W = Math.round(Math.min(width, 420));
  const H = Math.round((W * 150) / 200);
  const k = W / 200;
  const layers: ReactNode[] = [];
  const P = (key: string, d: string, pr: Record<string, unknown>) => layers.push(<Path key={key} d={d} viewBox={VB} width={W} height={H} lineJoin="round" lineCap="round" {...pr} />);
  // Ground, garden, house (isometric box with a flat roof), panels, battery, carport, car, pole.
  P("ground", "M100 146 L192 100 L100 54 L8 100 Z", { fill: has.veg ? "#86efac" : "secondary", opacity: has.veg ? 0.35 : 0.12 });
  if (has.veg) { P("tree", "M178 98 V88", { stroke: "#78350f", strokeWidth: 2 }); P("crown", "M172 88 A6 6 0 1 0 184 88 A6 6 0 1 0 172 88 Z", { fill: "#16a34a", opacity: 0.85 }); }
  P("deck", "M56 104 L100 126 L132 110 L88 88 Z", { fill: deck, opacity: 0.8 });
  P("wallL", "M56 64 L100 86 L100 120 L56 98 Z", { fill: shade(walls, 0.06) });
  P("wallR", "M100 86 L144 64 L144 98 L100 120 Z", { fill: shade(walls, 0.2) });
  P("roof", "M56 64 L100 42 L144 64 L100 86 Z", { fill: shade(walls, 0.32) });
  P("edges", "M56 64 L100 86 L144 64 M100 86 V120", { stroke: "secondary", strokeWidth: 0.6, opacity: 0.5 });
  P("windows", "M64 80 L74 85 L74 93 L64 88 Z M80 88 L90 93 L90 101 L80 96 Z M124 86 L134 81 L134 89 L124 94 Z", { fill: "#93c5fd", opacity: 0.85 });
  P("door", "M108 114 L116 110 L116 96 L108 100 Z", { fill: deck });
  if (has.solar) {
    P("panels", "M70 62 L100 47 L126 60 L96 75 Z", { fill: "#1e3a8a", opacity: (p.solar ?? 0) > thr ? 0.95 : 0.6 });
    P("panelg", "M80 57 L106 70 M90 52 L116 65 M83 68 L113 53", { stroke: "#93c5fd", strokeWidth: 0.5, opacity: 0.7 });
  }
  if (has.battery) {
    P("batF", "M22 84 L32 89 L32 105 L22 100 Z", { fill: "#e5e7eb" });
    P("batS", "M32 89 L38 86 L38 102 L32 105 Z", { fill: "#cbd5e1" });
    P("batT", "M22 84 L28 81 L38 86 L32 89 Z", { fill: "#f8fafc" });
    const soc = Math.max(0, Math.min(100, num(socE.state) ?? 0));
    P("batL", `M24 ${101 - (soc / 100) * 12} L30 ${104 - (soc / 100) * 12} L30 104 L24 101 Z`, { fill: soc < 20 ? "#ef4444" : COLORS.battery, opacity: 0.85 });
  }
  if (has.car) {
    P("carport", "M138 120 L170 104 L170 88 M138 120 V104 L170 88", { stroke: "secondary", strokeWidth: 1, opacity: 0.6 });
    P("wallbox", "M134 100 L138 98 L138 106 L134 108 Z", { fill: "#334155" });
  }
  if (has.grid) P("pole", "M182 92 V40 M176 46 H188 M178 52 H186", { stroke: "#78716c", strokeWidth: 1.6 });

  // Flows.
  const fl = (key: string, d: string, w: number, c: string) => {
    if (w <= thr) return;
    P(`${key}g`, d, { stroke: c, strokeWidth: 3.2, opacity: 0.18 });
    // 14–32 pt/s on screen like the other flow cards, whatever the card's width.
    P(key, d, { stroke: c, strokeWidth: 2.2, dash: [3, 9], flowSpeed: animate ? (14 + 18 * Math.min(1, w / 5000)) / k : 0, opacity: 0.95 });
  };
  const HOME: [number, number] = [96, 96];
  if (has.solar) {
    if (has.battery) fl("s2b", "M84 66 Q50 66 32 86", f.solarToBattery, COLORS.solar);
    fl("s2h", `M98 62 Q104 78 ${HOME[0]} ${HOME[1]}`, f.solarToHome, COLORS.solar);
    if (has.grid) fl("s2g", "M114 58 Q150 40 180 46", f.solarToGrid, COLORS.export);
  }
  if (has.grid) fl("g2h", `M180 52 Q150 70 ${HOME[0] + 8} ${HOME[1] - 2}`, f.gridToHome + f.gridToBattery, COLORS.grid);
  if (has.battery) {
    fl("b2h", `M36 96 Q66 104 ${HOME[0] - 4} ${HOME[1] + 2}`, f.batteryToHome, COLORS.battery);
    fl("h2b", `M${HOME[0] - 4} ${HOME[1] + 4} Q66 108 36 98`, f.gridToBattery, COLORS.grid);
    if (has.grid) fl("b2g", "M34 84 Q100 20 180 48", f.batteryToGrid, COLORS.export);
  }
  if (has.car) fl("h2c", `M${HOME[0] + 6} ${HOME[1] + 6} Q130 112 140 116`, f.homeToCar, COLORS.car);

  // Values over the picture, at the default places or where `places` puts them (x / y in %).
  const at = (x: number, y: number) => ({ offsetX: (x - 100) * k, offsetY: (y - 75) * k });
  const pct = (pl: Cfg): [number, number] | undefined => (num(pl.x) !== undefined && num(pl.y) !== undefined ? [num(pl.x)! * 2, num(pl.y)! * 1.5] : undefined);
  const rolePos: Record<string, [number, number]> = { ...ROLE_AT };
  for (const pl of places) if (str(pl.role) && pct(pl)) rolePos[String(pl.role)] = pct(pl)!;
  const tag = (key: string, [x, y]: [number, number], label: string, value: string, c: string, icon?: string, entity?: string) => (
    <Pressable key={key} {...at(x, y)} onPress={entity ? () => void run({ action: "more-info" }, entity).catch(() => {}) : undefined} padding={3} cornerRadius={8} background="#ffffff" backgroundOpacity={0.75}>
      <VStack spacing={0} align="center">
        <HStack spacing={2} align="center">{icon ? <Icon name={icon} size={Math.max(10, Math.round(6 * k))} color={c} /> : null}<Text size={Math.max(9, Math.round(5.2 * k))} color="#475569" lineLimit={1}>{label}</Text></HStack>
        <Text size={Math.max(11, Math.round(7 * k))} weight="bold" color={c} monospacedDigit lineLimit={1}>{value}</Text>
      </VStack>
    </Pressable>
  );
  const tags: ReactNode[] = [];
  if (has.solar && p.solar !== undefined) tags.push(tag("solar", rolePos.solar!, names.solar!, fmtW(Math.max(0, p.solar), language), COLORS.solar, "mdi:solar-power-variant", e("solar_power")));
  if (f.homeOnly !== undefined) tags.push(tag("home", rolePos.home!, names.home!, fmtW(f.homeOnly, language), COLORS.home, "mdi:home", e("home_power")));
  if (has.grid && p.grid !== undefined) tags.push(tag("grid", rolePos.grid!, names.grid!, fmtW(Math.abs(p.grid), language), p.grid < -thr ? COLORS.export : COLORS.grid, p.grid < -thr ? "mdi:transmission-tower-export" : "mdi:transmission-tower-import", e("grid_power")));
  if (has.battery) {
    const soc = num(socE.state);
    tags.push(tag("battery", rolePos.battery!, names.battery!, [soc !== undefined ? `${Math.round(soc)}%` : undefined, p.battery !== undefined ? fmtW(Math.abs(p.battery), language) : undefined].filter(Boolean).join(" · "), COLORS.battery, (p.battery ?? 0) < -thr ? "mdi:battery-charging" : "mdi:battery", e("battery_power")));
  }
  if (has.car) {
    const cs = num(carSocE.state);
    const plugged = e("car_plugged") ? plugE.state === "on" : undefined;
    tags.push(<Icon key="carIcon" name={plugged === false ? "mdi:car-side" : "mdi:car-electric"} size={Math.round(16 * k)} color={carColor} {...at(156, 116)} />);
    tags.push(tag("car", rolePos.car!, names.car!, [p.car !== undefined ? fmtW(p.car, language) : undefined, cs !== undefined ? `${Math.round(cs)}%` : undefined].filter(Boolean).join(" · "), COLORS.car, plugged ? "mdi:ev-plug-type2" : undefined, e("car_power")));
  }
  places.forEach((pl, i) => {
    if (str(pl.role) || !str(pl.entity) || !pct(pl)) return;
    const pe = placeE[i]!;
    const n = num(pe.state);
    const d = num(pl.decimals);
    const v = n === undefined ? String(pe.state) : `${d !== undefined ? n.toFixed(d) : n}${pe.attributes.unit_of_measurement ? ` ${String(pe.attributes.unit_of_measurement)}` : ""}`;
    tags.push(tag(`pl${i}`, pct(pl)!, str(pl.name) ?? String(pe.attributes.friendly_name ?? pl.entity), v, hex(pl.color, "#475569"), str(pl.icon), String(pl.entity)));
  });
  const sk = sky(weatherE, sunE);
  if (sk) tags.push(<Icon key="sky" name={{ sun: "mdi:weather-sunny", moon: "mdi:weather-night", cloud: "mdi:weather-cloudy", rain: "mdi:weather-pouring", snow: "mdi:weather-snowy-heavy" }[sk]} size={Math.round(18 * k)} color={sk === "sun" ? "#f5b301" : sk === "moon" ? "#a5b4fc" : "#94a3b8"} {...at(22, 22)} />);

  // Today's totals.
  const totals: [string, string, string][] = [];
  const kwhOf = (i: number) => { const x = totE[i]!; const n = num(x.state); return n === undefined ? undefined : `${n.toFixed(1)} ${String(x.attributes.unit_of_measurement ?? "kWh")}`; };
  const labels = [names.solar!, names.home!, s.imported, s.exported, names.car!];
  const icons = ["mdi:solar-power-variant", "mdi:home-lightning-bolt", "mdi:transmission-tower-import", "mdi:transmission-tower-export", "mdi:car-electric"];
  totalsKeys.forEach((_, i) => { const v = kwhOf(i); if (v) totals.push([icons[i]!, labels[i]!, v]); });
  return (
    <VStack spacing={10} fillWidth>
      <HStack fillWidth><VStack fillWidth /><ZStack width={W} height={H}>{layers}{tags}</ZStack><VStack fillWidth /></HStack>
      {totals.length ? (
        <VStack spacing={4} fillWidth>
          <Text style="caption" color="secondary">{s.today}</Text>
          <HStack spacing={6} fillWidth>
            {totals.map(([icon, l, v]) => (
              <VStack key={l} spacing={2} align="center" fillWidth padding={6} background="secondary" backgroundOpacity={0.08} cornerRadius={10}>
                <Icon name={icon} size={15} color="secondary" />
                <Text size={12} weight="semibold" lineLimit={1}>{v}</Text>
                <Text size={9} color="secondary" lineLimit={1}>{l}</Text>
              </VStack>
            ))}
          </HStack>
        </VStack>
      ) : null}
    </VStack>
  );
}
