import { describe, expect, it } from "vitest";
import { render, renderStory } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { footer, format, columnsOf, parseSort, substitute, select } from "../src/model.ts";
import stories from "../stories.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { areas, card, entities, floors } from "./fixtures.ts";

type Cfg = Record<string, JSONValue>;
const NOW = Date.parse("2026-06-15T12:00:00.000Z");
const setup = async (c: Cfg, o: { ents?: Record<string, unknown>; serviceError?: "EFAILED" } = {}) => {
  const r = await render(Card, { manifest, config: c, entities: (o.ents ?? entities()) as never, areas: areas as never, floors: floors as never, now: NOW, serviceError: o.serviceError, locale: { language: "en", uses24h: true } });
  await r.settle();
  return r;
};
const t = async (c: Cfg, o = {}) => (await setup(c, o)).text();
const names = (r: Awaited<ReturnType<typeof setup>>) => r.findAll("Text").map((n) => r.text(n)).filter((x) => /energy$/.test(x));
const press = async (r: Awaited<ReturnType<typeof setup>>, label: string) => { await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === label)); await r.settle(); };

describe("flex-table-card", () => {
  it("selects entities by include / exclude regular expression and lists columns with prefix and suffix", async () => {
    const r = await setup(card);
    expect(r.text()).toContain("Energy");
    expect(names(r)).toEqual(expect.arrayContaining(["Pump energy", "Oven energy", "Fridge energy"]));
    expect(r.text()).toContain("120 W");
    expect(names(await setup({ ...card, entities: { include: "sensor\\..*_energy", exclude: "oven" } }))).not.toContain("Oven energy");
  });

  it("explicit entity lists, static_data and column selectors (name, object_id, attributes with dots, area, floor, platform, multi)", async () => {
    const lst = await setup({ ...card, entities: ["sensor.pump_energy", "light.desk"], columns: [{ data: "object_id" }, { data: "history.last.day", name: "Day" }, { data: "area" }, { data: "floor" }, { data: "platform" }, { data: "name,state", multi_delimiter: " / " }] });
    const x = lst.text();
    expect(x).toContain("pump_energy");
    expect(x).toContain("3");
    expect(x).toContain("Office");
    expect(x).toContain("Upstairs");
    expect(x).toContain("sensor");
    expect(x).toContain("Pump energy / 12.5");
    const st = await setup({ type: "custom:flex-table-card", entities: [], static_data: { rows: [{ a: 1, b: "x" }, { a: 2, b: "y" }] }, columns: [{ data: "a", name: "A" }, { data: "b", name: "B" }] });
    expect(st.text()).toContain("x");
    expect(st.text()).toContain("2");
    expect(select(entities()["sensor.pump_energy"] as never, "_state", { area: () => undefined, floor: () => undefined })).toBeUndefined();
  });

  it("expands list attributes into rows and shows an alert icon for missing data; strict hides incomplete rows", async () => {
    const l = await setup({ ...card, entities: ["sensor.pump_energy", "sensor.oven_energy"], columns: [{ name: "Name", data: "name" }, { name: "Tag", data: "tags" }] });
    expect(l.text().match(/Pump energy/g)).toHaveLength(2);
    const miss = await setup({ ...card, columns: [{ name: "Name", data: "name" }, { name: "Node", data: "node_id" }, { name: "Power", data: "power_consumption" }] });
    expect(miss.findAll("Icon").some((i) => i.props.name === "mdi:alert-circle-outline")).toBe(true);
    const strict = await setup({ ...card, strict: true, columns: [{ name: "Name", data: "name" }, { name: "Power", data: "power_consumption" }] });
    expect(names(strict)).not.toContain("Fridge energy");
  });

  it("sorting: sort_by with +/-, header taps, disable_header_sort, hidden columns, sort_unmodified", async () => {
    const order = (r: Awaited<ReturnType<typeof setup>>) => names(r);
    const base = { ...card, columns: [{ name: "Name", data: "name", id: "n" }, { name: "Power", data: "power_consumption", id: "p" }, { data: "state", id: "e", hidden: true, name: "Energy" }] };
    expect(order(await setup({ ...base, sort_by: "p-" }))[0]).toBe("Oven energy");
    expect(order(await setup({ ...base, sort_by: "p+" }))[0]).toBe("Fridge energy");
    expect(order(await setup({ ...base, sort_by: "n" }))[0]).toBe("Fridge energy");
    expect(order(await setup({ ...base, sort_by: "e-" }))[0]).toBe("Oven energy");
    const r = await setup(base);
    await press(r, "sort Power");
    expect(order(r)[0]).toBe("Fridge energy");
    await press(r, "sort Power");
    expect(order(r)[0]).toBe("Oven energy");
    expect((await setup({ ...base, disable_header_sort: true })).findAll("Pressable").some((p) => String(p.props.accessibilityLabel).startsWith("sort"))).toBe(false);
    expect((await setup(base)).text()).not.toContain("30.25");
    const un = await setup({ ...base, columns: [{ name: "Name", data: "name", id: "n" }, { data: "power_consumption", id: "p", suffix: "W", fmt: "duration", sort_unmodified: true }], sort_by: "p-" });
    expect(order(un)[0]).toBe("Oven energy");
    expect(parseSort("a-")).toEqual({ key: "a", dir: -1 });
    expect(columnsOf([{ data: "x" }])[0].name).toBe("x");
  });

  it("max_rows, search, max_height, freeze_row, title and card width options", async () => {
    expect(names(await setup({ ...card, max_rows: 1 }))).toHaveLength(1);
    const r = await setup({ ...card, enable_search: true });
    await r.type(r.find("TextField"), "oven");
    await r.settle();
    expect(names(r)).toEqual(["Oven energy"]);
    expect((await setup({ ...card, max_height: "200px" })).find("ScrollView").props.maxHeight).toBe(200);
    expect((await setup({ ...card, freeze_row: 1 })).findAll("ScrollView")).toHaveLength(1);
    expect(await t({ ...card, selectable: true, css: { "table+": "color: red" } })).toContain("Pump energy");
  });

  it("auto_format adds units; no_auto_format and fmt formatters", async () => {
    const c = { ...card, columns: [{ name: "State", data: "state" }] };
    expect(await t(c)).not.toContain("kWh");
    expect(await t({ ...c, auto_format: true })).toContain("12.5 kWh");
    expect(await t({ ...c, auto_format: true, columns: [{ name: "State", data: "state", no_auto_format: true }] })).not.toContain("kWh");
    const f = (fmt: string, data = "state", ents = ["sensor.updated"]) => t({ ...card, entities: ents, columns: [{ name: "X", data, fmt }] });
    expect(await f("hours_passed")).toContain("7");
    expect(await f("hours_mins_passed")).toContain("7 hours 0 minutes");
    expect(await f("time_passed")).toContain("7 hours");
    expect(await f("full_datetime")).toContain("1781499600000");
    expect(await f("number", "state", ["sensor.pump_energy"])).toContain("12.5");
    expect(await f("duration", "seconds")).toContain("1:02:05");
    expect(await f("duration_h", "seconds")).toContain("1:02:05");
    expect((await setup({ ...card, entities: ["sensor.fridge_energy_2"], columns: [{ name: "I", data: "icon", fmt: "icon" }] })).findAll("Icon").some((i) => i.props.name === "mdi:fridge")).toBe(true);
    expect(format("device_connections", [["mac", "aa"]], NOW)).toBe("MAC: aa");
    expect(format("device_connections_bt", [["bluetooth", "bb"], ["mac", "cc"]], NOW)).toBe("bb");
    expect(format("device_connections_mac", [["mac", "cc"]], NOW)).toBe("cc");
    expect(format("device_identifiers", [["waqi", "76"]], NOW)).toBe("waqi: 76");
    expect(format("time_passed", new Date(NOW + 3_600_000).toISOString(), NOW)).toBe("-1 hour");
  });

  it("footer: sum, average, count, max, min, text", async () => {
    const c = { ...card, display_footer: true, columns: [{ name: "Name", data: "name", footer_type: "text", footer_text: "Total" }, { name: "Power", data: "power_consumption", footer_type: "sum" }, { name: "Energy", data: "state", footer_type: "average" }, { name: "N", data: "node_id", footer_type: "count" }, { name: "Max", data: "state", footer_type: "max" }, { name: "Min", data: "state", footer_type: "min" }] };
    const r = await setup(c);
    expect(r.text()).toContain("Total");
    expect(r.text()).toContain("2520");
    expect(r.text()).toContain("16.92");
    expect(r.text()).toContain("30.25");
    expect(r.text()).toContain("8");
    expect(footer(columnsOf(c.columns)[3], [], 3)).toBe("0");
  });

  it("clickable rows and column actions with cell references", async () => {
    const r = await setup({ ...card, clickable: true });
    await press(r, "Pump energy");
    expect(r.actions[0]).toMatchObject({ action: { action: "more-info" }, entity: "sensor.pump_energy" });
    const a = await setup({ ...card, columns: [{ name: "Name", data: "name", tap_action: { action: "navigate", navigation_path: "/lovelace/cell[1]" }, hold_action: { action: "more-info" } }, { name: "Node", data: "node_id" }], sort_by: "Name" });
    await a.press(a.findAll("Pressable").find((p) => String(p.props.accessibilityLabel).startsWith("cell"))!);
    await a.settle();
    expect(a.actions[0].action.navigation_path).toBe("/lovelace/n3");
    expect(substitute({ p: "x/col[1]/cell[0]" }, { cells: ["a", "b"], raw: ["A", "B"], src: { id: "x" }, ok: [] }, [1, 0])).toEqual({ p: "x/B/B" });
    const fail = await setup({ ...card, columns: [{ name: "N", data: "name", tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.desk" } } }] }, { serviceError: "EFAILED" });
    await fail.press(fail.findAll("Pressable").find((p) => String(p.props.accessibilityLabel).startsWith("cell"))!);
    await fail.settle();
    expect(fail.text()).toContain("!");
  });

  it("unsupported: action data sources and modify show a note or are ignored", async () => {
    expect(await t({ ...card, action: "weather.get_forecasts", action_data: { type: "daily" } })).toContain("`action` data sources aren't supported");
    expect(await t({ ...card, columns: [{ name: "Name", data: "name", modify: "x.toUpperCase()" }] })).toContain("Pump energy");
  });

  it("errors: no columns, nothing matches, unreadable entities", async () => {
    expect(await t({ type: "custom:flex-table-card", entities: [] })).toContain("No columns configured");
    expect(await t({ ...card, strict: true, columns: [{ name: "X", data: "nope" }] })).toContain("No data");
    expect(await t(card, { ents: {} })).toContain("Nothing readable matches");
    expect(await t({ ...card, entities: { include: "(" } })).toContain("Nothing readable");
  });

  it("a toggle action toggles any readable entity through homeassistant.toggle", async () => {
    const r = await setup({ ...card, columns: [{ name: "N", data: "name", tap_action: { action: "toggle", entity: "light.desk" } }] });
    await r.press(r.findAll("Pressable").find((p) => String(p.props.accessibilityLabel).startsWith("cell"))!);
    await r.settle();
    expect(manifest.permissions.services).toContain("homeassistant.toggle");
    expect(r.calls[0]).toMatchObject({ service: "toggle", target: { entity_id: "light.desk" } });
  });

  for (const s of stories) it(`story: ${s.name}`, async () => { await renderStory(Card, s, { manifest }); });
});
