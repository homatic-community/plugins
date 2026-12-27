import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { displayName, pollensOf, sensorId } from "../src/pollen.ts";
import manifest from "../manifest.json" with { type: "json" };
import { card, pollen, winter } from "./fixtures.ts";

const setup = (config: Record<string, unknown> = {}, entities: Record<string, unknown> = pollen(), o: { language?: string; width?: number } = {}) =>
  render(Card, { manifest, config: { ...card, ...config } as Record<string, JSONValue>, entities: entities as never, locale: { language: o.language ?? "en", uses24h: true }, layout: { width: o.width ?? 358 } });

describe("pollen-hu-card model", () => {
  it("filters above the level, names and caps levels", () => {
    const attr = [{ name: "parlagfu", value: "4" }, { name: "urom", value: 2 }, { name: "nyir", value: -1 }, { name: "ismeretlen", value: 9 }];
    expect(pollensOf(attr, 2, "en").map((p) => [p.name, p.level])).toEqual([["Ragweed", 4], ["Ismeretlen", 4]]);
    expect(pollensOf(attr, 0, "hu").map((p) => p.name)).toEqual(["Parlagfű", "Üröm", "Ismeretlen"]);
    expect(pollensOf(undefined, 0, "en")).toEqual([]);
    expect(displayName("ciprusfelek/tiszafafelek", "hu")).toBe("Ciprus-/tiszafafélék");
  });
  it("resolves the sensor id", () => {
    expect(sensorId({})).toBe("sensor.pollen_hu");
    expect(sensorId({ sensor_name: "pollen_adatok" })).toBe("sensor.pollen_adatok");
    expect(sensorId({ sensor_name: "sensor.pollen" })).toBe("sensor.pollen");
    expect(sensorId({ sensor_name: "x", entity: "sensor.y" })).toBe("sensor.y");
  });
});

describe("pollen-hu-card", () => {
  it("shows the default title and pollens above level 2", async () => {
    const r = await setup();
    expect(r.text()).toContain("Pollens");
    expect(r.text()).toContain("Ragweed");
    expect(r.text()).toContain("Grasses");
    expect(r.text()).not.toContain("Mugwort");
    expect(r.findAll("Icon").map((i) => i.props.color)).toEqual(["#e53935", "#fb8c00"]);
  });
  it("above_level, title and Hungarian names", async () => {
    const r = await setup({ above_level: 0, title: "Pollenek ma" }, pollen(), { language: "hu" });
    expect(r.text()).toContain("Pollenek ma");
    expect(r.findAll("Icon")).toHaveLength(4);
    expect(r.text()).toContain("Csalánfélék");
    expect(r.text()).toContain("nagyon magas");
  });
  it("no pollens label, winter no-data", async () => {
    expect((await setup({ no_pollens_label: "Tiszta a levegő" }, winter())).text()).toContain("Tiszta a levegő");
    expect((await setup({}, winter(), { language: "hu" })).text()).toContain("Nincs pollen");
  });
  it("custom sensor via a full id in sensor_name or entity; bare custom name explains", async () => {
    expect((await setup({ sensor_name: "sensor.pollen" }, pollen(undefined, "sensor.pollen"))).text()).toContain("Ragweed");
    expect((await setup({ entity: "sensor.pollen_adatok" }, pollen(undefined, "sensor.pollen_adatok"))).text()).toContain("Ragweed");
    expect((await setup({ sensor_name: "pollen_adatok" }, pollen(undefined, "sensor.pollen_adatok"))).text()).toContain("not found");
  });
  it("wraps into rows on narrow cards and opens more-info", async () => {
    const r = await setup({ above_level: -1 }, pollen(), { width: 200 });
    expect(r.findAll("HStack").filter((h) => h.props.align === "top")).toHaveLength(3);
    await r.press(r.findAll("Pressable")[0]!);
    expect(r.actions).toEqual([{ action: { action: "more-info" }, entity: "sensor.pollen_hu" }]);
  });
});
