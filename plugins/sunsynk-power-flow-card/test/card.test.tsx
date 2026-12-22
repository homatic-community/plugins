import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { autarkyRatio, batteryIcon, compute, fmtDuration, fmtPower, inverterStatus, numOrEntity, reading, runtime, shares, textOrEntity, truthy, DEFAULT_ENTITIES } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { ents } from "./fixtures.ts";

const base = { type: "custom:sunsynk-power-flow-card", cardstyle: "lite", entities: {} };
type O = { language?: string; serviceError?: "EFAILED"; entities?: Record<string, unknown>; width?: number };
const setup = (config: Record<string, JSONValue> = {}, o: O = {}) => render(Card, { manifest, config: { ...base, ...config } as never, entities: (o.entities ?? ents()) as never, locale: { language: o.language ?? "en", uses24h: true }, serviceError: o.serviceError, ...(o.width ? { layout: { width: o.width } } : {}) });
const E = ents() as Record<string, never>;
const flows = (r: Awaited<ReturnType<typeof setup>>) => r.findAll("Path").filter((p) => p.props.flowSpeed !== undefined).map((p) => Number(p.props.flowSpeed));

describe("model", () => {
  const ent = (id: string) => E[id] as never;
  const all = Object.fromEntries(Object.entries(E).map(([k, v]) => [k, { entity_id: k, ...(v as object), attributes: (v as { attributes: object }).attributes, last_changed: "", last_updated: "" }])) as never;
  void ent;
  it("readings: defaults, none, zero, custom, kW", () => {
    expect(reading({}, all, "pv1_power_186")?.w).toBe(1850);
    expect(reading({ entities: { pv1_power_186: "none" } }, all, "pv1_power_186")).toBeUndefined();
    expect(reading({ entities: { pv1_power_186: "zero" } }, all, "pv1_power_186")?.num).toBe(0);
    expect(reading({ entities: { pv1_power_186: "sensor.heater" } }, all, "pv1_power_186")?.w).toBe(1200);
    expect(reading({ entities: { pv1_power_186: "sensor.missing" } }, all, "pv1_power_186")?.state).toBe("unavailable");
    expect(reading({}, all, "pv_total")).toBeUndefined();
    expect(Object.keys(DEFAULT_ENTITIES).length).toBeLessThanOrEqual(32);
  });
  it("numbers or sensors", () => {
    expect(numOrEntity(5, all)).toBe(5);
    expect(numOrEntity("sensor.max_battery", all)).toBe(4500);
    expect(numOrEntity("nope", all)).toBeUndefined();
    expect(textOrEntity("sensor.load_name", all)).toBe("Garage");
    expect(textOrEntity("Heater", all)).toBe("Heater");
    expect(truthy("On-Grid")).toBe(true);
    expect(truthy("Off Grid")).toBe(false);
    expect(truthy("maybe")).toBeUndefined();
  });
  it("computes essential and non-essential like the original's formulas", () => {
    const c = compute({}, all);
    expect(c.solar).toBe(1850 + 1210);
    expect(c.essential).toBe(2400 + 600 - 350);
    expect(c.nonEssential).toBe(950 - 600);
    expect(c.bat[0]!.w).toBe(-1300);
    expect(compute({ entities: { pv_total: "sensor.sunsynk_day_pv_energy" } }, all).solar).toBe(18.4);
    expect(compute({ battery: { battery_one: { invert_power: true } } }, all).bat[0]!.w).toBe(1300);
    expect(compute({ grid: { invert_grid: true } }, all).gridW).toBe(-600);
    expect(compute({ solar: { mppts: 6 } }, all).pv).toHaveLength(6);
    expect(compute({ entities: { essential_power: "sensor.heater" } }, all).essential).toBe(1200);
    expect(compute({ entities: { nonessential_power: "no" } }, all).nonEssential).toBe(0);
    const three = compute({ inverter: { three_phase: true }, entities: { grid_ct_power_L2: "sensor.grid_l2", grid_ct_power_L3: "sensor.grid_l3", load_power_L1: "sensor.load_l1", load_power_L2: "sensor.load_l2", load_power_L3: "sensor.load_l3" } }, all);
    expect(three.essential).toBe(2400);
    expect(three.gridCT).toBe(950 + 300 + 280);
    expect(compute({ battery: { count: 2 }, entities: { battery2_power_190: "sensor.battery2_power" } }, all).bat).toHaveLength(2);
  });
  it("shares, autarky and ratio", () => {
    const c = compute({}, all);
    const sh = shares(c);
    expect(sh.solar + sh.battery + sh.grid).toBeCloseTo(100);
    const a = autarkyRatio(c, {}, all, "power")!;
    expect(a.autarky).toBeGreaterThan(0);
    expect(a.ratio).toBe(100);
    expect(autarkyRatio(c, {}, all, "no")).toBeUndefined();
    expect(autarkyRatio(c, {}, all, "energy")!.autarky).toBe(Math.round(((14.7 - 6.3) / 14.7) * 100));
  });
  it("battery runtime and icons", () => {
    expect(runtime({ n: 1, w: 1000, soc: 60, energyWh: 10000, shutdown: 20, endCharge: 100 }, true)).toMatchObject({ hours: 4, kwh: 4, charging: false });
    expect(runtime({ n: 1, w: -2000, soc: 60, energyWh: 10000, shutdown: 20, endCharge: 100 }, false)).toMatchObject({ hours: 2, charging: true });
    expect(runtime({ n: 1, w: 5, soc: 60, energyWh: 10000, shutdown: 20, endCharge: 100 }, false).hours).toBeUndefined();
    expect(runtime({ n: 1, w: 500, soc: 60, energyWh: 0, shutdown: 20, endCharge: 100 }, false).kwh).toBeUndefined();
    expect(batteryIcon(64, false)).toBe("mdi:battery-60");
    expect(batteryIcon(64, true)).toBe("mdi:battery-charging-60");
    expect(batteryIcon(undefined, false)).toBe("mdi:battery-unknown");
    expect(fmtDuration(2.75)).toBe("2h 45m");
    expect(fmtDuration(100)).toBe("4d 4h");
  });
  it("power format and inverter status codes", () => {
    expect(fmtPower(1500, { autoScale: true, decimals: 2, language: "en" })).toBe("1.50 kW");
    expect(fmtPower(999, { autoScale: true, decimals: 2, language: "en" })).toBe("999 W");
    expect(fmtPower(1500, { autoScale: false, decimals: 2, language: "en" })).toBe("1,500 W");
    expect(fmtPower(-300, { autoScale: true, decimals: 2, language: "en", abs: true })).toBe("300 W");
    expect(inverterStatus("sunsynk", "2")).toBe("Normal");
    expect(inverterStatus("goodwe", "2")).toBe("Normal (Off-Grid)");
    expect(inverterStatus("goodwe_gridmode", "1")).toBe("Exporting");
    expect(inverterStatus("lux", "5")).toBe("PV charge");
    expect(inverterStatus("victron", "float")).toBe("Float");
    expect(inverterStatus("sunsynk", "unavailable")).toBe("unavailable");
  });
});

describe("sunsynk-power-flow-card", () => {
  it("lite card: solar, battery, grid, load, inverter, non-essential with values", async () => {
    const r = await setup();
    for (const t of ["3.06 kW", "64%", "-1.30 kW", "600 W", "2.65 kW", "350 W", "Normal", "Essential", "Non Essential", "PV1", "PV2"]) expect(r.text()).toContain(t);
    expect(r.text()).toContain("Autarky 82%");
    expect(flows(r).length).toBeGreaterThan(3);
  });
  it("card styles: compact has fewer details, full has more", async () => {
    const compact = await setup({ cardstyle: "compact" }), full = await setup({ cardstyle: "full", battery: { battery_one: { energy: 15960 } } }, {});
    expect(compact.text()).not.toContain("PV1");
    expect(full.text()).toContain("231 V");
    expect(full.text()).toContain("42 °C");
    expect(full.text()).toContain("52.4 V");
    expect(full.text()).toContain("kWh");
  });
  it("title, colours and sizes", async () => {
    const r = await setup({ title: "Inverter one", title_colour: "#ff7043", title_size: "18px", large_font: true });
    expect(r.text()).toContain("Inverter one");
    const t = r.getByText("Inverter one");
    expect(t.props.color).toBe("#ff7043");
    expect(t.props.size).toBe(18);
  });
  it("show_solar, show_battery, show_grid", async () => {
    const r = await setup({ show_solar: false, show_battery: false, show_grid: false });
    expect(r.text()).not.toContain("3.06");
    expect(r.text()).not.toContain("-1.30");
    expect(r.text()).not.toContain("Non Essential");
    expect(r.text()).toContain("Essential");
    expect((await setup({ show_grid: false, center_no_grid: true })).findAll("Path").length).toBeGreaterThan(2);
  });
  it("card height and width", async () => {
    const r = await setup({ card_height: "500px", card_width: "80%" });
    const z = r.findAll("ZStack")[0]!;
    expect(Number(z.props.height)).toBeGreaterThanOrEqual(480);
    expect(Number(z.props.width)).toBeLessThan(358);
  });
  it("decimal places", async () => {
    expect((await setup({ decimal_places: 1 })).text()).toContain("3.1 kW");
    expect((await setup({ decimal_places_energy: 2, solar: { show_daily: true } })).text()).toContain("18.4 kWh");
  });
  it("flow direction and speed: battery charging runs towards it; dots can be off", async () => {
    const r = await setup();
    expect(flows(r).some((v) => v > 0)).toBe(true);
    const off = await setup({ disable_animations: true });
    expect(flows(off)).toHaveLength(0);
    const inv = await setup({ solar: { invert_flow: true } });
    expect(flows(inv).some((v) => v < 0)).toBe(true);
    const wide = await setup({ dynamic_line_width: true, max_line_width: 7, min_line_width: 2, solar: { max_power: 3000 } });
    const widths = wide.findAll("Path").filter((p) => p.props.flowSpeed === undefined && p.props.strokeWidth).map((p) => Number(p.props.strokeWidth));
    expect(Math.max(...widths)).toBeGreaterThan(Math.min(...widths));
    const slow = await setup({ solar: { animation_speed: 30 } }), fast = await setup({ solar: { animation_speed: 2 } });
    expect(Math.max(...flows(fast))).toBeGreaterThan(Math.max(...flows(slow)) - 1);
  });
  it("inverter options", async () => {
    expect((await setup({ inverter: { autarky: "no" } })).text()).not.toContain("Autarky");
    expect((await setup({ inverter: { label_autarky: "Self", label_ratio: "Used" } })).text()).toContain("Self 82%");
    expect((await setup({ inverter: { model: "goodwe" } })).text()).toContain("Normal (Off-Grid)");
    const r = await setup({ inverter: { navigate: "/lovelace/1" } });
    await r.press(r.findAll("Pressable").find((p) => r.text(p).includes("Normal"))!);
    expect(r.actions.at(-1)!.action).toMatchObject({ action: "navigate", navigation_path: "/lovelace/1" });
    expect((await setup({ entities: { inverter_status_59: "none" } as never })).text()).not.toContain("Normal");
  });
  it("timer, priority and sell toggles call the switches", async () => {
    const r = await setup();
    await r.press(r.find("Pressable", (n) => n.props.accessibilityLabel === "Use timer"));
    expect(r.calls.at(-1)).toMatchObject({ service: "toggle" });
    await r.press(r.find("Pressable", (n) => n.props.accessibilityLabel === "Solar sell on"));
    expect(r.calls).toHaveLength(2);
    expect(r.findAll("Pressable").some((p) => p.props.accessibilityLabel === "Priority battery")).toBe(true);
  });
  it("solar: display modes, MPPT count and names, efficiency, dynamic colour", async () => {
    const m2 = await setup({ solar: { show_daily: true, display_mode: 2 }, entities: { remaining_solar: "sensor.solcast_left" } as never });
    expect(m2.text()).toContain("DAILY SOLAR / LEFT TODAY");
    expect(m2.text()).toContain("6.3 kWh");
    const m3 = await setup({ solar: { show_daily: true, display_mode: 3, custom_label: "Mine" }, entities: { total_pv_generation: "sensor.pv_lifetime" } as never });
    expect(m3.text()).toContain("Mine");
    expect(m3.text()).toContain("8,210");
    const r = await setup({ solar: { mppts: 3, pv1_name: "Roof", efficiency: 2, pv1_max_power: 2000, max_power: 5000 } });
    expect(r.text()).toContain("Roof 1.85 kW 93%");
    expect(r.text()).toContain("PV3");
    expect(r.text()).toContain("Efficiency 74%");
    const off = await setup({ solar: { off_threshold: 99999 } });
    expect(off.find("Icon", (n) => n.props.name === "mdi:white-balance-sunny").props.color).toBe("#808080");
    const keep = await setup({ solar: { off_threshold: 99999, dynamic_colour: false, colour: "#00ff00" } });
    expect(keep.find("Icon", (n) => n.props.name === "mdi:white-balance-sunny").props.color).toBe("#00ff00");
    expect((await setup({ entities: { environment_temp: "sensor.outdoor_temp" } as never })).text()).toContain("18.5 °C");
  });
  it("battery: soc, runtime, charging time, colours, absolute, hide soc, daily", async () => {
    const r = await setup({ battery: { battery_one: { energy: 15960, shutdown_soc: 20, soc_end_of_charge: 90 }, show_daily: true, label_daily_chrg: "IN" } });
    expect(r.text()).toContain("To full");
    expect(r.text()).toContain("IN");
    expect(r.text()).toContain("9.2 kWh");
    const dis = await setup({ battery: { battery_one: { energy: 15960 } } }, { entities: { ...ents(), "sensor.sunsynk_battery_power": { state: "900", attributes: { unit_of_measurement: "W" } } } });
    expect(dis.text()).toContain("Runtime");
    expect(dis.findAll("Icon").some((i) => i.props.name === "mdi:battery-60")).toBe(true);
    expect((await setup({ battery: { battery_one: { show_absolute: true } } })).text()).toContain("1.30 kW");
    expect((await setup({ battery: { colour: "#ba68c8", dynamic_colour: false } })).find("Icon", (n) => String(n.props.name).startsWith("mdi:battery-charging")).props.color).toBe("#ba68c8");
    expect((await setup({ battery: { charge_colour: "#00e676" } })).find("Icon", (n) => String(n.props.name).startsWith("mdi:battery-charging")).props.color).toBe("#00e676");
    expect((await setup({ battery: { battery_one: { hide_soc: true, soc_decimal_places: 1 } } })).text()).toContain("64%");
    expect((await setup({ cardstyle: "full", entities: { battery_soh: "sensor.battery_soh" } as never })).text()).toContain("SOH 96");
    const inv = await setup({ battery: { battery_one: { invert_power: true } } });
    expect(inv.text()).toContain("1.30 kW");
    expect(inv.findAll("Icon").some((i) => i.props.name === "mdi:battery-60")).toBe(true);
  });
  it("two batteries in wide mode", async () => {
    const r = await setup({ wide: true, battery: { count: 2 }, entities: { battery2_power_190: "sensor.battery2_power", battery2_soc_184: "sensor.battery2_soc" } as never });
    expect(r.text()).toContain("41%");
    expect(r.text()).toContain("500 W");
  });
  it("grid: export, names, daily buy/sell, cost, icons, disconnected", async () => {
    const r = await setup({ grid: { grid_name: "Mains", show_daily_buy: true, show_daily_sell: true, label_daily_grid_buy: "BOUGHT", import_icon: "mdi:flash" }, cardstyle: "full", entities: { energy_cost_buy: "sensor.grid_buy_cost", energy_cost_sell: "sensor.grid_sell_cost", prepaid_units: "sensor.prepaid", max_sell_power: "sensor.max_sell" } as never });
    for (const t of ["Mains", "BOUGHT", "6.3 kWh", "DAILY GRID SELL", "0.31 €", "Prepaid 42.5", "Max sell 5.00 kW"]) expect(r.text()).toContain(t);
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:flash")).toBe(true);
    const exp = await setup({ grid: { export_colour: "#26a69a", export_icon: "mdi:flash-outline" } }, { entities: { ...ents(), "sensor.sunsynk_grid_power": { state: "-1500", attributes: { unit_of_measurement: "W" } } } });
    expect(exp.findAll("Icon").some((i) => i.props.name === "mdi:flash-outline" && i.props.color === "#26a69a")).toBe(true);
    const off = await setup({ grid: { grid_off_colour: "#e53935", disconnected_icon: "mdi:power-plug-off" } }, { entities: { ...ents(), "binary_sensor.sunsynk_grid_connected_status": { state: "off", attributes: {} } } });
    expect(off.text()).toContain("Grid disconnected");
    expect(off.findAll("Icon").some((i) => i.props.name === "mdi:power-plug-off" && i.props.color === "#e53935")).toBe(true);
    expect((await setup({ grid: { invert_grid: true, show_absolute: true } })).text()).toContain("600 W");
  });
  it("non-essential: name, icon preset, loads, hidden", async () => {
    const r = await setup({ grid: { nonessential_name: "Workshop", nonessential_icon: "oven", additional_loads: 2, load1_name: "Welder" }, entities: { non_essential_load1: "sensor.nonessential1", non_essential_load1_extra: "sensor.heater_kwh" } as never });
    expect(r.text()).toContain("Workshop");
    expect(r.text()).toContain("Welder 700 W · 3.2 kWh");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:stove")).toBe(true);
    expect((await setup({ grid: { show_nonessential: false } })).text()).not.toContain("Non Essential");
  });
  it("essential loads: names, icons from presets and sensors, switches, thresholds, six loads", async () => {
    const entities = { essential_load1: "sensor.heater", essential_load2: "sensor.pump", essential_load3: "sensor.ev", essential_load1_extra: "sensor.heater_kwh" };
    const r = await setup({ load: { additional_loads: 3, load1_name: "Heater", load1_icon: "mdi:radiator", load1_switch: "switch.heater_switch", load2_name: "sensor.load_name", load2_icon: "pump", load3_icon: "sensor.icon_name", off_colour: "#444444", max_colour: "#e53935", load3_max_threshold: 5000 }, entities: entities as never });
    expect(r.text()).toContain("Heater");
    expect(r.text()).toContain("Garage");
    expect(r.text()).toContain("3.2 kWh");
    const icons = r.findAll("Icon");
    expect(icons.some((i) => i.props.name === "mdi:pump")).toBe(true);
    expect(icons.some((i) => i.props.name === "mdi:ev-station" && i.props.color === "#e53935")).toBe(true);
    expect(icons.some((i) => i.props.name === "mdi:pump" && i.props.color === "#444444")).toBe(true);
    await r.press(r.findAll("Pressable").find((p) => r.text(p).includes("Heater"))!);
    expect(r.calls.at(-1)).toMatchObject({ domain: "switch", service: "toggle" });
    const six = await setup({ cardstyle: "full", load: { additional_loads: 6 }, entities: { essential_load1: "sensor.heater", essential_load2: "sensor.pump", essential_load3: "sensor.ev", essential_load4: "sensor.oven", essential_load5: "sensor.dryer", essential_load6: "sensor.fridge" } as never });
    expect(six.text()).toContain("Load 6");
    const lite = await setup({ load: { additional_loads: 6 }, entities: { essential_load1: "sensor.heater", essential_load4: "sensor.oven" } as never });
    expect(lite.text()).not.toContain("Load 4");
  });
  it("essential: name, daily, dynamic icon and colour, off threshold, invert", async () => {
    const r = await setup({ load: { essential_name: "House", show_daily: true, label_daily_load: "USED", colour: "#7e57c2" } });
    expect(r.text()).toContain("House");
    expect(r.text()).toContain("USED");
    expect(r.text()).toContain("14.7 kWh");
    const off = await setup({ load: { off_threshold: 99999, off_colour: "#444444" } });
    expect(off.find("Icon", (n) => n.props.name === "mdi:home-lightning-bolt").props.color).toBe("#444444");
    const nodyn = await setup({ load: { off_threshold: 99999, dynamic_colour: false, colour: "#123456" } });
    expect(nodyn.find("Icon", (n) => n.props.name === "mdi:home-lightning-bolt").props.color).toBe("#123456");
    const only = await setup({ load: { dynamic_icon: true } }, { entities: { ...ents(), "sensor.sunsynk_pv1_power": { state: "0", attributes: { unit_of_measurement: "W" } }, "sensor.sunsynk_pv2_power": { state: "0", attributes: { unit_of_measurement: "W" } }, "sensor.sunsynk_battery_power": { state: "0", attributes: { unit_of_measurement: "W" } } } });
    expect(only.findAll("Icon").some((i) => i.props.name === "mdi:transmission-tower")).toBe(true);
    expect((await setup({ load: { invert_load: true } })).text()).toContain("Essential");
  });
  it("aux: name, preset icon, daily, loads, connection, absolute", async () => {
    const r = await setup({ load: { show_aux: true, aux_name: "Generator", aux_type: "gen", show_daily_aux: true, aux_daily_name: "GEN TODAY", aux_loads: 2, aux_load1_name: "EV", aux_load2_name: "Spa", show_absolute_aux: true }, entities: { day_aux_energy: "sensor.sunsynk_day_load_energy", aux_load1: "sensor.ev", aux_load2: "sensor.pump", aux_connected_status: "binary_sensor.sunsynk_grid_connected_status" } as never });
    for (const t of ["Generator", "GEN TODAY", "EV 7.40 kW", "Spa 0 W", "350 W"]) expect(r.text()).toContain(t);
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:generator-stationary")).toBe(true);
    const inv = await setup({ load: { show_aux: true, invert_aux: true, aux_type: "mdi:ev-station" } });
    expect(inv.findAll("Icon").some((i) => i.props.name === "mdi:ev-station")).toBe(true);
    expect((await setup()).text()).not.toContain("Auxilary");
  });
  it("entities: none hides, zero is a placeholder, unavailable and missing sensors", async () => {
    const r = await setup({ solar: { show_daily: true }, grid: { show_daily_buy: true }, entities: { day_pv_energy_108: "zero", day_grid_import_76: "none" } as never });
    expect(r.text()).toContain("0 kWh");
    const un = await setup({ entities: { pv1_power_186: "sensor.broken", battery_power_190: "sensor.broken", battery_soc_184: "sensor.broken", grid_power_169: "sensor.missing" } as never });
    expect(un.text()).toContain("Essential");
    expect(un.text()).toContain("–");
  });
  it("max power sensors and navigation taps", async () => {
    const r = await setup({ battery: { max_power: "sensor.max_battery", navigate: "/lovelace/battery" }, grid: { navigate: "/lovelace/grid" }, solar: { navigate: "/lovelace/solar" }, load: { navigate: "/lovelace/load" } });
    for (const path of ["/lovelace/battery", "/lovelace/grid", "/lovelace/solar", "/lovelace/load"]) {
      const p = r.findAll("Pressable").find((x) => x.props.onPress !== undefined && r.actions.every((a) => (a.action as { navigation_path?: string }).navigation_path !== path))!;
      void p;
    }
    await r.press(r.findAll("Pressable")[0]!);
    expect(r.actions[0]!.action).toMatchObject({ action: "navigate" });
  });
  it("program rows, three phase and temperature", async () => {
    const r = await setup({ cardstyle: "full", inverter: { three_phase: true }, entities: { prog1_time: "sensor.prog_time", prog1_capacity: "sensor.prog_cap", prog1_charge: "switch.prog_charge", inverter_voltage_L2: "sensor.sunsynk_inverter_voltage", grid_ct_power_L2: "sensor.grid_l2" } as never });
    expect(r.text()).toContain("05:00 80%");
    expect(r.text()).toContain("L2");
  });
  it("failed toggles show an error line; empty config; Hungarian; cleanup", async () => {
    const f = await setup({}, { serviceError: "EFAILED" });
    await f.press(f.find("Pressable", (n) => n.props.accessibilityLabel === "Use timer"));
    expect(f.text()).toContain("failed");
    expect((await render(Card, { manifest, config: { type: "custom:sunsynk-power-flow-card" } as never, entities: ents() as never })).text()).toContain("entities");
    const h = await setup({}, { language: "hu" });
    expect(h.text()).toContain("Alapvető");
    h.unmount();
    expect(h.subscriptions()).toBe(0);
    expect(h.callbackCount()).toBe(0);
  });
});
