import { Path, Pressable, Text, VStack, ZStack, arcPath, useAction, useConfig, useEntity, useLayout, useLocale } from "@homatic/sdk";
import { Header, Tiles, arr, extraTiles, fmtCost, fmtNum, fmtPower, kwh, num, ok, priceOf, str, useMany, watts, type Cfg, type Tile } from "./common.tsx";
import { strings } from "./strings.ts";

const VB = "0 0 200 110";

export default function SolarCard() {
  const cfg = useConfig<Cfg>();
  const { language: appLang } = useLocale();
  const language = str(cfg.language) ?? appLang;
  const s = strings(language);
  const { width } = useLayout();
  const run = useAction();
  const powerE = useEntity(str(cfg.power) ?? str(cfg.entity_power) ?? str(cfg.entity));
  const energyE = useEntity(str(cfg.energy) ?? str(cfg.entity_energy));
  const costE = useEntity(str(cfg.cost) ?? str(cfg.entity_cost));
  const priceE = useEntity(typeof cfg.price_per_kwh === "string" ? cfg.price_per_kwh : undefined);
  const extras = arr(cfg.extra_tiles).map((x) => (typeof x === "string" ? { entity: x } : (x as Cfg))).filter((x) => str(x.entity)).slice(0, 6);
  const extraE = useMany(extras.map((x) => str(x.entity)), 6);

  const w = watts(powerE);
  const peak = num(cfg.max_power) ?? 3000;
  const thr = num(cfg.threshold) ?? 5;
  const producing = w !== undefined && w > thr;
  const frac = w !== undefined ? Math.max(0, Math.min(1, w / peak)) : 0;
  const low = producing && frac < 0.15;
  const e = kwh(energyE);
  const price = priceOf(cfg, priceE);

  const tiles: Tile[] = [];
  if (cfg.show_power !== false && w !== undefined) tiles.push({ key: "power", icon: "mdi:solar-power", label: s.production, value: fmtPower(Math.max(0, w), language), color: producing ? "#eab308" : undefined, entity: powerE.entity_id });
  if (cfg.show_energy !== false && e !== undefined) tiles.push({ key: "energy", icon: "mdi:lightning-bolt", label: s.today, value: `${fmtNum(e, language, 2)} kWh`, entity: energyE.entity_id });
  if (cfg.show_cost !== false && ok(costE)) tiles.push({ key: "cost", icon: "mdi:piggy-bank-outline", label: s.savings, value: fmtCost(costE, language), entity: costE.entity_id });
  else if (cfg.show_cost !== false && price !== undefined && e !== undefined) tiles.push({ key: "cost", icon: "mdi:piggy-bank-outline", label: s.savings, value: fmtNum(e * price, language, 2) });
  if (w !== undefined && cfg.show_peak !== false) tiles.push({ key: "peak", icon: "mdi:gauge", label: s.peak, value: `${Math.round(frac * 100)}%` });
  tiles.push(...extraTiles(extras, extraE, language));

  const W = Math.round(Math.min(width, 340) * Math.max(0.3, Math.min(3, (num(cfg.illustration_size) ?? 100) / 100)));
  const H = Math.round(W * 0.55);
  const k = W / 200;
  const animate = cfg.animations !== false && producing;
  const speed = low ? 0.4 : 1;
  const r = 7 + 9 * frac;
  const P = (key: string, d: string, p: Record<string, unknown>) => <Path key={key} d={d} viewBox={VB} width={W} height={H} {...p} />;
  const sun = producing ? "#facc15" : "#9ca3af";
  const panel = (x: number) => `M${x + 10} 46 H${x + 58} L${x + 48} 78 H${x} Z`;
  const grid = (x: number) => `M${x + 22} 46 L${x + 12} 78 M${x + 34} 46 L${x + 24} 78 M${x + 46} 46 L${x + 36} 78 M${x + 5} 62 H${x + 53}`;
  const display = w === undefined ? "—" : producing ? fmtPower(w, language).replace(" ", "") : w <= thr && frac === 0 && cfg.show_night !== false ? s.nightShort : "0W";
  return (
    <VStack spacing={10} fillWidth>
      <Header name={str(cfg.name) ?? s.production} state={w === undefined ? s.unavailable : producing ? s.producing : s.idle} color={producing ? "#eab308" : "secondary"} />
      <Pressable onPress={() => void run((cfg.tap_action as never) ?? { action: "more-info" }, powerE.entity_id).catch(() => {})} fillWidth>
        <VStack fillWidth align="center">
          <ZStack width={W} height={H}>
            {P("rays", arcPath(34, 26, r + 7, 0, 360), { stroke: sun, strokeWidth: 2.4, lineCap: "round", dash: [2, 4.5], flowSpeed: animate ? 6 * speed : 0, opacity: producing ? 0.9 : 0.4 })}
            {P("sun", arcPath(34, 26, r, 0, 360, { inner: 0 }), { fill: sun, opacity: producing ? 1 : 0.55 })}
            {P("legs", "M40 78 V96 M78 78 V96 M106 78 V96 M144 78 V96 M20 96 H160", { stroke: "secondary", strokeWidth: 2, opacity: 0.6, lineCap: "round" })}
            {[30, 98].map((x) => P(`p${x}`, panel(x), { fill: "#1e3a8a", opacity: producing ? 0.95 : 0.55 }))}
            {[30, 98].map((x) => P(`g${x}`, grid(x), { stroke: "#93c5fd", strokeWidth: 0.7, opacity: 0.6 }))}
            {animate ? P("sweep", "M30 78 L166 46", { stroke: "#ffffff", strokeWidth: 6, opacity: 0.35, dash: [14, 160], flowSpeed: 40 * speed, lineCap: "round" }) : null}
            {P("cable", "M150 80 V100 H172", { stroke: producing ? "#eab308" : "secondary", strokeWidth: 2, dash: producing ? [4, 4] : undefined, flowSpeed: animate ? 16 * speed : 0, opacity: 0.85 })}
            {P("post", "M184 104 V70", { stroke: "secondary", strokeWidth: 2.5, opacity: 0.6 })}
            {P("inverter", "M172 62 H196 V92 H172 Z", { fill: "secondary", opacity: 0.25 })}
            {P("inverter-o", "M172 62 H196 V92 H172 Z", { stroke: "secondary", strokeWidth: 1.2, opacity: 0.7 })}
            <Text size={Math.max(7, Math.round((display.length > 5 ? 5 : 7) * k))} weight="bold" color={producing ? "#16a34a" : "secondary"} monospacedDigit offsetX={84 * k} offsetY={14 * k}>{display}</Text>
          </ZStack>
        </VStack>
      </Pressable>
      <Tiles tiles={tiles} sort={cfg.tile_sort} />
    </VStack>
  );
}
