import { Path, Pressable, VStack, ZStack, Icon, useAction, useConfig, useEntity, useLayout, useLocale } from "@homatic/sdk";
import { Header, Tiles, arr, extraTiles, fmtCost, fmtNum, fmtPower, kwh, num, ok, priceOf, str, useMany, watts, type Cfg, type Tile } from "./common.tsx";
import { strings } from "./strings.ts";

const VB = "0 0 200 120";
const toF = (c: number) => c * 1.8 + 32;

export default function AquariumCard() {
  const cfg = useConfig<Cfg>();
  const { language: appLang } = useLocale();
  const language = str(cfg.language) ?? appLang;
  const s = strings(language);
  const { width } = useLayout();
  const run = useAction();
  const powerE = useEntity(str(cfg.entity_power) ?? str(cfg.power));
  const energyE = useEntity(str(cfg.entity_energy) ?? str(cfg.energy));
  const tempE = useEntity(str(cfg.entity_temperature) ?? str(cfg.temperature));
  const lightE = useEntity(str(cfg.entity_light) ?? str(cfg.light));
  const costE = useEntity(str(cfg.entity_cost) ?? str(cfg.cost));
  const priceE = useEntity(typeof cfg.price_per_kwh === "string" ? cfg.price_per_kwh : undefined);
  const extras = arr(cfg.extra_tiles).map((x) => (typeof x === "string" ? { entity: x } : (x as Cfg))).filter((x) => str(x.entity)).slice(0, 6);
  const extraE = useMany(extras.map((x) => str(x.entity)), 6);

  const w = watts(powerE);
  const maxP = num(cfg.max_power) ?? 200;
  const load = w !== undefined ? Math.max(0, Math.min(1, w / maxP)) : 0.3;
  // Temperatures in the display unit (temperature_unit, else the sensor's own); thresholds are entered in that unit.
  const srcF = /F/.test(String(tempE.attributes.unit_of_measurement ?? ""));
  const unitF = cfg.temperature_unit === "F" || (cfg.temperature_unit !== "C" && srcF);
  const raw = num(tempE.state);
  const t = raw === undefined ? undefined : unitF === srcF ? raw : unitF ? toF(raw) : (raw - 32) / 1.8;
  const tMin = num(cfg.temp_min) ?? (unitF ? toF(24) : 24);
  const tMax = num(cfg.temp_max) ?? (unitF ? toF(27) : 27);
  const hot = t !== undefined && t > tMax;
  const cold = t !== undefined && t < tMin;
  const water = t === undefined ? "#38bdf8" : cold ? "#3b82f6" : t > tMax + (unitF ? 5 : 3) ? "#ef4444" : hot ? "#f97316" : "#14b8a6";
  const day = lightE.state === "on" || (ok(lightE) && !["off", "night", "nuit"].includes(lightE.state.toLowerCase()));
  const hasLight = ok(lightE);

  const tiles: Tile[] = [];
  if (cfg.show_power !== false && w !== undefined) tiles.push({ key: "power", icon: "mdi:flash", label: s.power, value: fmtPower(w, language), entity: powerE.entity_id });
  const e = kwh(energyE);
  if (cfg.show_energy !== false && e !== undefined) tiles.push({ key: "energy", icon: "mdi:lightning-bolt", label: s.energy, value: `${fmtNum(e, language, 2)} kWh`, entity: energyE.entity_id });
  if (cfg.show_temperature !== false && t !== undefined) tiles.push({ key: "temperature", icon: "mdi:thermometer-water", label: s.temperature, value: `${fmtNum(t, language)} °${unitF ? "F" : "C"}`, color: hot || cold ? "error" : undefined, entity: tempE.entity_id });
  const price = priceOf(cfg, priceE);
  if (cfg.show_cost !== false && ok(costE)) tiles.push({ key: "cost", icon: "mdi:cash", label: s.cost, value: fmtCost(costE, language), entity: costE.entity_id });
  else if (cfg.show_cost !== false && price !== undefined && e !== undefined) tiles.push({ key: "cost", icon: "mdi:cash", label: s.cost, value: fmtNum(e * price, language, 2) });
  tiles.push(...extraTiles(extras, extraE, language));

  const W = Math.round(Math.min(width, 340) * Math.max(0.3, Math.min(3, (num(cfg.illustration_size) ?? 100) / 100)));
  const H = Math.round(W * 0.6);
  const k = W / 200;
  const animate = cfg.animations !== false;
  const P = (key: string, d: string, p: Record<string, unknown>) => <Path key={key} d={d} viewBox={VB} width={W} height={H} {...p} />;
  const bubbles = [52, 118, 150].map((x, i) => P(`b${i}`, `M${x} 104 V32`, { stroke: "#ffffff", strokeWidth: 2.6, lineCap: "round", dash: [0.5, 9 + i * 2], flowSpeed: animate ? 8 + load * 30 : 0, opacity: 0.8 }));
  const state = hot ? s.tooHot : cold ? s.tooCold : hasLight ? (day ? s.day : s.night) : t !== undefined ? s.ok : !ok(powerE) && !ok(tempE) ? s.unavailable : undefined;
  const stateColor = hot || cold ? "error" : day ? "#eab308" : "secondary";
  return (
    <VStack spacing={10} fillWidth>
      <Header name={str(cfg.name) ?? "Aquarium"} state={state} color={stateColor} />
      <Pressable onPress={() => void run((cfg.tap_action as never) ?? { action: "more-info" }, tempE.entity_id ?? powerE.entity_id).catch(() => {})} fillWidth>
        <VStack fillWidth align="center">
          <ZStack width={W} height={H} opacity={hasLight && !day ? 0.75 : 1}>
            {P("lamp", "M18 6 H182 V14 H18 Z", { fill: hasLight && day ? "#facc15" : "secondary", opacity: hasLight && day ? 0.95 : 0.5 })}
            {hasLight && day ? P("cone", "M24 16 H176 L178 106 H22 Z", { fill: "#fde68a", opacity: 0.18 }) : null}
            {P("water", "M22 26 Q61 22 100 26 Q139 30 178 26 V106 H22 Z", { fill: water, opacity: 0.32 })}
            {P("surface", "M22 26 Q61 22 100 26 Q139 30 178 26", { stroke: water, strokeWidth: 1.5, opacity: 0.8, dash: [16, 6], flowSpeed: animate ? 6 : 0 })}
            {P("gravel", "M22 106 V98 Q40 94 58 98 Q76 101 94 97 Q112 94 130 98 Q148 101 166 96 L178 98 V106 Z", { fill: "#c2a36b", opacity: 0.75 })}
            {P("plants", "M36 98 Q30 80 38 64 Q44 52 36 40 M44 98 Q50 82 44 70 M164 98 Q170 78 162 60 Q158 50 164 42 M156 98 Q150 86 156 74", { stroke: "#16a34a", strokeWidth: 2.4, lineCap: "round", opacity: 0.85 })}
            {bubbles}
            {P("tank", "M20 16 H180 V108 H20 Z", { stroke: "secondary", strokeWidth: 2.2, opacity: 0.8 })}
            <Icon name="mdi:fish" size={Math.round(22 * k)} color="#f97316" offsetX={-30 * k} offsetY={-8 * k} />
            <Icon name="mdi:fish" size={Math.round(16 * k)} color="#facc15" offsetX={34 * k} offsetY={12 * k} />
            <Icon name="mdi:fish" size={Math.round(13 * k)} color="#ec4899" offsetX={6 * k} offsetY={24 * k} />
            {hot || cold ? <Icon name="mdi:alert-circle" size={Math.round(18 * k)} color="error" offsetX={80 * k} offsetY={-30 * k} /> : null}
          </ZStack>
        </VStack>
      </Pressable>
      <Tiles tiles={tiles} sort={cfg.tile_sort} />
    </VStack>
  );
}
