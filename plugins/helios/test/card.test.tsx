import { describe, expect, it } from "vitest";
import { render, mock } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { fmtEnergy, fmtIrradiance, fmtPower, moonPath, moonPhase, sky, sunPosition, toCelsius } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { ents } from "./fixtures.ts";

const energy = {
  solar: { power: "sensor.solar_power", energy: "sensor.solar_energy" },
  grid: { power: "sensor.grid_power", import_energy: "sensor.grid_import_energy", export_energy: "sensor.grid_export_energy" },
  battery: { power: "sensor.battery_power", soc: "sensor.battery_soc", charge_energy: "sensor.battery_in_energy", discharge_energy: "sensor.battery_out_energy" },
};
type O = { entities?: Record<string, unknown>; statistics?: unknown; language?: string; width?: number; storage?: Record<string, JSONValue> };
const setup = (config: Record<string, JSONValue> = {}, o: O = {}) => render(Card, { manifest, config: { type: "custom:helios-card", "home-latitude": 47.5, "home-longitude": 19.04, energy, ...config } as never, entities: (o.entities ?? ents()) as never, statistics: (o.statistics ?? mock.statistics) as never, locale: { language: o.language ?? "en", uses24h: true }, storage: o.storage, ...(o.width ? { layout: { width: o.width } } : {}) });
const chipsText = (r: Awaited<ReturnType<typeof setup>>) => r.text();
const dots = (r: Awaited<ReturnType<typeof setup>>) => r.findAll("Path").filter((p) => p.props.flowSpeed !== undefined);

describe("model", () => {
  it("sun position: noon, morning and evening, summer and winter", () => {
    const noon = sunPosition(47.5, 19.04, Date.UTC(2026, 5, 21, 10, 44));
    expect(noon.el).toBeGreaterThan(64);
    expect(noon.el).toBeLessThan(68);
    expect(Math.abs(noon.az - 180)).toBeLessThan(5);
    const morning = sunPosition(47.5, 19.04, Date.UTC(2026, 5, 21, 5, 0));
    expect(morning.az).toBeGreaterThan(60);
    expect(morning.az).toBeLessThan(110);
    const evening = sunPosition(47.5, 19.04, Date.UTC(2026, 5, 21, 17, 0));
    expect(evening.az).toBeGreaterThan(250);
    expect(sunPosition(47.5, 19.04, Date.UTC(2026, 11, 21, 10, 44)).el).toBeLessThan(21);
    expect(sunPosition(47.5, 19.04, Date.UTC(2026, 5, 21, 22, 0)).el).toBeLessThan(0);
    const south = sunPosition(-33.9, 151.2, Date.UTC(2026, 5, 21, 2, 0)).az;
    expect(south > 330 || south < 30).toBe(true);
  });
  it("moon phase and crescent", () => {
    expect(moonPhase(Date.UTC(2000, 0, 6, 18, 14))).toBeCloseTo(0, 2);
    expect(moonPhase(Date.UTC(2000, 0, 21, 4, 0))).toBeCloseTo(0.5, 1);
    expect(moonPath(0, 0, 10, 0)).toBe("");
    expect(moonPath(0, 0, 10, 0.5)).toContain("A10 10");
    expect(moonPath(0, 0, 10, 0.2)).toMatch(/^M0 -10A10 10 0 0 1 0 10A/);
    expect(moonPath(0, 0, 10, 0.8)).toMatch(/^M0 -10A10 10 0 0 0 0 10A/);
  });
  it("units", () => {
    expect(fmtPower(1500, "kW", 1, "en")).toBe("1.5 kW");
    expect(fmtPower(1500, "W", 1, "en")).toBe("1,500 W");
    expect(fmtPower(800, "adaptive", 1, "en")).toBe("800 W");
    expect(fmtPower(1800, "adaptive", 2, "en")).toBe("1.80 kW");
    expect(fmtEnergy(2500, "auto", "kW", 1, "en")).toBe("2.5 kWh");
    expect(fmtEnergy(2500, "auto", "W", 1, "en")).toBe("2,500 Wh");
    expect(fmtEnergy(2500, "kWh", "W", 0, "en")).toBe("3 kWh");
    expect(fmtEnergy(400, "adaptive", "kW", 1, "en")).toBe("400 Wh");
    expect(fmtIrradiance(1000, "W/m²", 0, "en")).toBe("1,000 W/m²");
    expect(fmtIrradiance(1000, "kW/m²", 1, "en")).toBe("1.00 kW/m²");
    expect(fmtIrradiance(1076.39, "W/ft²", 0, "en")).toBe("100 W/ft²");
    expect(toCelsius(50, "°F")).toBe(10);
    expect(toCelsius(273.15, "K")).toBeCloseTo(0);
  });
  it("weather conditions", () => {
    expect(sky("sunny").clear).toBe(true);
    expect(sky("pouring").rain).toBe(1);
    expect(sky("snowy").snow).toBeGreaterThan(0);
    expect(sky("lightning-rainy").storm).toBe(true);
    expect(sky(undefined).cloud).toBe(20);
  });
});

describe("helios", () => {
  it("chips with live values, the scene and the timeline", async () => {
    const r = await setup({ "weather-entity": "weather.home", "solar-irradiance-entity": "sensor.irradiance" });
    for (const t of ["Irradiance", "640 W/m²", "Production", "3.2 kW", "Grid", "-0.8 kW", "Battery", "0.5 kW", "Home", "2.9 kW", "Temperature", "19.5", "Humidity", "55 %", "Today", "Live"]) expect(chipsText(r)).toContain(t);
    expect(dots(r).length).toBeGreaterThan(0);
    expect(r.findAll("Chart")).toHaveLength(1);
    expect(r.findAll("Path").every((p) => String(p.props.d).length < 8000)).toBe(true);
  });
  it("needs sources, a location or the sun", async () => {
    expect((await setup({ energy: undefined as never, "home-latitude": undefined as never, "home-longitude": undefined as never }, { entities: {} })).text()).toContain("energy");
  });
  it("chips: visibility, colours, icons, battery and sun modes", async () => {
    const r = await setup({ "chip-grid-visible": false, "chip-home-visible": false, "chip-production-color": "#e91e63", "chip-production-icon": "mdi:weather-sunny", "chip-battery-icon": "mdi:battery-charging", "sun-chip-mode": "position", "battery-chip-mode": "soc" });
    expect(r.text()).not.toContain("Grid");
    expect(r.text()).not.toContain("Home");
    expect(r.find("Icon", (n) => n.props.name === "mdi:weather-sunny").props.color).toBe("#e91e63");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:battery-charging")).toBe(true);
    expect(r.text()).toMatch(/\d+° \/ \d+°/);
    expect(r.text()).toContain("72 %");
    expect((await setup({ "chip-production-visible": false, "chip-irradiance-visible": false, "chip-battery-visible": false })).text()).not.toContain("Production");
    expect((await setup({ "chip-home-color": "#112233" })).find("Icon", (n) => n.props.name === "mdi:home").props.color).toBe("#112233");
  });
  it("snake_case keys work too", async () => {
    const r = await setup({ power_unit: "W", value_decimals: 0 });
    expect(r.text()).toContain("3,200 W");
  });
  it("units and decimals options", async () => {
    const w = await setup({ "power-unit": "W", "energy-unit": "Wh", "irradiance-unit": "W/ft²", "solar-irradiance-entity": "sensor.irradiance", "value-decimals": 0 });
    expect(w.text()).toContain("3,200 W");
    expect(w.text()).toMatch(/\d+ W\/ft²/);
    const a = await setup({ "power-unit": "adaptive", "value-decimals": 2 });
    expect(a.text()).toContain("3.20 kW");
    expect((await setup({ "battery-sign": "inverted" })).text()).toContain("-0.5 kW");
    expect((await setup({ "battery-sign": "default" })).text()).toContain("0.5 kW");
    expect((await setup({ "battery-sign": "hidden" }, { entities: { ...ents(), "sensor.battery_power": { state: "-450", attributes: { unit_of_measurement: "W" } } } })).text()).toContain("0.5 kW");
  });
  it("inverted grid and battery sources", async () => {
    const r = await setup({ energy: { ...energy, grid: { ...energy.grid, inverted: true } } });
    expect(r.text()).toContain("0.8 kW");
    expect(r.text()).not.toContain("-0.8 kW");
  });
  it("sun and moon: live sun entity, night moon, always and hidden", async () => {
    const day = await setup();
    expect(day.findAll("Path").some((p) => p.props.fill === "#ffca28")).toBe(true);
    const night = await setup({ "moon-display": "night" }, { entities: ents({ sun: "below_horizon", el: -30 }) });
    expect(night.findAll("Path").some((p) => p.props.fill === "#f5f5dc")).toBe(true);
    expect(night.findAll("Path").some((p) => p.props.fill === "#ffca28")).toBe(false);
    expect((await setup({ "moon-display": "always" })).findAll("Path").some((p) => p.props.fill === "#f5f5dc")).toBe(true);
    expect((await setup({ "moon-display": "hidden" }, { entities: ents({ sun: "below_horizon", el: -30 }) })).findAll("Path").some((p) => p.props.fill === "#f5f5dc")).toBe(false);
    expect((await setup({ "moon-display": "night" })).findAll("Path").some((p) => p.props.fill === "#f5f5dc")).toBe(false);
  });
  it("without a location the sun follows sunrise and sunset", async () => {
    const r = await setup({ "home-latitude": undefined as never, "home-longitude": undefined as never });
    expect(r.text()).toContain("Sunrise");
    expect(r.findAll("Path").some((p) => p.props.fill === "#ffca28")).toBe(true);
    expect((await setup({ "show-sun-times": false })).text()).not.toContain("Sunrise");
  });
  it("weather: conditions, local sensors, switches", async () => {
    const rain = await setup({ "weather-entity": "weather.home" }, { entities: ents({ weather: "rainy" }) });
    expect(rain.findAll("Path").some((p) => p.props.stroke === "#90caf9" && p.props.flowSpeed)).toBe(true);
    const snow = await setup({ "weather-entity": "weather.home" }, { entities: ents({ weather: "snowy" }) });
    expect(snow.findAll("Path").some((p) => p.props.stroke === "#ffffff" && p.props.flowSpeed)).toBe(true);
    const storm = await setup({ "weather-entity": "weather.home" }, { entities: ents({ weather: "lightning-rainy" }) });
    expect(storm.findAll("Path").some((p) => p.props.fill === "#fff59d")).toBe(true);
    const sensors = await setup({ "cloud-cover-entity": "sensor.cloud_cover", "precipitation-entity": "sensor.rain", "snowfall-entity": "sensor.snow", "temperature-entity": "sensor.outdoor_temp_f", "humidity-entity": "sensor.outdoor_humidity" });
    expect(sensors.findAll("Path").some((p) => p.props.stroke === "#90caf9")).toBe(true);
    expect(sensors.text()).toContain("70.5 °F");
    expect(sensors.text()).toContain("48 %");
    const off = await setup({ "weather-enabled": false, "weather-entity": "weather.home" }, { entities: ents({ weather: "rainy" }) });
    expect(off.findAll("Path").some((p) => p.props.stroke === "#90caf9")).toBe(false);
    expect(off.text()).not.toContain("Temperature");
    expect((await setup({ "weather-entity": "weather.home", "show-temperature": false, "show-humidity": false })).text()).not.toContain("Humidity");
  });
  it("cost chip needs a price", async () => {
    const r = await setup({ energy: { ...energy, price: { entity: "sensor.price" } } });
    expect(r.text()).toContain("Cost");
    expect(r.text()).toContain("-0.22 €/h");
    expect((await setup({ energy: { ...energy, price: { entity: "sensor.price" } }, "show-cost": false })).text()).not.toContain("Cost");
    expect((await setup()).text()).not.toContain("Cost");
  });
  it("shadow, scene zoom and flow speed options", async () => {
    const base = await setup();
    expect(base.findAll("Path").some((p) => p.props.fill === "#000000")).toBe(true);
    const noShadow = await setup({ "shadows-enabled": false });
    expect(noShadow.findAll("Path").some((p) => p.props.fill === "#000000")).toBe(false);
    expect((await setup({ "shadow-opacity": 0.7 })).findAll("Path").find((p) => p.props.fill === "#000000")!.props.opacity).toBe(0.7);
    const bodyW = (r: Awaited<ReturnType<typeof setup>>) => String(r.findAll("Path").find((p) => p.props.fill === "#d7ccc8")!.props.d);
    expect(bodyW(await setup({ "scene-zoom": 2 }))).not.toBe(bodyW(base));
    const slow = Math.max(...dots(await setup({ "max-expected-power": 30000 })).map((p) => Math.abs(Number(p.props.flowSpeed))));
    const fast = Math.max(...dots(await setup({ "max-expected-power": 500 })).map((p) => Math.abs(Number(p.props.flowSpeed))));
    expect(fast).toBeGreaterThan(slow);
  });
  it("timeline: periods, request windows, update frequency", async () => {
    const r = await setup();
    const req = () => r.requests.filter((q) => q.kind === "statistics");
    expect(JSON.stringify(req()[0])).toContain("5minute");
    for (const label of ["Yesterday", "Week", "Month"]) {
      await r.press(r.findAll("Pressable").find((p) => r.text(p) === label)!);
    }
    expect(req().length).toBeGreaterThan(3);
    expect(JSON.stringify(req().at(-1))).toContain("day");
    expect(JSON.stringify((await setup({ "display-update-frequency-per-hour": 1 })).requests.find((q) => q.kind === "statistics"))).toContain("hour");
    expect((await setup({ "show-timeline": false })).findAll("Chart")).toHaveLength(0);
  });
  it("scrubbing the slider moves the scene and shows bucket energy", async () => {
    const r = await setup();
    const live = r.text();
    await r.slide(r.find("Slider"), 8);
    expect(r.text()).not.toBe(live);
    expect(r.text()).toContain("kWh");
    await r.press(r.findAll("Pressable").find((p) => r.text(p) === "Live")!);
    expect(r.text()).toContain("kW");
    await r.select(r.find("Chart"), { series: 0, index: 3 });
    expect(r.text()).toContain("kWh");
  });
  it("detail panel opens for energy chips and closes again", async () => {
    const r = await setup();
    const prod = () => r.findAll("Pressable").find((p) => r.text(p).includes("Production"))!;
    await r.press(prod());
    expect(r.text()).toContain("Production · Total");
    expect(r.findAll("Chart")).toHaveLength(2);
    await r.press(prod());
    expect(r.findAll("Chart")).toHaveLength(1);
    const off = await setup({ "show-detail-panel": false });
    await off.press(off.findAll("Pressable").find((p) => off.text(p).includes("Production"))!);
    expect(off.findAll("Chart")).toHaveLength(1);
    await r.longPress(prod());
  });
  it("chip long press opens more-info", async () => {
    const r = await setup();
    await r.longPress(r.findAll("Pressable").find((p) => r.text(p).includes("Production"))!);
    expect(r.actions.at(-1)!.action).toMatchObject({ action: "more-info" });
  });
  it("monitoring groups: names, colours, icons, hidden devices and groups", async () => {
    const devices = [{ entity: "sensor.heat_pump", energy: "sensor.heat_pump_energy" }, { entity: "sensor.washer", energy: "sensor.washer_energy" }, { entity: "sensor.ev", energy: "sensor.ev_energy" }];
    const r = await setup({ devices, "monitoring-groups": { "sensor.heat_pump": 1, "sensor.washer": 2, "sensor.ev": 2 }, "monitoring-group-names": { 1: "Heating" }, "monitoring-group-colors": { 1: "#ff7043" }, "monitoring-group-icons": { 1: "mdi:radiator" } });
    expect(r.text()).toContain("Heating");
    expect(r.text()).toContain("Group 2");
    expect(r.text()).toContain("7.3 kW");
    expect(r.find("Icon", (n) => n.props.name === "mdi:radiator").props.color).toBe("#ff7043");
    const hidden = await setup({ devices, "monitoring-groups": { "sensor.heat_pump": 1, "sensor.washer": 2, "sensor.ev": 3 }, "hidden-devices": ["sensor.washer"], "monitoring-group-hidden": { 3: true } });
    expect(hidden.text()).toContain("Heating".replace("Heating", "Group 1"));
    expect(hidden.text()).not.toContain("Group 2");
    expect(hidden.text()).not.toContain("Group 3");
    await r.press(r.findAll("Pressable").find((p) => r.text(p).includes("Heating"))!);
    expect(r.text()).toContain("Heating · Total");
    await r.slide(r.find("Slider"), 5);
    expect(r.text()).toContain("kWh");
  });
  it("no UI mode hides the timeline after the delay, a tap brings it back", async () => {
    const r = await setup({ "auto-hide-ui": true, "no-ui-delay": 1 });
    await r.press(r.findAll("Pressable").find((p) => r.text(p) === "Week")!);
    expect(r.findAll("Chart")).toHaveLength(1);
    await r.advance(3000);
    expect(r.findAll("Chart")).toHaveLength(0);
    await r.press(r.findAll("Pressable")[r.findAll("Pressable").length - 1]!);
    expect(r.findAll("Chart")).toHaveLength(1);
  });
  it("remembers the period per cache id", async () => {
    const r = await setup({ "cache-id": "home1" });
    await r.press(r.findAll("Pressable").find((p) => r.text(p) === "Week")!);
    await r.settle();
    expect(JSON.stringify(r.storage)).toContain("week");
    const again = await setup({ "cache-id": "home1" }, { storage: (r.storage as unknown as { data: never }).data });
    expect(JSON.stringify(again.requests.find((q) => q.kind === "statistics"))).toContain("day");
  });
  it("unavailable sensors, no statistics, denied statistics", async () => {
    const un = await setup({ energy: { solar: { power: "sensor.broken", energy: "sensor.solar_energy" }, grid: { power: "sensor.broken" }, battery: { power: "sensor.broken", soc: "sensor.broken" } } });
    expect(un.text()).toContain("–");
    const none = await setup({}, { statistics: () => [] });
    expect(none.text()).toContain("No data");
    const denied = await render(Card, { manifest: { ...manifest, permissions: { ...manifest.permissions, history: false } }, config: { type: "custom:helios-card", "home-latitude": 47, "home-longitude": 19, energy } as never, entities: ents() as never });
    expect(denied.text()).toContain("statistics aren't available");
  });
  it("Hungarian and cleanup", async () => {
    const r = await setup({}, { language: "hu" });
    expect(r.text()).toContain("Termelés");
    expect(r.text()).toContain("Tegnap");
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
  });
});
