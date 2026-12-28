import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { env } from "./fixtures.ts";

const setup = (config: Record<string, unknown>, entities: Record<string, unknown> = env(), extra: Record<string, unknown> = {}) =>
  render(Card, { manifest, config: { type: "custom:bkk-stop-card", entity: "sensor.bkk7u", ...config } as Record<string, JSONValue>, entities: entities as never, locale: { language: "en", uses24h: true }, ...extra });

describe("bkk-stop-card", () => {
  it("shows the stop and the departures with minutes", async () => {
    const t = (await setup({})).text();
    expect(t).toContain("Móricz Zsigmond körtér");
    expect(t).toContain("to Széll Kálmán tér");
    expect(t).toContain("in 3 mins");
    expect(t).not.toContain("at 12:03");
  });
  it("hide_in_mins, hide_at_time and hide_predicted_at_time", async () => {
    const t = (await setup({ hide_in_mins: true, hide_at_time: false })).text();
    expect(t).not.toContain("mins");
    expect(t).toContain("at 12:03");
    const e = (await setup({ hide_in_mins: true, hide_predicted_at_time: false })).text();
    expect(e).toContain("at 12:05 (est.)");
    expect(e).toContain("at 12:07");
  });
  it("max_items and name", async () => {
    const r = await setup({ max_items: 2, name: "Home stop" });
    expect(r.text()).toContain("Home stop");
    expect(r.text()).toContain("47");
    expect(r.text()).not.toContain("914A");
  });
  it("Budapest GO layout: badge and minutes", async () => {
    const r = await setup({ layout_bpgo: true });
    expect(r.text()).toContain("3'");
    expect(r.text()).toContain("914A");
    expect(r.text()).not.toContain("in 3 mins");
  });
  it("refresh calls bkk_stop.refresh on the sensor", async () => {
    const r = await setup({});
    await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "Refresh"));
    expect(r.calls).toHaveLength(1);
    expect(r.calls[0]).toMatchObject({ domain: "bkk_stop", service: "refresh", target: { entity_id: "sensor.bkk7u" } });
  });
  it("refresh failure, empty list, missing and unavailable sensor", async () => {
    const f = await setup({}, env(), { serviceError: "EFAILED" });
    await f.press(f.find("Pressable", (p) => p.props.accessibilityLabel === "Refresh"));
    expect(f.text()).toContain("Refresh failed");
    expect((await setup({}, env([]))).text()).toContain("No upcoming departures");
    expect((await setup({ entity: undefined })).text()).toContain("Set the bkk_stop sensor");
    expect((await setup({}, { "sensor.bkk7u": "unavailable" })).text()).toContain("Not found");
  });
});
