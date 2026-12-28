import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card, { formatEta } from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { env } from "./fixtures.ts";

const setup = (config: Record<string, unknown>, entities: Record<string, unknown> = env(), extra: Record<string, unknown> = {}) =>
  render(Card, { manifest, config: { type: "custom:transmission-card", ...config } as Record<string, JSONValue>, entities: entities as never, locale: { language: "en", uses24h: true }, ...extra });
const btn = (r: Awaited<ReturnType<typeof render>>, label: string) => r.find("Pressable", (b) => b.props.accessibilityLabel === label);

describe("transmission-card", () => {
  it("shows header, status, speeds and torrents sorted by name", async () => {
    const r = await setup({});
    const t = r.text();
    expect(t).toContain("Transmission");
    expect(t).toContain("1.50 MB/s");
    expect(t).toContain("0.25 MB/s");
    expect(t.indexOf("Archive")).toBeLessThan(t.indexOf("Debian"));
    expect(t).toContain("42%");
    expect(t).toContain("ETA: 1h 15m");
  });
  it("default_type, default_sort / order, limit and hide_seeding", async () => {
    const a = await setup({ default_type: "active", hide_seeding: true });
    expect(a.text()).not.toContain("Debian");
    expect(a.text()).toContain("Ubuntu");
    const s = await setup({ default_sort: "percent", default_order: "descending", hide_limit: false, default_limit: "5" });
    const t = s.text();
    expect(t.indexOf("Debian")).toBeLessThan(t.indexOf("Ubuntu"));
    const l = await setup({ default_sort: "id", hide_limit: false, default_limit: "5" });
    await l.pick(l.findAll("Picker").at(-1)!, "all");
    const one = await setup({ default_limit: "5" });
    expect(one.text()).toContain("Archive");
  });
  it("full mode shows ratio; hide_ratio and hide_eta", async () => {
    expect((await setup({ display_mode: "full" })).text()).toContain("Ratio: 2.50");
    const t = (await setup({ display_mode: "full", hide_ratio: true, hide_eta: true })).text();
    expect(t).not.toContain("Ratio");
    expect(t).not.toContain("ETA");
  });
  it("hide options and custom_colors", async () => {
    const t = (await setup({ hide_header: true, hide_status: true, hide_download_speed: true, hide_upload_speed: true, no_torrent_label: "" })).text();
    expect(t).not.toContain("MB/s");
    expect(t).not.toContain("Transmission");
    const r = await setup({ custom_colors: { downloading: "#00ff00" } });
    expect(r.findAll("Progress").some((p) => p.props.color === "#00ff00")).toBe(true);
    expect((await setup({ hide_torrent_list: true })).findAll("Progress")).toHaveLength(0);
  });
  it("turtle and start / stop toggle their switches", async () => {
    const r = await setup({});
    await r.press(btn(r, "Turtle mode"));
    await r.press(btn(r, "Start / stop all"));
    expect(r.calls.map((c) => `${c.domain}.${c.service}`)).toEqual(["switch.toggle", "switch.toggle"]);
    expect(r.calls.map((c) => (c.target as { entity_id: string }).entity_id)).toEqual(["switch.transmission_turtle_mode", "switch.transmission_switch"]);
    const h = await setup({ hide_turtle: true, hide_startstop: true });
    expect(h.findAll("Pressable").filter((p) => ["Turtle mode", "Start / stop all"].includes(String(p.props.accessibilityLabel)))).toHaveLength(0);
  });
  it("custom sensor_entity_id prefix, empty list, failed switch, no integration", async () => {
    expect((await setup({ sensor_entity_id: "nas_box" }, env("nas_box"))).text()).toContain("Ubuntu");
    expect((await setup({}, env("transmission", {}))).text()).toContain("No torrents");
    expect((await setup({ no_torrent_label: "Nothing" }, env("transmission", {}))).text()).toContain("Nothing");
    const f = await setup({}, env(), { serviceError: "EFAILED" });
    await f.press(btn(f, "Turtle mode"));
    expect(f.text()).toContain("The switch failed");
    expect((await setup({}, {})).text()).toContain("weren't found");
  });
  it("formats the ETA", () => {
    expect(formatEta(30)).toBe("30s");
    expect(formatEta(300)).toBe("5m");
    expect(formatEta(-1)).toBe("");
  });
});
