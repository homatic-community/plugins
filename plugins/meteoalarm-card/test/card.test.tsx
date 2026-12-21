import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { alertsOf, classify, entityIds, fitHeadline, sortAlerts } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { ents, minimal } from "./fixtures.ts";

const setup = (config: Record<string, JSONValue>, o: { ents?: Record<string, unknown>; language?: string; width?: number } = {}) =>
  render(Card, { manifest, config: { ...minimal, ...config }, entities: (o.ents ?? ents()) as never, locale: { language: o.language ?? "en", uses24h: true }, ...(o.width ? { layout: { width: o.width } } : {}) });
const e = (id: string) => ({ entity_id: id, state: (ents() as never as Record<string, { state: string }>)[id]!.state, attributes: (ents() as never as Record<string, { attributes: Record<string, unknown> }>)[id]!.attributes });

describe("meteoalarm-card model", () => {
  it("classifies event texts in several languages", () => {
    expect(classify("Amtliche WARNUNG vor STARKEM GEWITTER")).toBe("Thunderstorms");
    expect(classify("Glatteis")).toBe("Snow/Ice");
    expect(classify("silny wiatr")).toBe("Wind");
    expect(classify("Canicule")).toBe("High Temperature");
    expect(classify("???")).toBe("Unknown Event");
  });
  it("entity ids from the option", () => {
    expect(entityIds("a.b")).toEqual(["a.b"]);
    expect(entityIds(["a.b", { entity: "c.d" }, { foo: 1 }, 3])).toEqual(["a.b", "c.d"]);
    expect(entityIds({ entity: "a.b" })).toEqual(["a.b"]);
    expect(entityIds(undefined)).toEqual([]);
  });
  it("one adapter per integration", () => {
    expect(alertsOf("meteoalarm", e("binary_sensor.meteoalarm"))).toMatchObject([{ level: "yellow", event: "Thunderstorms" }]);
    expect(alertsOf("meteoalarm", e("binary_sensor.meteoalarm_clear"))).toEqual([]);
    expect(alertsOf("meteofrance", e("sensor.paris_weather_alert")).map((a) => [a.level, a.event])).toEqual([["yellow", "Wind"], ["orange", "Thunderstorms"], ["red", "Snow/Ice"]]);
    expect(alertsOf("dwd", e("sensor.dwd_weather_warnings_current_warning_level")).map((a) => [a.level, a.event])).toEqual([["orange", "Thunderstorms"], ["yellow", "Low Temperature"]]);
    expect(alertsOf("dwd", e("sensor.dwd_weather_warnings_advance_warning_level"))[0]!.caption).toBe("advance");
    expect(alertsOf("env_canada", e("sensor.home_warnings"))[0]).toMatchObject({ level: "red", event: "Snow/Ice" });
    expect(alertsOf("env_canada", e("sensor.home_watches"))[0]).toMatchObject({ level: "orange", event: "Tornado" });
    expect(alertsOf("env_canada", e("sensor.home_advisories"))[0]).toMatchObject({ level: "yellow", event: "Fog" });
    expect(alertsOf("nina", e("binary_sensor.warning_budapest_1"))[0]).toMatchObject({ level: "orange", event: "Flooding" });
    expect(alertsOf("burze_dzis_net", e("binary_sensor.burze_dzis_net_upal"))[0]).toMatchObject({ level: "orange", event: "High Temperature" });
    expect(alertsOf("weatheralerts", e("sensor.weatheralerts")).map((a) => a.level)).toEqual(["red", "yellow"]);
  });
  it("sorting and headline fitting", () => {
    const a = (level: "yellow" | "red") => ({ level, event: "Wind", source: "x" });
    expect(sortAlerts([a("yellow"), a("red")]).map((x) => x.level)).toEqual(["red", "yellow"]);
    const c = ["A very long headline provided by the integration", "Yellow wind warning", "Wind"];
    expect(fitHeadline(c, 600, "headline_and_scale").text).toBe(c[0]);
    expect(fitHeadline(c, 260, "headline_and_scale").text).toBe(c[1]);
    expect(fitHeadline(c, 80, "headline_and_scale")).toEqual({ text: "Wind", size: 22 });
    expect(fitHeadline(["Wide headline", "Wider headline again"], 20, "headline_and_scale")).toEqual({ text: "Wider headline again", size: 12 });
    expect(fitHeadline(c, 260, "headline").size).toBe(22);
    expect(fitHeadline(c, 260, "scale").text).toBe(c[0]);
    expect(fitHeadline(c, 260, "scale").size).toBeLessThan(22);
    expect(fitHeadline(c, 10, "disabled")).toEqual({ text: c[0], size: 22 });
  });
});

describe("meteoalarm-card", () => {
  it("shows a warning with the integration's headline, the level colour and the event icon", async () => {
    const r = await setup({});
    expect(r.text()).toContain("Thunderstorm warning");
    const row = r.findAll("HStack").find((h) => h.props.background === "#f9d71c");
    expect(row).toBeDefined();
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:weather-lightning")).toBe(true);
  });
  it("override_headline uses the generated headline", async () => {
    const r = await setup({ override_headline: true });
    expect(r.text()).toContain("Yellow thunderstorms warning");
    expect(r.text()).not.toContain("Thunderstorm warning");
  });
  it("no warnings, hide_when_no_warning", async () => {
    const r = await setup({ entities: "binary_sensor.meteoalarm_clear" });
    expect(r.text()).toContain("No warnings");
    const h = await setup({ entities: "binary_sensor.meteoalarm_clear", hide_when_no_warning: true });
    expect(h.text()).toBe("");
  });
  it("lists of entities: sorted by level, swiper pages, dots and disable_swiper", async () => {
    const cfg = { entities: [{ entity: "binary_sensor.meteoalarm" }, "binary_sensor.meteoalarm_red"] };
    const r = await setup(cfg);
    expect(r.text()).toContain("Extreme wind warning");
    expect(r.text()).toContain("1 of 2");
    expect(r.text()).not.toContain("Thunderstorm warning");
    await r.swipe(r.find("Swipe"), "left");
    expect(r.text()).toContain("Thunderstorm warning");
    expect(r.text()).toContain("2 of 2");
    await r.swipe(r.find("Swipe"), "right");
    expect(r.text()).toContain("1 of 2");
    const all = await setup({ ...cfg, disable_swiper: true });
    expect(all.findAll("Swipe")).toHaveLength(0);
    expect(all.text()).toContain("Thunderstorm warning");
    expect(all.text()).toContain("Extreme wind warning");
  });
  it("ignored levels and events", async () => {
    const cfg = { entities: ["binary_sensor.meteoalarm", "binary_sensor.meteoalarm_red"], disable_swiper: true };
    const noRed = await setup({ ...cfg, ignored_levels: ["Red"] });
    expect(noRed.text()).not.toContain("Extreme wind");
    expect(noRed.text()).toContain("Thunderstorm");
    const noWind = await setup({ ...cfg, ignored_events: ["Wind"] });
    expect(noWind.text()).not.toContain("Extreme wind");
    const none = await setup({ ...cfg, ignored_events: ["Wind", "Thunderstorms"] });
    expect(none.text()).toContain("No warnings");
  });
  it("every integration renders", async () => {
    const cases: [string, string | string[]][] = [["meteofrance", "sensor.paris_weather_alert"], ["dwd", ["sensor.dwd_weather_warnings_current_warning_level", "sensor.dwd_weather_warnings_advance_warning_level"]], ["env_canada", ["sensor.home_warnings", "sensor.home_watches", "sensor.home_advisories"]], ["nina", "binary_sensor.warning_budapest_1"], ["burze_dzis_net", "binary_sensor.burze_dzis_net_upal"], ["weatheralerts", "sensor.weatheralerts"]];
    for (const [integration, entities] of cases) {
      const r = await setup({ integration, entities, disable_swiper: true, override_headline: true });
      expect(r.text(), integration).toContain("warning");
    }
    const dwd = await setup({ integration: "dwd", entities: ["sensor.dwd_weather_warnings_advance_warning_level"] });
    expect(dwd.text()).toContain("Advance warning");
    const hidden = await setup({ integration: "dwd", entities: ["sensor.dwd_weather_warnings_advance_warning_level"], hide_caption: true });
    expect(hidden.text()).not.toContain("Advance warning");
  });
  it("scaling modes change the headline size", async () => {
    const long = { entities: "binary_sensor.meteoalarm_red", integration: "meteoalarm" };
    const size = async (mode: string, width: number) => (await setup({ ...long, scaling_mode: mode }, { width })).findAll("Text").find((t) => t.props.weight === "semibold")!.props.size as number;
    expect(await size("disabled", 250)).toBe(22);
    expect(await size("scale", 250)).toBeLessThan(22);
    expect(await size("headline", 250)).toBe(22);
    expect(await size("headline_and_scale", 600)).toBe(22);
  });
  it("missing entities, unknown integration, unknown entity, Hungarian", async () => {
    expect((await setup({ entities: undefined as never })).text()).toContain("entities");
    expect((await setup({ integration: "foo" })).text()).toContain("Unknown integration");
    expect((await setup({ integration: undefined as never })).text()).toContain("Unknown integration");
    expect((await setup({ entities: "binary_sensor.nope" })).text()).toContain("No warnings");
    expect((await setup({ entities: "binary_sensor.meteoalarm_clear" }, { language: "hu" })).text()).toContain("Nincs figyelmeztetés");
    expect((await setup({ override_headline: true }, { language: "hu" })).text()).toContain("Sárga zivatar figyelmeztetés");
  });
  it("unavailable entity and unmount", async () => {
    const r = await setup({}, { ents: { ...ents(), "binary_sensor.meteoalarm": "unavailable" } });
    expect(r.text()).toContain("No warnings");
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
  });
});
