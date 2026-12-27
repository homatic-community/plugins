import { HStack, Path, Pressable, Progress, Spacer, Text, VStack, ZStack, arcPath, useAction, useConfig, useEntity, useLayout, useLocale, useNow } from "@homatic/sdk";
import { Header, Tiles, arr, extraTiles, fmtCost, fmtNum, fmtPower, kwh, num, ok, str, useMany, watts, type Cfg, type Tile } from "./common.tsx";
import { strings } from "./strings.ts";

const VB = "0 0 200 120";
const LIME = "#b9d532";

/** Whether `HH:MM-HH:MM,…` ranges hold the local time `now`. */
export function inRanges(ranges: string, now: number): boolean {
  const d = new Date(now);
  const m = d.getHours() * 60 + d.getMinutes();
  return ranges.split(",").some((r) => {
    const x = /^\s*(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})\s*$/.exec(r);
    if (!x) return false;
    const a = Number(x[1]) * 60 + Number(x[2]);
    const b = Number(x[3]) * 60 + Number(x[4]);
    return a <= b ? m >= a && m < b : m >= a || m < b;
  });
}

export default function LinkyCard() {
  const cfg = useConfig<Cfg>();
  const { language: appLang } = useLocale();
  const language = str(cfg.language) ?? appLang;
  const s = strings(language);
  const { width } = useLayout();
  const run = useAction();
  const now = useNow(3000);
  const powerE = useEntity(str(cfg.entity_power));
  const activeE = useEntity(str(cfg.entity_active_power));
  const [l1, l2, l3] = [useEntity(str(cfg.entity_power_l1)), useEntity(str(cfg.entity_power_l2)), useEntity(str(cfg.entity_power_l3))];
  const hpE = useEntity(str(cfg.entity_hp));
  const hcE = useEntity(str(cfg.entity_hc));
  const injE = useEntity(str(cfg.entity_injection));
  const injPE = useEntity(str(cfg.entity_power_injection));
  const tariffE = useEntity(str(cfg.entity_tariff));
  const costE = useEntity(str(cfg.entity_cost));
  const idx = arr(cfg.indexes).map((x) => (typeof x === "string" ? { entity: x } : (x as Cfg))).filter((x) => str(x.entity)).slice(0, 8);
  const idxE = useMany(idx.map((x) => str(x.entity)), 8);
  const extras = arr(cfg.extra_tiles).map((x) => (typeof x === "string" ? { entity: x } : (x as Cfg))).filter((x) => str(x.entity)).slice(0, 6);
  const extraE = useMany(extras.map((x) => str(x.entity)), 6);

  const subscribed = num(cfg.subscribed_power) ?? 9;
  const va = watts(powerE);
  const phases = [l1, l2, l3].map((e) => watts(e));
  const three = phases.filter((p) => p !== undefined).length >= 2;
  const perPhase = (subscribed * 1000) / 3;
  const load = three ? Math.max(...phases.map((p) => (p ?? 0) / perPhase)) : va !== undefined ? va / (subscribed * 1000) : undefined;
  const total = three ? phases.reduce<number>((a, p) => a + (p ?? 0), 0) : va;
  const over = load !== undefined && load > 0.95;
  const active = watts(activeE);
  const exportW = watts(injPE);
  const exporting = cfg.show_injection !== false && exportW !== undefined && exportW > 0;
  const offPeak = ok(tariffE) ? /hc|creuse|off|völgy|volgy|night|nuit/i.test(tariffE.state) : str(cfg.hc_ranges) ? inRanges(String(cfg.hc_ranges), now) : undefined;
  const fmtVA = (n: number) => `${Math.round(n).toLocaleString(language.startsWith("hu") ? "hu-HU" : "en-US")} VA`;
  const fmtK = (e: typeof hpE) => { const v = kwh(e); return v === undefined ? "—" : `${fmtNum(v, language, 0)} kWh`; };

  // LCD pages, scrolled every 3 seconds like the meter's buttons do.
  const pages: [string, string][] = [];
  if (total !== undefined) pages.push(["SINSTS", fmtVA(total)]);
  if (active !== undefined) pages.push(["P ACT", `${Math.round(active)} W`]);
  if (cfg.show_index !== false) {
    if (idx.length) idx.forEach((x, i) => pages.push([String(x.name ?? `INDEX ${i + 1}`).toUpperCase().slice(0, 12), fmtK(idxE[i]!)]));
    else { if (ok(hpE)) pages.push(["EAST HP", fmtK(hpE)]); if (ok(hcE)) pages.push(["EAST HC", fmtK(hcE)]); }
    if (cfg.show_injection !== false && ok(injE)) pages.push(["EAIT", fmtK(injE)]);
  }
  if (exportW !== undefined && cfg.show_injection !== false) pages.push(["SINSTI", fmtVA(exportW)]);
  if (cfg.show_tariff !== false && offPeak !== undefined) pages.push(["NTARF", offPeak ? "HC" : "HP"]);
  if (cfg.show_cost !== false && ok(costE)) pages.push(["COST", fmtCost(costE, language)]);
  const page = pages.length ? pages[Math.floor(now / 3000) % pages.length]! : ["LINKY", "—"];

  const tiles: Tile[] = [];
  if (active !== undefined) tiles.push({ key: "active", icon: "mdi:flash", label: s.active, value: fmtPower(active, language), entity: activeE.entity_id });
  if (cfg.show_index !== false) {
    if (idx.length) idx.forEach((x, i) => tiles.push({ key: `i${i}`, icon: "mdi:counter", label: str(x.name) ?? `Index ${i + 1}`, value: fmtK(idxE[i]!), entity: String(x.entity) }));
    else {
      if (ok(hpE)) tiles.push({ key: "hp", icon: "mdi:counter", label: s.hp, value: fmtK(hpE), entity: hpE.entity_id });
      if (ok(hcE)) tiles.push({ key: "hc", icon: "mdi:counter", label: s.hc, value: fmtK(hcE), entity: hcE.entity_id });
    }
    if (cfg.show_injection !== false && ok(injE)) tiles.push({ key: "inj", icon: "mdi:transmission-tower-export", label: s.injected, value: fmtK(injE), entity: injE.entity_id });
  }
  if (exportW !== undefined && cfg.show_injection !== false) tiles.push({ key: "injp", icon: "mdi:solar-power", label: s.injection, value: fmtVA(exportW), color: exporting ? "#16a34a" : undefined, entity: injPE.entity_id });
  if (cfg.show_tariff !== false && offPeak !== undefined) tiles.push({ key: "tariff", icon: offPeak ? "mdi:weather-night" : "mdi:white-balance-sunny", label: s.tariff, value: offPeak ? s.offPeak : s.peakHours, entity: tariffE.entity_id });
  if (cfg.show_cost !== false && ok(costE)) tiles.push({ key: "cost", icon: "mdi:cash", label: s.cost, value: fmtCost(costE, language), entity: costE.entity_id });
  tiles.push(...extraTiles(extras, extraE, language));

  const W = Math.round(Math.min(width, 300) * Math.max(0.3, Math.min(3, (num(cfg.illustration_size) ?? 100) / 100)));
  const H = Math.round(W * 0.6);
  const k = W / 200;
  const P = (key: string, d: string, p: Record<string, unknown>) => <Path key={key} d={d} viewBox={VB} width={W} height={H} {...p} />;
  const consuming = (total ?? 0) > 0;
  const gaugeColor = load === undefined ? "secondary" : over ? "#ef4444" : load > 0.75 ? "#f97316" : "#22c55e";
  const lcd = "#a3e635";
  return (
    <VStack spacing={10} fillWidth>
      <Header name={str(cfg.name) ?? "Linky"} state={over ? s.overload : exporting ? s.exporting : consuming ? s.consuming : total === undefined ? s.unavailable : undefined} color={over ? "error" : exporting ? "#16a34a" : "#3b82f6"} />
      <Pressable onPress={() => void run((cfg.tap_action as never) ?? { action: "more-info" }, powerE.entity_id ?? l1.entity_id).catch(() => {})} fillWidth>
        <VStack fillWidth align="center">
          <ZStack width={W} height={H}>
            {P("body", "M56 4 Q50 4 50 10 V110 Q50 116 56 116 H144 Q150 116 150 110 V10 Q150 4 144 4 Z", { fill: LIME })}
            {P("bodyo", "M56 4 Q50 4 50 10 V110 Q50 116 56 116 H144 Q150 116 150 110 V10 Q150 4 144 4 Z", { stroke: "#6b7d1d", strokeWidth: 1.2 })}
            {P("lcd", "M60 18 H140 V50 H60 Z", { fill: "#1c2416" })}
            {P("btn1", arcPath(84, 64, 5, 0, 360, { inner: 0 }), { fill: "#6b7d1d", opacity: 0.8 })}
            {P("btn2", arcPath(116, 64, 5, 0, 360, { inner: 0 }), { fill: "#6b7d1d", opacity: 0.8 })}
            {P("led", arcPath(70, 84, 3, 0, 360, { inner: 0 }), { fill: consuming ? "#ef4444" : "#4b5320" })}
            {P("ledp", arcPath(82, 84, 3, 0, 360, { inner: 0 }), { fill: exporting ? "#22c55e" : "#4b5320" })}
            {P("cover", "M60 94 H140 V110 H60 Z", { fill: "#a6bf2b" })}
            <Text size={Math.max(7, Math.round(6 * k))} color={lcd} monospacedDigit offsetY={-30 * k}>{page[0]}</Text>
            <Text size={Math.max(9, Math.round(10 * k))} weight="bold" color={lcd} monospacedDigit offsetY={-21 * k}>{page[1]}</Text>
            <Text size={Math.max(7, Math.round(6 * k))} weight="bold" color="#3f4a12" offsetX={22 * k} offsetY={25 * k}>linky</Text>
          </ZStack>
        </VStack>
      </Pressable>
      {cfg.show_gauge !== false && load !== undefined ? (
        <VStack spacing={4} fillWidth>
          <HStack fillWidth>
            <Text style="caption" color="secondary">{s.apparent}</Text><Spacer />
            <Text style="caption" weight="semibold" color={gaugeColor}>{`${total !== undefined ? fmtVA(total) : "—"} · ${Math.round(load * 100)}%`}</Text>
          </HStack>
          <Progress value={Math.min(1, load)} color={gaugeColor} thickness={8} fillWidth segments={[{ from: 0.95, to: 1, color: "#ef4444" }]} />
          {cfg.show_subscribed !== false ? <Text size={11} color="secondary">{s.subscribed(fmtNum(subscribed, language))}</Text> : null}
        </VStack>
      ) : null}
      {three && cfg.show_phases !== false ? (
        <VStack spacing={4} fillWidth>
          {phases.map((p, i) => (p === undefined ? null : (
            <HStack key={i} spacing={8} align="center" fillWidth>
              <Text size={12} weight="semibold" width={22}>{s.phase(i + 1)}</Text>
              <Progress value={Math.min(1, p / perPhase)} color={p / perPhase > 0.95 ? "#ef4444" : "#3b82f6"} thickness={6} fillWidth />
              <Text size={12} color="secondary" monospacedDigit width={70} alignment="trailing">{fmtVA(p)}</Text>
            </HStack>
          )))}
        </VStack>
      ) : null}
      <Tiles tiles={tiles} sort={cfg.tile_sort} />
    </VStack>
  );
}
