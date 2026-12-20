import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { severity, tone, circleIcon, daemonMessage, uptime } from "../src/model.ts";
import { NOW, config, entities, unavailable } from "./fixtures.ts";

const setup = (o: { config?: Record<string, JSONValue>; ents?: ReturnType<typeof entities>; language?: string } = {}) =>
  render(Card, { manifest, config: o.config ?? config, entities: o.ents ?? entities(), now: NOW, locale: { language: o.language ?? "en", uses24h: true } });
const colorOf = (r: Awaited<ReturnType<typeof setup>>, text: string) => r.findAll("Text").find((t) => r.text(t) === text)?.props.color;

describe("rpi-monitor-card", () => {
  it("full card: title, nine rows with units", async () => {
    const r = await setup();
    const t = r.text();
    expect(t).toContain("RPi monitor pip2iotgw.home");
    for (const x of ["Storage Use", "18 %", "32 GB", "Memory Use", "27.2 C", "9h:41m", "bullseye v5.15.84-v8+", "RPi 4 Model B r1.5", "Ether, WiFi, Bluetooth"]) expect(t).toContain(x);
    expect(r.findAll("Icon").map((i) => i.props.name)).toEqual(expect.arrayContaining(["mdi:circle-slice-2", "mdi:sd", "mdi:memory", "mdi:thermometer", "mdi:linux", "mdi:raspberry-pi"]));
  });
  it("glance card: six columns with units", async () => {
    const r = await setup({ config: { ...config, card_style: "glance" } });
    const t = r.text();
    expect(t).not.toContain("Storage Use");
    for (const x of ["18", "32", "GB", "% Mem", "27.2", "C", "UpTime", "Upd"]) expect(t).toContain(x);
    expect(r.findAll("Icon")).toHaveLength(6);
  });
  it("name, name_prefix and show_title", async () => {
    expect((await setup({ config: { ...config, name: "Gateway" } })).text()).toContain("Gateway");
    expect((await setup({ config: { ...config, name_prefix: "Pi" } })).text()).toContain("Pi pip2iotgw.home");
    expect((await setup({ config: { ...config, show_title: false } })).text()).not.toContain("pip2iotgw.home");
  });
  it("temp_scale f converts the temperature", async () => {
    const r = await setup({ config: { ...config, temp_scale: "F" } });
    expect(r.text()).toContain("81.0 F");
    const g = await setup({ config: { ...config, temp_scale: "f", card_style: "glance" } });
    expect(g.text()).toContain("81.0");
  });
  it("missing temperature shows n/a", async () => {
    const r = await setup({ ents: entities({ attributes: { temperature_c: "" } }) });
    expect(r.text()).toContain("n/a");
  });
  it("default severity colours: storage, temperature, memory", async () => {
    const r = await setup({ ents: entities({ attributes: { fs_used_prcnt: 70, temperature_c: 85, mem_used_prcnt: 80 } }) });
    expect(colorOf(r, "70 %")).toBe("warning");
    expect(colorOf(r, "85.0 C") ?? colorOf(r, "85 C")).toBe("error");
    expect(colorOf(r, "80 %")).toBe("error");
    expect(colorOf(await setup(), "18 %")).toBe("primary");
  });
  it("fs_severity, temp_severity, memory_severity override the defaults (colour names, hex)", async () => {
    const r = await setup({ config: { ...config,
      fs_severity: [{ color: "Green", from: 0, to: 25 }, { color: "Orange", from: 26, to: 50 }],
      temp_severity: [{ color: "#ff0000", from: 0, to: 30 }],
      memory_severity: [{ color: "red", from: 0, to: 10 }] } });
    expect(colorOf(r, "18 %")).toBe("success");
    expect(colorOf(r, "27.2 C")).toBe("#ff0000");
    expect(severity(30, [{ from: 0, to: 25, color: "red" }], [])).toBeUndefined();
    expect(tone("default")).toBeUndefined();
  });
  it("fs_used_prcnt falls back to fs_free_prcnt; memory is computed from size and free", async () => {
    const r = await setup({ ents: entities({ attributes: { fs_used_prcnt: "", fs_free_prcnt: 40, mem_used_prcnt: "", memory: { size_mb: "1000", free_mb: "250" } as never } }) });
    expect(r.text()).toContain("40 %");
    expect(r.text()).toContain("75 %");
  });
  it("health indicators: os release, update count, daemon, report age", async () => {
    const r = await setup({ ents: entities({ attributes: { ux_release: "jessie", reporter: "ISP-RPi-mqtt-daemon v1.6.1", ux_updates: 30 } }) });
    expect(colorOf(r, "jessie")).toBe("error");
    expect(r.text()).toContain("upd(30)");
    expect(colorOf(r, "upd(30)")).toBe("warning");
    expect(r.text()).toContain("v1.6.1 ---> v1.8.3");
    expect(colorOf(r, "v1.6.1 ---> v1.8.3")).toBe("warning");
    expect(r.text()).toContain("2 mins ago");
    const old = await setup({ ents: entities({ state: "2026-12-20T08:00:00+00:00", attributes: { reporter: "ISP-RPi-mqtt-daemon v1.2.0" } }) });
    expect(old.text()).toContain("4 hours ago");
    expect(colorOf(old, "4 hours ago")).toBe("error");
    expect(colorOf(old, "v1.2.0 ---> v1.8.3")).toBe("error");
  });
  it("age wording", async () => {
    expect((await setup({ ents: entities({ state: "2026-12-20T12:00:00+00:00" }) })).text()).toContain("just now");
    expect((await setup({ ents: entities({ state: "2026-12-18T12:00:00+00:00" }) })).text()).toContain("2 days ago");
  });
  it("os_age and os_update_severity overrides", async () => {
    const r = await setup({ config: { ...config, os_age: [{ os: "bullseye", color: "orange" }], os_update_severity: [{ from: 0, to: 20, color: "red" }] } });
    expect(colorOf(r, "bullseye")).toBe("warning");
    expect(colorOf(r, "upd(12)")).toBe("error");
  });
  it("show_os_age, show_update_age, show_daemon_upd, show_os_upd_count hide indicators", async () => {
    const r = await setup({ config: { ...config, show_os_age: false, show_update_age: false, show_daemon_upd: false, show_os_upd_count: false } });
    expect(r.text()).not.toContain("upd(");
    expect(r.text()).not.toContain("ago");
    expect(r.findAll("Text").some((t) => r.text(t) === "bullseye")).toBe(false);
  });
  it("no daemon info shows a hint; no updates hides the count", async () => {
    const r = await setup({ ents: entities({ attributes: { reporter: "", reporter_releases: "NOT-LOADED", ux_updates: 0 } }) });
    expect(r.text()).toContain("v?.?.? {no info avail.}");
    expect(r.text()).not.toContain("upd(");
  });
  it("tap opens more-info on the sensor; hold and double tap run their actions", async () => {
    const r = await setup({ config: { ...config, hold_action: { action: "perform-action", perform_action: "button.press", target: { entity_id: "sensor.rpi_monitor_pip2iotgw" } }, double_tap_action: { action: "more-info" } } });
    await r.press(r.find("Pressable"));
    expect(r.actions).toEqual([{ action: expect.objectContaining({ action: "more-info" }), entity: "sensor.rpi_monitor_pip2iotgw" }]);
    await r.doubleTap(r.find("Pressable"));
    expect(r.actions).toHaveLength(2);
    expect(r.find("Pressable").props.onLongPress).toBeDefined();
  });
  it("tap_action none does nothing; plain card has no hold or double tap", async () => {
    const r = await setup({ config: { ...config, tap_action: { action: "none" } } });
    await r.press(r.find("Pressable"));
    expect(r.actions).toEqual([]);
    expect(r.find("Pressable").props.onLongPress).toBeUndefined();
  });
  it("helpers", () => {
    expect(circleIcon(100)).toBe("mdi:circle-slice-8");
    expect(circleIcon(0)).toBe("mdi:circle-outline");
    expect(daemonMessage("v1.8.3", ["v1.8.3"])).toBe("");
    expect(uptime("3 days, 4:05")).toBe("3 days, 4h:05m");
  });
  it("speaks Hungarian", async () => {
    const r = await setup({ language: "hu" });
    expect(r.text()).toContain("Memória használat");
    expect(r.text()).toContain("perce");
  });
  it("errors: missing entity, bad style, bad scale, unknown entity, unavailable", async () => {
    expect((await setup({ config: { type: "custom:rpi-monitor-card" } })).text()).toContain("associate an entity");
    expect((await setup({ config: { ...config, card_style: "tiny" } })).text()).toContain("Illegal card_style");
    expect((await setup({ config: { ...config, temp_scale: "k" } })).text()).toContain("Illegal temp_scale");
    expect((await setup({ config: { ...config, entity: "sensor.none" } })).text()).toContain("not found");
    expect((await setup({ ents: unavailable() })).text()).toContain("Entity Unavailable");
    expect((await setup({ ents: entities({ state: "unknown" }) })).text()).toContain("Entity Unavailable");
  });
});
