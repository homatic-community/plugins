import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Scheduler from "../src/index.tsx";
import { editBody, shiftBoundary, toggleDay, type Schedule } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };

const slot = (start: string, stop: string, service: string, entity_id: string, service_data: Record<string, JSONValue>, conditions: JSONValue[] = []) =>
  ({ start, stop, actions: [{ service, entity_id, service_data }], conditions, condition_type: conditions.length ? "and" : null, track_conditions: false });

const auto = [{ entity_id: "input_select.house_operation_mode", attribute: "state", value: "Auto", match_type: "is" }];
const base = { enabled: true, weekdays: ["daily"], repeat_type: "repeat", start_date: null, end_date: null, tags: [], next_entries: [], timestamps: [] };

function schedules(): Schedule[] {
  return [
    { ...base, schedule_id: "9bd0da", entity_id: "switch.schedule_9bd0da", name: "Háló schedule", timeslots: [
      slot("00:00:00", "06:00:00", "number.set_value", "number.halo_comfort", { value: 21.5 }),
      slot("06:00:00", "19:00:00", "number.set_value", "number.halo_comfort", { value: 22 }),
      slot("19:00:00", "00:00:00", "number.set_value", "number.halo_comfort", { value: 21.5 }),
    ] },
    { ...base, schedule_id: "f9dc3e", entity_id: "switch.schedule_dhw_circulation", name: "DHW Circulation schedule", enabled: false, timeslots: [
      slot("00:00:00", "07:00:00", "climate.set_preset_mode", "climate.dhw_circulation", { preset_mode: "away" }, auto),
      slot("07:00:00", "09:00:00", "climate.set_preset_mode", "climate.dhw_circulation", { preset_mode: "home" }, auto),
      slot("09:00:00", "00:00:00", "climate.set_preset_mode", "climate.dhw_circulation", { preset_mode: "away" }, auto),
    ] },
    { ...base, schedule_id: "0e7f12", entity_id: "switch.schedule_0e7f12", name: "DHW schedule", weekdays: ["mon", "tue", "wed", "thu", "fri"], start_date: "2026-12-01", timeslots: [
      slot("00:00:00", "07:00:00", "climate.set_temperature", "climate.hmv", { temperature: 42 }),
      slot("07:00:00", "00:00:00", "climate.set_temperature", "climate.hmv", { temperature: 47 }),
    ] },
  ] as unknown as Schedule[];
}

const entities = {
  "switch.schedule_9bd0da": { state: "on", attributes: { friendly_name: "Scheduler Háló schedule", icon: "mdi:calendar-clock" } },
  "switch.schedule_dhw_circulation": { state: "off", attributes: { friendly_name: "Scheduler DHW Circulation" } },
  "switch.schedule_0e7f12": { state: "on", attributes: {} },
  "number.halo_comfort": { state: "22", attributes: { friendly_name: "Háló Comfort", min: 7, max: 26, step: 0.5, unit_of_measurement: "°C" } },
  "climate.dhw_circulation": { state: "heat", attributes: { friendly_name: "Circulation", preset_modes: ["none", "away", "home", "activity"] } },
  "climate.hmv": { state: "heat", attributes: { friendly_name: "HMV", min_temp: 40, max_temp: 60, target_temp_step: 1, temperature_unit: "°C" } },
  "input_select.house_operation_mode": { state: "Auto", attributes: { options: ["Auto", "Away"] } },
};

const config = {
  type: "custom:scheduler-card", title: "",
  include: ["number.halo_comfort", "climate.dhw_circulation", "climate.hmv", "input_select.house_operation_mode"],
  sort_by: ["state", "title"], display_options: { primary_info: "default", secondary_info: ["days"] },
};

function scheduler(list = schedules()) {
  const edits: Record<string, JSONValue>[] = [];
  let fetches = 0;
  return {
    edits,
    get fetches() { return fetches; },
    list,
    ws: (m: Record<string, JSONValue>) => {
      if (m.type !== "scheduler") throw new Error("unknown");
      fetches++;
      return JSON.parse(JSON.stringify(list)) as JSONValue;
    },
    rest: (_method: string, path: string, body: Record<string, JSONValue>) => {
      if (path !== "scheduler/edit") throw new Error("unknown");
      edits.push(body);
      return { success: true };
    },
  };
}

const edits = (r: Awaited<ReturnType<typeof render>>) => r.findAll("Button").filter((b) => String(b.props.accessibilityLabel).startsWith("Edit: "));

const setup = (opts: { list?: Schedule[]; config?: Record<string, JSONValue>; language?: string } = {}) => {
  const s = scheduler(opts.list);
  return render(Scheduler, {
    manifest, config: opts.config ?? config, entities, locale: { language: opts.language ?? "en", uses24h: true },
    integrations: { scheduler: s },
  }).then((r) => ({ r, s }));
};

describe("scheduler card", () => {
  it("lists schedules, enabled first, then by title, with their days", async () => {
    const { r } = await setup();
    const text = r.text();
    expect(text.indexOf("DHW schedule")).toBeLessThan(text.indexOf("Háló schedule"));
    expect(text.indexOf("Háló schedule")).toBeLessThan(text.indexOf("DHW Circulation schedule"));
    expect(text).toContain("Every day");
    expect(text).toContain("Weekdays");
    expect(r.findAll("Toggle").map((t) => t.props.value)).toEqual([true, true, false]);
    expect(text).not.toContain("Schedules"); // title: ""
  });

  it("speaks Hungarian when the app does", async () => {
    const { r } = await setup({ language: "hu" });
    expect(r.text()).toContain("Minden nap");
    expect(r.text()).toContain("Hétköznap");
    expect(r.findAll("Button").some((b) => String(b.props.accessibilityLabel).startsWith("Szerkesztés: "))).toBe(true);
  });

  it("turns a schedule off through its switch", async () => {
    const { r } = await setup();
    await r.toggle(r.findAll("Toggle")[1]!, false);
    expect(r.calls).toEqual([{ domain: "switch", service: "turn_off", data: { entity_id: "switch.schedule_9bd0da" }, target: undefined }]);
  });

  it("edits a slot value and a boundary, and sends everything else back unchanged", async () => {
    const { r, s } = await setup();
    await r.press(edits(r)[1]!); // Háló
    expect(r.text()).toContain("00:00–06:00");
    expect(r.text()).toContain("21.5 °C");
    expect(r.find("Button", (b) => r.text(b) === "Save").props.disabled).toBe(true);
    await r.press(r.find("Button", (b) => b.props.accessibilityLabel === "Háló Comfort +"));
    expect(r.text()).toContain("22 °C");
    await r.press(r.find("Button", (b) => b.props.accessibilityLabel === "06:00 +15"));
    expect(r.text()).toContain("00:00–06:15");
    await r.press(r.getByText("Save"));
    expect(s.edits).toEqual([{
      schedule_id: "9bd0da", name: "Háló schedule", weekdays: ["daily"], repeat_type: "repeat", tags: [],
      timeslots: [
        { start: "00:00:00", stop: "06:15:00", actions: [{ service: "number.set_value", entity_id: "number.halo_comfort", service_data: { value: 22 } }] },
        { start: "06:15:00", stop: "19:00:00", actions: [{ service: "number.set_value", entity_id: "number.halo_comfort", service_data: { value: 22 } }] },
        { start: "19:00:00", stop: "00:00:00", actions: [{ service: "number.set_value", entity_id: "number.halo_comfort", service_data: { value: 21.5 } }] },
      ],
    }]);
    expect(r.text()).toContain("Háló schedule"); // back to the list
    expect(r.text()).not.toContain("Save");
  });

  it("cycles preset modes and keeps conditions and dates", async () => {
    const { r, s } = await setup();
    await r.press(edits(r)[2]!); // circulation (off → last)
    expect(r.text()).toContain("1 condition");
    await r.press(r.findAll("Button").filter((b) => b.props.accessibilityLabel === "Circulation +")[1]!);
    expect(r.text()).toContain("Activity");
    await r.press(r.getByText("Save"));
    const slots = s.edits[0]!.timeslots as Record<string, JSONValue>[];
    expect(slots[1]).toEqual({ start: "07:00:00", stop: "09:00:00", actions: [{ service: "climate.set_preset_mode", entity_id: "climate.dhw_circulation", service_data: { preset_mode: "activity" } }],
      conditions: [{ entity_id: "input_select.house_operation_mode", attribute: "state", value: "Auto", match_type: "is" }], condition_type: "and", track_conditions: false });

    const { r: r2, s: s2 } = await setup();
    await r2.press(edits(r2)[0]!); // DHW (weekdays, start_date)
    await r2.press(r2.getByText("Every day"));
    await r2.press(r2.getByText("Save"));
    expect(s2.edits[0]).toMatchObject({ schedule_id: "0e7f12", weekdays: ["daily"], start_date: "2026-12-01" });
    expect(s2.edits[0]).not.toHaveProperty("end_date");
  });

  it("clamps steps at the entity's limits and cancel discards", async () => {
    const list = schedules();
    (list[2]!.timeslots[1]!.actions[0]!.service_data as Record<string, number>).temperature = 60;
    const { r, s } = await setup({ list });
    await r.press(edits(r)[0]!);
    expect(r.findAll("Button").filter((b) => b.props.accessibilityLabel === "HMV +")[1]!.props.disabled).toBe(true);
    await r.press(r.findAll("Button").filter((b) => b.props.accessibilityLabel === "HMV −")[1]!);
    expect(r.text()).toContain("59 °C");
    await r.press(r.getByText("Cancel"));
    expect(s.edits).toEqual([]);
    expect(r.text()).toContain("DHW schedule");
  });

  it("shows a save error and stays in the editor", async () => {
    const s = scheduler();
    const r = await render(Scheduler, { manifest, config, entities, integrations: { scheduler: { ws: s.ws, rest: () => { throw new Error("boom"); } } } });
    await r.press(edits(r)[1]!);
    await r.press(r.find("Button", (b) => b.props.accessibilityLabel === "Háló Comfort +"));
    await r.press(r.getByText("Save"));
    expect(r.text()).toContain("Couldn't save (EFAILED)");
    expect(r.getByText("Save")).toBeTruthy();
  });

  it("refreshes on scheduler_updated and on a config change", async () => {
    const { r, s } = await setup();
    expect(s.fetches).toBe(1);
    s.list[0]!.name = "Hálószoba";
    await r.emit("scheduler", "scheduler_updated", {});
    expect(r.text()).toContain("Hálószoba");
    expect(s.fetches).toBe(2);
    r.unmount();
    await r.settle();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
  });

  it("honours exclude, tags, title and the header toggle", async () => {
    const list = schedules();
    list[0]!.tags = ["heating"];
    const { r } = await setup({ list, config: { ...config, title: "Fűtés", exclude: ["climate.hmv"], show_header_toggle: true } });
    expect(r.text()).toContain("Fűtés");
    expect(r.text()).not.toContain("DHW schedule");
    await r.toggle(r.findAll("Toggle")[0]!, true);
    expect(r.calls[0]).toEqual({ domain: "switch", service: "turn_on", data: { entity_id: ["switch.schedule_dhw_circulation"] }, target: undefined });
    const { r: r2 } = await setup({ list, config: { ...config, tags: "heating" } });
    expect(r2.findAll("Toggle")).toHaveLength(1);
  });

  it("shows the next change relative to now", async () => {
    const soon = new Date(Date.now() + 2 * 3600_000 + 60_000).toISOString();
    const list = schedules().slice(0, 1);
    list[0]!.next_entries = [1, 2, 0];
    list[0]!.timestamps = ["", soon, ""];
    const { r } = await setup({ list, config: { ...config, display_options: undefined as never } });
    expect(r.text()).toContain("22 °C from in 2 h");
  });

  it("explains a missing integration and an empty list", async () => {
    const r = await render(Scheduler, { manifest, config, entities });
    expect(r.text()).toContain("No access to the Scheduler integration.");
    const { r: r2 } = await setup({ list: [] });
    expect(r2.text()).toContain("No schedules for these entities.");
    const r3 = await render(Scheduler, { manifest, config, entities, integrations: { scheduler: { ws: () => { throw new Error("x"); } } } });
    expect(r3.text()).toContain("The Scheduler integration isn't available.");
  });
});

describe("model", () => {
  it("boundary shifts keep every slot at least 15 minutes", () => {
    const t = schedules()[0]!.timeslots;
    expect(shiftBoundary(t, 0, -360)).toBeNull();
    expect(shiftBoundary(t, 0, -345)![0]!.stop).toBe("00:15:00");
    expect(shiftBoundary(t, 1, 285)![2]!.start).toBe("23:45:00");
    expect(shiftBoundary(t, 1, 300)).toBeNull();
    expect(shiftBoundary(t, 2, 15)).toBeNull(); // no slot after the last
  });

  it("day chips", () => {
    expect(toggleDay(["daily"], "mon")).toEqual(["mon"]);
    expect(toggleDay(["workday"], "fri")).toEqual(["mon", "tue", "wed", "thu"]);
    expect(toggleDay(["mon"], "mon")).toEqual(["mon"]);
    expect(toggleDay(["mon", "tue", "wed", "thu", "fri", "sat"], "sun")).toEqual(["daily"]);
    expect(toggleDay(["mon"], "weekend")).toEqual(["weekend"]);
  });

  it("edit body drops empty conditions, null stops and null dates", () => {
    const s = schedules()[0]!;
    s.timeslots[0]!.stop = null;
    const b = editBody(s);
    expect((b.timeslots as Record<string, JSONValue>[])[0]).toEqual({ start: "00:00:00", actions: [{ service: "number.set_value", entity_id: "number.halo_comfort", service_data: { value: 21.5 } }] });
    expect(b).not.toHaveProperty("start_date");
  });
});
