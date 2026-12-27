import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { movement, occupancy, polygon, rangeOf } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { card, fp1e, fp1eCfg, ld2410, ld2450, ld2450Cfg, mr60 } from "./fixtures.ts";

const setup = (config: Record<string, unknown>, entities: Record<string, unknown>, language = "en") =>
  render(Card, { manifest, config: { ...card, ...config } as Record<string, JSONValue>, entities: entities as never, locale: { language, uses24h: true } });
const e = (entity_id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id, state, attributes, last_changed: "", last_updated: "" });

describe("model", () => {
  it("reads occupancy and movement words", () => {
    expect(occupancy(e("binary_sensor.x", "on"))).toBe("occupied");
    expect(occupancy(e("sensor.x", "none"))).toBe("clear");
    expect(occupancy(e("sensor.x", "2"))).toBe("occupied");
    expect(occupancy(e("sensor.x", "unavailable"))).toBe("offline");
    expect(movement(e("sensor.x", "no_movement"))).toBe("still");
    expect(movement(e("sensor.x", "large"))).toBe("moving");
    expect(movement(e("binary_sensor.still_target", "on"))).toBe("still");
  });
  it("ranges from gates and polygons in mm", () => {
    expect(rangeOf(e("number.x_max_move_distance_gate", "6"), undefined, undefined)).toBe(4.5);
    expect(rangeOf(e("number.x", "450", { unit_of_measurement: "cm" }), undefined, undefined)).toBe(4.5);
    expect(rangeOf(e("number.x", "unavailable"), 8, undefined)).toBe(8);
    expect(polygon("0:1000;500:-200")).toEqual([[0, 1], [0.5, -0.2]]);
  });
});

describe("ha-presence-sensor-card", () => {
  it("occupied and moving: fan, silhouette, lines", async () => {
    const r = await setup(fp1eCfg, fp1e());
    const t = r.text();
    expect(t).toContain("Living room presence");
    expect(t).toContain("Moving");
    expect(t).toContain("1h 23m");
    expect(t).toContain("2.40 m");
    expect(t).toContain("182 lx");
    expect(t).toContain("14%");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:walk")).toBe(true);
    expect(r.findAll("Icon").find((i) => i.props.name === "mdi:battery-alert")).toBeTruthy();
  });
  it("still, clear, offline and Hungarian", async () => {
    expect((await setup(fp1eCfg, fp1e("on", "static"))).text()).toContain("Still");
    const clear = await setup(fp1eCfg, fp1e("off"), "hu");
    expect(clear.text()).toContain("Üres");
    expect(clear.text()).not.toContain("Távolság");
    expect((await setup(fp1eCfg, fp1e("unavailable"))).text()).toContain("Offline");
  });
  it("gate range, cm distances, people count, heart and breath", async () => {
    const r = await setup({ entity: "binary_sensor.office_radar_target", movement_entity: "binary_sensor.office_radar_moving_target", distance_entity: "sensor.office_radar_detection_distance", range_entity: "number.office_radar_max_move_distance_gate", distance_unit: "cm" }, ld2410());
    expect(r.text()).toContain("180 cm");
    expect(r.text()).toContain("450 cm");
    expect(r.text()).toContain("Still");
    const b = await setup({ entity: "binary_sensor.bedroom_has_target", heart_rate_entity: "sensor.bedroom_heart_rate", breath_rate_entity: "sensor.bedroom_breath_rate", target_count_entity: "sensor.bedroom_num_targets" }, mr60());
    expect(b.text()).toContain("62 bpm");
    expect(b.text()).toContain("People");
    expect(b.findAll("Icon").filter((i) => i.props.name === "mdi:walk")).toHaveLength(2);
  });
  it("plan view: targets, zones, room walls", async () => {
    const r = await setup(ld2450Cfg, ld2450());
    expect(r.text()).toContain("Target 1");
    expect(r.text()).toContain("-0.80 m · 2.10 m · 0.40 m/s");
    expect(r.findAll("Path").length).toBeGreaterThanOrEqual(9);
    const noTargets = await setup({ ...ld2450Cfg, show_targets: false }, ld2450());
    expect(noTargets.text()).not.toContain("Target 1");
  });
  it("compact modes, extra entities, tap action, missing entity", async () => {
    const hide = await setup({ ...fp1eCfg, compact: true }, fp1e());
    expect(hide.findAll("ZStack")).toHaveLength(0);
    expect((await setup({ ...fp1eCfg, compact: "side" }, fp1e())).find("ZStack").props.width).toBe(96);
    const x = await setup({ ...fp1eCfg, entities: [{ entity: "sensor.living_room_temperature", name: "Room", icon: "mdi:sofa" }] }, fp1e());
    expect(x.text()).toContain("Room");
    await x.press(x.findAll("Pressable")[0]!);
    expect(x.actions[0]).toEqual({ action: { action: "more-info" }, entity: "binary_sensor.living_room_presence" });
    expect((await setup({}, {})).text()).toContain("entity");
  });
});
