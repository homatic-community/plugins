import type { ReactNode } from "react";
import { HStack, Icon, Path, Pressable, Text, VStack, ZStack, useAction, useConfig, useEntity, useLayout, useLocale, type HassEntity } from "@homatic/sdk";
import { dashFor, flows, fmtW, num, type Cfg } from "./model.ts";
import { strings } from "./strings.ts";

const VB = "0 0 200 150";
const KEYS = [
  "sensor_pv_total", "sensor_pv_total_secondary", "sensor_pv1", "sensor_pv2", "sensor_pv3", "sensor_pv4", "sensor_pv5", "sensor_pv6", "sensor_pv7", "sensor_pv8", "sensor_pv9",
  "sensor_pv_array2_1", "sensor_pv_array2_2", "sensor_pv_array2_3", "sensor_daily", "sensor_daily_array2",
  "sensor_battery_flow", "sensor_battery_charge", "sensor_battery_discharge", "sensor_bat1_power", "sensor_bat2_power", "sensor_bat3_power", "sensor_bat4_power",
  "sensor_bat1_soc", "sensor_bat2_soc", "sensor_bat3_soc", "sensor_bat4_soc",
  "sensor_grid_power", "sensor_grid_import", "sensor_grid_export", "sensor_grid_import_daily", "sensor_grid_export_daily",
  "sensor_home_load", "sensor_home_load_secondary", "sensor_car_power", "sensor_car_soc", "sensor_heat_pump_consumption",
  "sensor_house_temperature", "sensor_solar_forecast_today",
] as const;
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);
const color = (v: unknown, d: string) => (typeof v === "string" && /^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(v) ? v : d);

export default function LuminaEnergyCard() {
  const cfg = useConfig<Cfg>();
  const { language: appLang } = useLocale();
  const language = str(cfg.language) ?? appLang;
  const s = strings(language);
  const { width } = useLayout();
  const run = useAction();
  const es: Record<string, HassEntity> = {};
  for (const k of KEYS) es[k] = useEntity(str(cfg[k])); // eslint-disable-line react-hooks/rules-of-hooks -- fixed list
  const get = (k: string) => (str(cfg[k]) ? es[k] : undefined);
  const f = flows(cfg, get);
  const unit = cfg.display_unit;
  const title = str(cfg.card_title);
  const any = KEYS.some((k) => str(cfg[k]));
  if (!any) return <VStack spacing={6} align="leading" fillWidth>{title ? <Text style="headline">{title}</Text> : null}<Text style="caption" color="error">{s.missing}</Text></VStack>;

  const thr = num(cfg.flow_activity_threshold) ?? 10;
  const pvC = color(cfg.pv_primary_color, "#facc15");
  const chargeC = color(cfg.battery_charge_color, "#22c55e");
  const dischargeC = color(cfg.battery_discharge_color, "#f59e0b");
  const importC = color(cfg.grid_import_color, "#ef4444");
  const exportC = color(cfg.grid_export_color, "#3b82f6");
  const loadC = color(cfg.load_flow_color, "#06b6d4");
  const carC = color(cfg.car_flow_color, "#a855f7");
  const hpC = color(cfg.heat_pump_flow_color, "#f97316");
  const { dash, width: lw } = dashFor(cfg.animation_style);
  const animate = cfg.animations !== false && cfg.performance_mode !== "low";


  const W = Math.round(Math.min(width, 400));
  const H = Math.round((W * 150) / 200);
  const k = W / 200;
  // 14–32 pt/s on screen like the other flow cards, whatever the card's width.
  const speed = (w: number) => (14 + 18 * Math.min(1, Math.abs(w) / 5000)) / k;
  const at = (x: number, y: number) => ({ offsetX: (x - 100) * k, offsetY: (y - 75) * k });
  const layers: ReactNode[] = [];
  const P = (key: string, d: string, p: Record<string, unknown>) => layers.push(<Path key={key} d={d} viewBox={VB} width={W} height={H} lineCap="round" lineJoin="round" {...p} />);
  // A flow: the track always, the moving dash while power runs; `dir` 1 = along the path, -1 = back.
  const flow = (key: string, d: string, w: number | undefined, c: string, dir: number) => {
    P(`${key}t`, d, { stroke: "secondary", strokeWidth: 1.6, opacity: 0.2 });
    if (w !== undefined && Math.abs(w) > thr) P(`${key}f`, d, { stroke: c, strokeWidth: lw, dash, flowSpeed: animate ? dir * speed(w) : 0, opacity: 0.95 });
  };

  // Scene: ground, house with panels, battery, pylon.
  P("ground", "M8 132 H192", { stroke: "secondary", strokeWidth: 1, opacity: 0.35 });
  P("walls", "M72 76 H128 V122 H72 Z", { fill: "secondary", opacity: 0.12 });
  P("wallso", "M72 76 H128 V122 H72 Z", { stroke: "secondary", strokeWidth: 1.4, opacity: 0.7 });
  P("roof", "M64 78 L100 46 L136 78", { stroke: "secondary", strokeWidth: 2, opacity: 0.8 });
  P("panels", "M70 72 L95 50 L101 55 L76 77 Z", { fill: "#1e3a8a", opacity: (f.pv ?? 0) > thr ? 0.95 : 0.55 });
  P("panelg", "M78 65 L84 70 M86 58 L92 63 M73 69 L98 53", { stroke: "#93c5fd", strokeWidth: 0.6, opacity: 0.7 });
  P("door", "M94 122 V104 H106 V122", { stroke: "secondary", strokeWidth: 1.2, opacity: 0.6 });
  P("inverter", "M112 96 H122 V108 H112 Z", { fill: "secondary", opacity: 0.35 });
  const showBattery = f.battery !== undefined || f.soc !== undefined;
  if (showBattery) {
    P("bat", "M22 98 H42 V128 H22 Z", { stroke: "secondary", strokeWidth: 1.4, opacity: 0.8 });
    P("batcap", "M28 95 H36 V98 H28 Z", { fill: "secondary", opacity: 0.7 });
    const soc = Math.max(0, Math.min(100, f.soc ?? 0));
    const segC = soc < 20 ? "#ef4444" : soc < 50 ? "#f59e0b" : "#22c55e";
    for (let i = 0; i < 6; i++) if (soc > (i * 100) / 6 + 1) P(`seg${i}`, `M25 ${124 - i * 4.6} H39 V${124 - i * 4.6 - 3.4} H25 Z`, { fill: segC });
  }
  const showGrid = f.grid !== undefined;
  if (showGrid) P("pylon", "M170 128 L176 64 L182 128 M172 104 H180 M168 76 H184 M171 92 H181 M173 64 L176 58 L179 64", { stroke: "secondary", strokeWidth: 1.3, opacity: 0.75 });

  // Flows to and from the inverter on the house wall.
  if (f.pv !== undefined) flow("pv", "M88 62 Q104 78 114 98", f.pv, pvC, 1);
  if (showBattery) flow("bat", "M42 110 Q78 116 112 104", f.battery, (f.battery ?? 0) > 0 ? chargeC : dischargeC, (f.battery ?? 0) > 0 ? -1 : 1);
  if (showGrid) flow("grid", "M172 90 Q150 96 122 100", f.grid, (f.grid ?? 0) > 0 ? importC : exportC, (f.grid ?? 0) > 0 ? 1 : -1);
  if (f.home !== undefined) flow("home", "M112 104 Q100 110 92 112", f.home, loadC, 1);
  if (f.car !== undefined && cfg.show_car !== false) flow("car", "M122 106 Q144 122 154 128", f.car, carC, 1);
  if (f.heatPump !== undefined) flow("hp", "M120 108 Q132 116 140 118", f.heatPump, hpC, 1);

  const label = (key: string, x: number, y: number, top: string, bottom?: string, c?: string, icon?: string) => (
    <VStack key={key} spacing={0} align="center" {...at(x, y)}>
      {icon ? <Icon name={icon} size={Math.max(12, Math.round(11 * k))} color={c ?? "secondary"} /> : null}
      <Text size={Math.max(10, Math.round(7.5 * k))} weight="bold" color={c ?? "primary"} monospacedDigit lineLimit={1}>{top}</Text>
      {bottom ? <Text size={Math.max(9, Math.round(6 * k))} color="secondary" lineLimit={1}>{bottom}</Text> : null}
    </VStack>
  );
  const labels: ReactNode[] = [];
  const daily = num(get("sensor_daily")?.state);
  const dailyU = String(get("sensor_daily")?.attributes.unit_of_measurement ?? "kWh");
  if (f.pv !== undefined) labels.push(label("pv", 40, 24, fmtW(Math.max(0, f.pv), unit, language), daily !== undefined ? `${s.today} ${daily.toFixed(1)} ${dailyU}` : s.solar, (f.pv ?? 0) > thr ? pvC : undefined, "mdi:white-balance-sunny"));
  if (showBattery) labels.push(label("bat", 32, 142, [f.soc !== undefined ? `${Math.round(f.soc)}%` : undefined, f.battery !== undefined ? fmtW(Math.abs(f.battery), unit, language) : undefined].filter(Boolean).join(" · "), undefined, (f.battery ?? 0) > thr ? chargeC : (f.battery ?? 0) < -thr ? dischargeC : undefined));
  if (showGrid) labels.push(label("grid", 176, 44, fmtW(Math.abs(f.grid!), unit, language), Math.abs(f.grid!) <= thr ? s.grid : f.grid! > 0 ? s.importing : s.exporting, Math.abs(f.grid!) <= thr ? undefined : f.grid! > 0 ? importC : exportC));
  if (f.home !== undefined) labels.push(label("home", 88, 92, fmtW(f.home, unit, language), s.home, loadC));
  if (f.car !== undefined && cfg.show_car !== false) labels.push(<Icon key="caricon" name="mdi:car-electric" size={Math.round(20 * k)} color={(f.car ?? 0) > thr ? carC : "secondary"} {...at(164, 126)} />, label("car", 166, 143, `${fmtW(f.car, unit, language)}${f.carSoc !== undefined && cfg.show_car_soc !== false ? ` · ${Math.round(f.carSoc)}%` : ""}`, undefined, (f.car ?? 0) > thr ? carC : undefined));
  if (f.heatPump !== undefined) labels.push(<Icon key="hpicon" name="mdi:heat-pump" size={Math.round(13 * k)} color={(f.heatPump ?? 0) > thr ? hpC : "secondary"} {...at(146, 112)} />);
  const temp = get("sensor_house_temperature");
  if (temp && num(temp.state) !== undefined) labels.push(label("temp", 100, 36, `${num(temp.state)!.toFixed(1)}${String(temp.attributes.unit_of_measurement ?? "°C")}`, undefined, undefined));

  // Day totals under the drawing.
  const totals: [string, string, string][] = [];
  const kwhOf = (key: string) => { const e = get(key); const n = num(e?.state); return n === undefined ? undefined : `${n.toFixed(1)} ${String(e!.attributes.unit_of_measurement ?? "kWh")}`; };
  const imp = kwhOf("sensor_grid_import_daily"), exp = kwhOf("sensor_grid_export_daily"), fc = kwhOf("sensor_solar_forecast_today");
  if (imp) totals.push(["mdi:transmission-tower-import", s.imported, imp]);
  if (exp) totals.push(["mdi:transmission-tower-export", s.exported, exp]);
  if (fc) totals.push(["mdi:weather-sunny-alert", s.today, fc]);
  if (f.heatPump !== undefined) totals.push(["mdi:heat-pump", s.heatPump, fmtW(f.heatPump, unit, language)]);
  const more = () => { const id = str(cfg.sensor_home_load) ?? str(cfg.sensor_pv_total) ?? str(cfg.sensor_pv1) ?? str(cfg.sensor_grid_power); if (id) void run({ action: "more-info" }, id).catch(() => {}); };
  return (
    <VStack spacing={10} fillWidth>
      {title ? <Text style="headline" lineLimit={1}>{title}</Text> : null}
      <Pressable onPress={more} fillWidth>
        <HStack fillWidth><VStack fillWidth /><ZStack width={W} height={H}>{layers}{labels}</ZStack><VStack fillWidth /></HStack>
      </Pressable>
      {totals.length ? (
        <HStack spacing={8} fillWidth>
          {totals.map(([icon, l, v]) => (
            <VStack key={l} spacing={2} align="center" fillWidth padding={8} background="secondary" backgroundOpacity={0.08} cornerRadius={10}>
              <Icon name={icon} size={16} color="secondary" />
              <Text size={13} weight="semibold" lineLimit={1}>{v}</Text>
              <Text size={10} color="secondary" lineLimit={1}>{l}</Text>
            </VStack>
          ))}
        </HStack>
      ) : null}
    </VStack>
  );
}
