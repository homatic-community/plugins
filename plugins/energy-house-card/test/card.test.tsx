import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { split } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { card, entities, house } from "./fixtures.ts";

const setup = (config: Record<string, unknown>, ents: Record<string, unknown>, language = "en") =>
  render(Card, { manifest, config: { ...card, ...config } as Record<string, JSONValue>, entities: ents as never, locale: { language, uses24h: true } });

describe("model", () => {
  it("solar feeds the battery, then the house, then the grid", () => {
    const f = split({ solar: 3000, battery: -1000, grid: -500, home: 1500 });
    expect([f.solarToBattery, f.solarToGrid, f.solarToHome]).toEqual([1000, 500, 1500]);
    const n = split({ solar: 0, battery: -2000, grid: 3000, home: 1000 });
    expect([n.gridToBattery, n.gridToHome]).toEqual([2000, 1000]);
    expect(split({ home: 9000, car: 7000 }).homeOnly).toBe(2000);
    expect(split({ home: 9000, car: 7000 }, false).homeOnly).toBe(9000);
  });
});

describe("energy-house-card", () => {
  it("values, flows, sky and today's totals", async () => {
    const r = await setup({ entities }, house());
    const t = r.text();
    expect(t).toContain("4.2 kW");
    expect(t).toContain("2.1 kW");
    expect(t).toContain("72% · 1.6 kW");
    expect(t).toContain("7.0 kW · 55%");
    expect(t).toContain("18.4 kWh");
    expect(r.findAll("Path").filter((p) => p.props.flowSpeed).length).toBeGreaterThanOrEqual(3);
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:weather-sunny")).toBe(true);
  });
  it("names, invert, static flows, moon, no car, Hungarian", async () => {
    const r = await setup({ entities: { ...entities, car_power: undefined }, names: { battery: "Powerwall" }, invert_battery: true, static_flows: true }, house({ weather: "clear-night", sun: "below_horizon" }), "hu");
    expect(r.text()).toContain("Powerwall");
    expect(r.text()).toContain("Otthon");
    expect(r.text()).not.toContain("Autó");
    expect(r.findAll("Path").some((p) => p.props.flowSpeed)).toBe(false);
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:weather-night")).toBe(true);
  });
  it("places and missing config", async () => {
    const r = await setup({ entities, places: [{ name: "Living room", entity: "sensor.living_room_temperature", icon: "mdi:thermometer", decimals: 1, x: 70, y: 40 }] }, house());
    expect(r.text()).toContain("21.5 °C");
    expect((await setup({}, {})).text()).toContain("entities");
  });
});
