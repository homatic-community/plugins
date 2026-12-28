import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { ents, minimal } from "./fixtures.ts";

const setup = (config: Record<string, JSONValue> = {}, o: { ents?: Record<string, unknown>; language?: string; forecasts?: unknown; uses24h?: boolean } = {}) =>
  render(Card, { manifest, config: { ...minimal, ...config }, entities: (o.ents ?? ents()) as never, forecasts: (o.forecasts ?? mock.forecast) as never, locale: { language: o.language ?? "en", uses24h: o.uses24h ?? true } });

describe("weather-card", () => {
  it("shows the current weather, details and a 5 day forecast", async () => {
    const r = await setup({ name: "Home" });
    const t = r.text();
    expect(t).toContain("Home");
    expect(t).toContain("Partly cloudy");
    expect(t).toContain("18.4°C");
    expect(t).toContain("62 %");
    expect(t).toContain("SW 11 km/h");
    expect(t).toContain("1,016 hPa");
    const hm = (iso: string) => new Date(iso).toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit", hour12: false });
    expect(t).toContain(hm("2026-06-16T03:20:00+00:00"));
    expect(t).toContain(hm("2026-06-15T19:10:00+00:00"));
    expect(r.findAll("Icon").filter((i) => String(i.props.name).startsWith("mdi:weather-") && i.props.size === 28)).toHaveLength(5);
  });
  it("night icon when the sun is below the horizon", async () => {
    const r = await setup({}, { ents: ents({ condition: "sunny", sun: "below_horizon" }) });
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:weather-night")).toBe(true);
  });
  it("current, details and forecast can be hidden", async () => {
    const r = await setup({ current: false, details: false, forecast: false });
    expect(r.findAll("Icon")).toHaveLength(0);
    const d = await setup({ current: false, forecast: false });
    expect(d.text()).toContain("62 %");
    expect(d.text()).not.toContain("18.4");
  });
  it("hourly forecast, number_of_forecasts, hide_precipitation", async () => {
    const r = await setup({ hourly_forecast: true, number_of_forecasts: 3, details: false });
    expect(r.findAll("Icon").filter((i) => i.props.size === 28)).toHaveLength(3);
    expect(r.text()).toMatch(/\d\d:\d\d/);
    const all = await setup({ details: false, current: false });
    expect(all.text()).toContain("%");
    const h = await setup({ details: false, current: false, hide_precipitation: true });
    expect(h.text()).not.toContain("mm");
    const many = await setup({ number_of_forecasts: 7, details: false, current: false });
    expect(many.find("ScrollView")).toBeTruthy();
  });
  it("legacy forecast reads the attribute", async () => {
    const e = ents();
    const w = e["weather.home"] as { attributes: Record<string, unknown> };
    w.attributes = { ...w.attributes, forecast: [{ datetime: "2026-06-16T00:00:00+00:00", condition: "rainy", temperature: 12, templow: 6 }] };
    const r = await setup({ forecast_type: "legacy", details: false, current: false }, { ents: e });
    expect(r.text()).toContain("12°C");
    expect(r.text()).toContain("6°C");
  });
  it("tap opens more-info", async () => {
    const r = await setup();
    await r.press(r.find("Pressable"));
    expect(r.actions).toEqual([{ action: { action: "more-info" }, entity: "weather.home" }]);
  });
  it("missing, unknown and unavailable entities", async () => {
    expect((await setup({ entity: undefined as never })).text()).toContain("Please define");
    expect((await setup({ entity: "weather.nope" }, { ents: {} })).text()).toContain("weather.nope");
    const u = await setup({}, { ents: ents({ unavailable: true }) });
    expect(u.text()).not.toContain("18.4");
  });
  it("hungarian and 12 hour clock", async () => {
    const r = await setup({}, { language: "hu" });
    expect(r.text()).toContain("Részben felhős");
    const p = await setup({ details: true }, { uses24h: false });
    expect(p.text()).toMatch(/AM|PM/);
  });
});
