import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { arrowsOf, moneyOf, netGrid, valuesOf } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { ents, energy, minimal } from "./fixtures.ts";

const setup = (config: Record<string, JSONValue> = {}, o: { ents?: Record<string, unknown>; language?: string } = {}) =>
  render(Card, { manifest, config: { ...minimal, ...config }, entities: (o.ents ?? ents()) as never, locale: { language: o.language ?? "en", uses24h: true } });
type R = Awaited<ReturnType<typeof setup>>;
const active = (r: R) => r.findAll("Path").filter((p) => Number(p.props.flowSpeed) > 0);

describe("power-wheel-card model", () => {
  it("home and arrows follow the original's rules", () => {
    const v = valuesOf({ solar: 3000, grid: netGrid(1000, true) })!;
    expect(v).toMatchObject({ solar: 3000, grid: -1000, home: 2000 });
    expect(arrowsOf(v)).toMatchObject({ solarHome: 2000, solarGrid: 1000, gridHome: 0 });
    const c = valuesOf({ solar: 500, grid: netGrid(1200, false) })!;
    expect(c.home).toBe(1700);
    expect(arrowsOf(c)).toMatchObject({ solarHome: 500, gridHome: 1200, solarGrid: 0 });
    const pair = valuesOf({ solar: 100, grid: undefined, consumed: 300, produced: 50 })!;
    expect(pair.grid).toBe(250);
    expect(pair.home).toBe(350);
    expect(valuesOf({ solar: undefined, grid: 1 })).toBeUndefined();
    expect(valuesOf({ solar: 1, grid: undefined })).toBeUndefined();
    const b = valuesOf({ solar: 2000, grid: 0, battery: 500 })!;
    expect(b.home).toBe(1500);
    expect(arrowsOf(b).solarBattery).toBe(500);
    const d = valuesOf({ solar: 0, grid: 0, battery: -800 })!;
    expect(d.home).toBe(800);
    expect(arrowsOf(d).batteryHome).toBe(800);
    const m = moneyOf({ solar: 12, grid: -1.9, home: 10, gridConsumed: 4, gridProduced: 6 }, 0.2, 0.1);
    expect(m.grid).toBeCloseTo(0.2);
    expect(m.solar).toBeCloseTo(2.4);
  });
});

describe("power-wheel-card", () => {
  it("power view: values, unit and active arrows", async () => {
    const r = await setup();
    const t = r.text();
    expect(t).toContain("Power wheel");
    expect(t).toContain("3,000");
    expect(t).toContain("2,000");
    expect(t).toContain("1,000");
    expect(t).toContain("W");
    expect(t).toContain("Solar");
    expect(active(r)).toHaveLength(2);
  });
  it("consuming from the grid activates the grid to home arrow and colours icons", async () => {
    const r = await setup({ producing_color: "#00ff00", consuming_color: "orange" }, { ents: ents({ solar: 200, grid: -800 }) });
    expect(r.text()).toContain("1,000");
    expect(active(r)).toHaveLength(2);
    expect(r.findAll("Icon").some((i) => i.props.color === "#ff9800")).toBe(true);
    const off = await setup({ color_icons: false });
    expect(off.findAll("Icon").every((i) => i.props.color === "secondary")).toBe(true);
    const inv = await setup({ invert_grid_colors: true, producing_color: "#00ff00", consuming_color: "#ff0000" });
    const gridIcon = (x: R) => x.findAll("Icon").find((i) => i.props.name === "mdi:transmission-tower")!.props.color;
    expect(gridIcon(inv)).not.toBe(gridIcon(await setup({ producing_color: "#00ff00", consuming_color: "#ff0000" })));
  });
  it("separate grid sensors", async () => {
    const r = await setup({ grid_power_entity: undefined as never, grid_power_consumption_entity: "sensor.grid_consumption", grid_power_production_entity: "sensor.grid_production" });
    expect(r.text()).toContain("2,000");
  });
  it("decimals, icons and titles", async () => {
    const r = await setup({ power_decimals: 1, solar_icon: "mdi:white-balance-sunny", home_icon: "mdi:home-assistant", grid_icon: "mdi:flash" });
    expect(r.text()).toContain("3,000.0");
    expect(r.findAll("Icon").map((i) => i.props.name)).toEqual(expect.arrayContaining(["mdi:white-balance-sunny", "mdi:home-assistant", "mdi:flash"]));
    expect((await setup()).findAll("Icon").some((i) => i.props.name === "mdi:solar-power")).toBe(true);
    expect((await setup({ title: undefined as never, title_power: "Power distribution" })).text()).toContain("Power distribution");
  });
  it("energy and money views toggle on tap, with their own titles and units", async () => {
    const cfg = { ...energy, energy_consumption_rate: 0.2, energy_production_rate: 0.1, money_unit: "$", title_energy: "Energy", title_money: "Savings" };
    const r = await setup(cfg);
    const unit = () => r.find("Pressable", (p) => p.props.accessibilityLabel === "Switch view");
    await r.press(unit());
    expect(r.text()).toContain("Energy");
    expect(r.text()).toContain("kWh");
    expect(r.text()).toContain("12.500");
    await r.press(unit());
    expect(r.text()).toContain("Savings");
    expect(r.text()).toContain("$");
    expect(r.text()).toContain("2.50");
    await r.press(unit());
    expect(r.text()).toContain("W");
    const only = await setup({ ...energy, initial_view: "energy", energy_decimals: 1, energy_consumption_rate: undefined as never });
    expect(only.text()).toContain("12.5");
    expect(only.text()).toContain("kWh");
    expect((await setup()).find("Pressable", (p) => p.props.accessibilityLabel === "Switch view").props.disabled).toBe(true);
  });
  it("net energy sensors with a home sensor", async () => {
    const r = await setup({ solar_energy_entity: "sensor.solar_energy", grid_energy_entity: "sensor.energy_grid_net", home_energy_entity: "sensor.energy_home", initial_view: "energy" });
    expect(r.text()).toContain("10.600");
    expect(r.text()).toContain("1.900");
  });
  it("auto toggle rotates the views", async () => {
    const r = await setup({ ...energy, initial_auto_toggle_view: true, auto_toggle_view_period: 1 });
    expect(r.text()).toContain("Power");
    await new Promise((res) => setTimeout(res, 1100));
    expect(r.text()).toContain("Energy");
    await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "Auto toggle"));
    expect(r.find("Pressable", (p) => p.props.accessibilityLabel === "Auto toggle")).toBeTruthy();
  });
  it("battery: charging and discharging with state of charge", async () => {
    const cfg = { battery_power_entity: "sensor.battery", battery_soc_entity: "sensor.soc" };
    const c = await setup(cfg, { ents: ents({ solar: 3000, grid: 0, battery: 600 }) });
    expect(c.text()).toContain("Battery 64 %");
    expect(c.text()).toContain("600");
    expect(c.findAll("Icon").some((i) => i.props.name === "mdi:car-battery")).toBe(true);
    const d = await setup({ ...cfg, charging_is_positive: false }, { ents: ents({ solar: 0, grid: 0, battery: 700 }) });
    expect(d.text()).toContain("Battery");
    expect((await setup(cfg)).text()).not.toContain("Battery");
  });
  it("missing config and unavailable sensors", async () => {
    expect((await setup({ solar_power_entity: undefined as never })).text()).toContain("Set `solar_power_entity`");
    expect((await setup({}, { ents: ents({ unavailable: true }) })).text()).toContain("Unavailable");
    expect((await setup({}, { language: "hu", ents: ents({ unavailable: true }) })).text()).toContain("Nem elérhető");
  });
});
