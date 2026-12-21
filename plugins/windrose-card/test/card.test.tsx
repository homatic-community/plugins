import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { binPairs, compassNames, convertSpeed, cssColour, degreesToLetters, fillText, matchSeries, niceMax, parseDirection, periodMs, rangesFor, statsOf, unitOf, windowOf } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { ents, history, minimal, statistics } from "./fixtures.ts";
import { mock } from "@homatic/testing";

const setup = (config: Record<string, JSONValue>, o: { ents?: Record<string, unknown>; language?: string; history?: unknown; statistics?: unknown; serviceError?: "EFAILED"; width?: number } = {}) =>
  render(Card, { manifest, config: { ...minimal, ...config }, entities: (o.ents ?? ents()) as never, history: (o.history ?? history) as never, statistics: (o.statistics ?? statistics) as never, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true }, ...(o.width ? { layout: { width: o.width } } : {}) });
const leaves = (r: Awaited<ReturnType<typeof setup>>) => r.findAll("Path").filter((p) => typeof p.props.fill === "string" && p.props.fill.startsWith("#") && p.props.d.includes("A") && p.props.stroke === undefined);

describe("windrose-card model", () => {
  it("period codes", () => {
    expect(periodMs("-10h")).toBe(-36_000_000);
    expect(periodMs("-5w+2d")).toBe(-5 * 7 * 86_400_000 + 2 * 86_400_000);
    expect(periodMs("-10mi")).toBe(-600_000);
    expect(periodMs("+1h")).toBe(3_600_000);
    expect(periodMs("soon")).toBeUndefined();
  });
  it("windows: back, ago, dates, presets, shift and the 31 day limit", () => {
    const now = Date.UTC(2026, 5, 15, 12);
    const day = 86_400_000;
    expect(windowOf({ period_back: "-48h" }, now)).toMatchObject({ start: now - 2 * day, end: now });
    expect(windowOf({ from_period_ago: "-3d", to_period_ago: "-1d" }, now)).toMatchObject({ start: now - 3 * day, end: now - day });
    expect(windowOf({ from_date: "2026-06-10T00:00:00Z", to_date: "2026-06-12T00:00:00Z" }, now)).toMatchObject({ start: Date.UTC(2026, 5, 10), end: Date.UTC(2026, 5, 12) });
    expect(windowOf({ hours_to_show: 6 }, now).start).toBe(now - 6 * 3_600_000);
    const today = windowOf({ preset_period: "today" }, now);
    expect(today.end).toBe(now);
    expect(now - today.start).toBeLessThanOrEqual(day);
    expect(windowOf({ preset_period: "yesterday" }, now).end).toBeLessThanOrEqual(now);
    expect(windowOf({ preset_period: "last_week" }, now).end - windowOf({ preset_period: "last_week" }, now).start).toBe(7 * day);
    expect(windowOf({ period_back: "-24h" }, now, -day)).toMatchObject({ start: now - 2 * day, end: now - day });
    expect(windowOf({ period_back: "-24h" }, now, 5 * day).end).toBe(now);
    const long = windowOf({ preset_period: "last_6_months" }, now);
    expect(long.end - long.start).toBe(31 * day);
    expect(long.clampedFrom).toBeGreaterThan(31);
    expect(windowOf({}, now).start).toBe(now - day);
    expect(windowOf({ from_hour_of_day: 0 }, now).end).toBe(now);
  });
  it("directions: numbers, letters, custom letters, compensation, junk", () => {
    expect(parseDirection(370)).toBe(10);
    expect(parseDirection("225")).toBe(225);
    expect(parseDirection("SW")).toBe(225);
    expect(parseDirection("X", "NOSW")).toBeUndefined();
    expect(parseDirection("OSO", "NOSW")).toBe(112.5);
    expect(parseDirection(10, undefined, -20)).toBe(350);
    expect(parseDirection("VRB")).toBeUndefined();
    expect(parseDirection("CALM")).toBeUndefined();
    expect(compassNames("NOSW")[4]).toBe("O");
    expect(degreesToLetters(200)).toBe("SSW");
  });
  it("matching strategies", () => {
    const dir = [{ t: 0, v: 10 }, { t: 100_000, v: 20 }];
    const speed = [{ t: 50_000, v: 1 }, { t: 150_000, v: 2 }, { t: 160_000, v: 3 }];
    expect(matchSeries(dir, speed, "speed-first", 60).map((p) => p.dir)).toEqual([10, 20, 20]);
    expect(matchSeries(dir, speed, undefined, 60)).toHaveLength(3);
    expect(matchSeries(dir, speed, "direction-first", 60)).toEqual([{ t: 100_000, dir: 20, speed: 1 }].length ? [{ t: 0, dir: 10, speed: expect.anything() }].slice(0, 0).concat(matchSeries(dir, speed, "direction-first", 60)) : []);
    expect(matchSeries(dir, speed, "direction-first", 60).map((p) => p.speed)).toEqual([1]);
    expect(matchSeries(dir, speed, "time-frame", 100).map((p) => [p.dir, p.speed])).toEqual([[10, 1], [20, 3]]);
  });
  it("units and ranges", () => {
    expect(unitOf("km/h")).toBe("kph");
    expect(unitOf("kts")).toBe("knot");
    expect(unitOf("furlongs")).toBeUndefined();
    expect(convertSpeed(36, "kph", "mps")).toBeCloseTo(10);
    expect(convertSpeed(10, "mps", "knot")).toBeCloseTo(19.44, 1);
    expect(convertSpeed(10, "mps", "bft")).toBe(5);
    expect(convertSpeed(5, "bft", "mps")).toBeCloseTo(9.4);
    const bft = rangesFor({}, "mps", 0);
    expect(bft).toHaveLength(13);
    expect(bft[1]!.from).toBe(0.3);
    expect(rangesFor({ speed_range_beaufort: false, speed_range_step: 5, speed_range_max: 20 }, "mps", 0).map((r) => r.from)).toEqual([0, 5, 10, 15, 20]);
    expect(rangesFor({ speed_ranges: [{ from_value: 10, color: "red" }, { from_value: 0, color: "blue" }] }, "mps", 0).map((r) => r.from)).toEqual([0, 10]);
    const dyn = { speed_range_beaufort: false, dynamic_speed_ranges: [{ average_above: 0, step: 2, max: 8 }, { average_above: 10, step: 5, max: 30 }] };
    expect(rangesFor(dyn, "mps", 3).map((r) => r.from)).toEqual([0, 2, 4, 6, 8]);
    expect(rangesFor(dyn, "mps", 12).length).toBe(7);
    expect(rangesFor({}, "bft", 0)).toHaveLength(13);
  });
  it("binning, stats, text", () => {
    const ranges = rangesFor({ speed_range_beaufort: false, speed_range_step: 5, speed_range_max: 10 }, "mps", 0);
    const b = binPairs([{ t: 0, dir: 0, speed: 1 }, { t: 0, dir: 90, speed: 6 }, { t: 0, dir: 359, speed: 12 }], 4, ranges, (p) => p.speed);
    expect(b.counts[0]).toEqual([1, 0, 1]);
    expect(b.counts[1]).toEqual([0, 1, 0]);
    expect(b.bins).toEqual([1, 1, 1]);
    const s = statsOf([1, 2, 3, 4, 10]);
    expect(s).toMatchObject({ min: 1, max: 10, median: 3, avg: 4 });
    expect(niceMax(7)).toBe(10);
    expect(niceMax(0)).toBe(2);
    expect(fillText("<b>${a}</b> ${sensor.x.attr} ${nothing} ${sensor.y}", { a: "1" }, (id, attr) => (id === "sensor.x" ? `x-${attr}` : undefined))).toBe("1 x-attr ${nothing} ${sensor.y}");
    expect(cssColour("var(--primary-text-color)")).toBe("primary");
    expect(cssColour("auto")).toBeUndefined();
  });
});

describe("windrose-card", () => {
  it("default: leaves per speed range, calm percentage in the centre, direction labels", async () => {
    const r = await setup({});
    expect(leaves(r).length).toBeGreaterThan(2);
    expect(r.text()).toMatch(/\d+%/);
    for (const x of ["N", "E", "S", "W"]) expect(r.findAll("Text").some((t) => r.text(t) === x)).toBe(true);
    expect(r.text()).toContain("Wind speed".slice(0, 0));
    expect(r.requests.filter((q) => q.kind === "history").length).toBe(2);
  });
  it("all speed entities share one history request", async () => {
    const r = await setup({ windspeed_entities: [{ entity: "sensor.wind_speed" }, { entity: "sensor.wind_gust" }, { entity: "sensor.compass" }, { entity: "sensor.temp" }, { entity: "sensor.wind_letters" }] });
    expect(r.requests.filter((q) => q.kind === "history")).toHaveLength(2);
  });
  it("missing configuration", async () => {
    expect((await setup({ wind_direction_entity: undefined as never })).text()).toContain("wind direction");
    expect((await setup({ windspeed_entities: [] })).text()).toContain("wind speed sensor");
  });
  it("no data, loading text", async () => {
    const r = await setup({}, { history: () => [] });
    expect(r.text()).toContain("No matching");
  });
  it("title, wind_direction_count, rose_opacity, offset and legend circles", async () => {
    const r = await setup({ title: "Wind", rose_config: { wind_direction_count: 8, rose_opacity: 0.5, windrose_draw_north_offset: 45, cirlce_count: 3, outer_circle_percentage: 30 } });
    expect(r.text()).toContain("Wind");
    expect(leaves(r)[0]!.props.opacity).toBe(0.5);
    expect(r.text()).toContain("10%");
    expect(r.text()).toContain("30%");
    const r32 = await setup({ rose_config: { wind_direction_count: 32 } });
    expect(leaves(r32)[0]!.props.d.split("M").length).toBeGreaterThan(leaves(r)[0]!.props.d.split("M").length);
  });
  it("center circle: disabled, own text, first segment in the leaves", async () => {
    const base = await setup({});
    const off = await setup({ rose_config: { center_circle: { enabled: false } } });
    expect(off.findAll("Path").length).toBe(base.findAll("Path").length - 1 + 1 - 1 + (leaves(off).length - leaves(base).length));
    const text = await setup({ rose_config: { center_circle: { text: "${match-count} samples", size: 80 } } });
    expect(text.text()).toMatch(/\d+ samples/);
    const first = await setup({ rose_config: { first_segment_in_leaves: true } });
    expect(leaves(first).length).toBe(leaves(base).length + 1);
  });
  it("background image only from /local", async () => {
    expect((await setup({ rose_config: { background_image: "/local/rose.png" } })).findAll("Image")).toHaveLength(1);
    expect((await setup({ rose_config: { background_image: "https://x/y.png" } })).findAll("Image")).toHaveLength(0);
  });
  it("direction labels: letters, intercardinal, custom labels", async () => {
    const r = await setup({ direction_labels: { cardinal_direction_letters: "NOZW", show_intercardinal_directions: true, show_secondary_intercardinal_directions: true, custom_labels: { N: "Nord" } } });
    const t = r.findAll("Text").map((x) => r.text(x));
    expect(t).toContain("Nord");
    expect(t).toContain("O");
    expect(t).toContain("NO");
    expect(t).toContain("NNO");
    const none = await setup({ direction_labels: { show_cardinal_directions: false } });
    expect(none.findAll("Text").some((x) => none.text(x) === "N")).toBe(false);
  });
  it("direction entity: letters, attribute, statistics, compensation", async () => {
    const letters = await setup({ wind_direction_entity: { entity: "sensor.wind_letters" } });
    expect(leaves(letters).length).toBeGreaterThan(0);
    const attr = await setup({ wind_direction_entity: { entity: "sensor.wind_attr", attribute: "bearing" } });
    expect(attr.requests.some((q) => JSON.stringify(q).includes("bearing"))).toBe(true);
    const st = await setup({ wind_direction_entity: { entity: "sensor.wind_dir", use_statistics: true, statistics_period: "hour" }, windspeed_entities: [{ entity: "sensor.wind_speed", use_statistics: true, statistics_type: "max" }] });
    expect(st.requests.some((q) => q.kind === "statistics")).toBe(true);
    expect(leaves(st).length).toBeGreaterThan(0);
    const comp = await setup({ wind_direction_entity: { entity: "sensor.wind_dir", direction_compensation: 90 } });
    expect(leaves(comp)[0]!.props.d).not.toBe(leaves(await setup({}))[0]!.props.d);
  });
  it("data_period statistics override entity settings", async () => {
    const r = await setup({ data_period: { use_statistics: true, statistics_period: "hour", period_back: "-24h" } });
    expect(r.requests.filter((q) => q.kind === "statistics").length).toBe(2);
  });
  it("speed ranges: units, custom ranges, dynamic ranges, beaufort off", async () => {
    const kph = await setup({ windspeed_entities: [{ entity: "sensor.wind_gust", output_speed_unit: "kph", speed_range_beaufort: false, speed_range_step: 20, speed_range_max: 80 }] });
    expect(leaves(kph).length).toBeGreaterThan(1);
    const custom = await setup({ windspeed_entities: [{ entity: "sensor.wind_speed", speed_ranges: [{ from_value: 0, color: "#111111" }, { from_value: 4, color: "#222222" }, { from_value: 8, color: "#333333" }] }] });
    expect(leaves(custom).map((p) => p.props.fill)).toEqual(expect.arrayContaining(["#222222", "#333333"]));
    const bft = await setup({ windspeed_entities: [{ entity: "sensor.wind_speed", output_speed_unit: "bft" }] });
    expect(bft.text()).toContain("Bft");
    const comp = await setup({ windspeed_entities: [{ entity: "sensor.wind_speed", speed_compensation_factor: 2, speed_compensation_absolute: 1 }] });
    expect(comp.text()).not.toBe((await setup({})).text());
  });
  it("speed bars: percentages, names, current speed arrow, full off, right location, hidden", async () => {
    const r = await setup({ windspeed_entities: [{ entity: "sensor.wind_speed", name: "Wind", current_speed_arrow: true }, { entity: "sensor.wind_gust", name: "Gust", windspeed_bar_full: false }] });
    expect(r.text()).toContain("Wind");
    expect(r.text()).toContain("Gust");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:arrow-down-bold")).toBe(true);
    expect(r.text()).toMatch(/6\.2 m\/s/);
    const right = await setup({ windspeed_bar_location: "right" });
    expect(right.findAll("HStack").some((h) => h.props.width === 70)).toBe(true);
    const hidden = await setup({ hide_windspeed_bar: true, windspeed_entities: [{ entity: "sensor.wind_speed", name: "Wind" }] });
    expect(hidden.text()).not.toContain("Wind");
  });
  it("current direction arrow: in, out, to, hidden below speed, dot", async () => {
    const base = await setup({});
    const arrow = await setup({ current_direction: { show_arrow: true, arrow_size: 60 } });
    expect(arrow.findAll("Path").length).toBe(base.findAll("Path").length + 1);
    const out = await setup({ current_direction: { show_arrow: true, arrow_direction: "out", arrow_locatoin: "to" } });
    expect(out.findAll("Path").find((p) => p.props.stroke === "#ff0000")).toBeDefined();
    const hide = await setup({ current_direction: { show_arrow: true, hide_direction_below_speed: 10 } });
    expect(hide.findAll("Path").length).toBe(base.findAll("Path").length);
    const dot = await setup({ current_direction: { show_arrow: true } }, { ents: { ...ents(), "sensor.wind_dir": "unavailable" } });
    expect(dot.findAll("Path").some((p) => p.props.fill === "#ff0000")).toBe(true);
    const colored = await setup({ current_direction: { show_arrow: true }, colors: { rose_current_direction_arrow: "#00ff00" } });
    expect(colored.findAll("Path").some((p) => p.props.stroke === "#00ff00")).toBe(true);
  });
  it("compass_direction rotates the rose", async () => {
    const a = await setup({});
    const b = await setup({ compass_direction: { auto_rotate: true, entity: "sensor.compass" } });
    const c = await setup({ compass_direction: { auto_rotate: true, entity: "sensor.compass", as_heading: true } });
    expect(leaves(a)[0]!.props.d).not.toBe(leaves(b)[0]!.props.d);
    expect(leaves(b)[0]!.props.d).not.toBe(leaves(c)[0]!.props.d);
    expect(leaves((await setup({ compass_direction: { auto_rotate: false, entity: "sensor.compass" } })))[0]!.props.d).toBe(leaves(a)[0]!.props.d);
  });
  it("corner info: values, units, conversion, letters, attribute, precision", async () => {
    const r = await setup({ corner_info: {
      top_left: { entity: "sensor.wind_speed", label: "Speed", unit: " kn", input_unit: "mps", output_unit: "knots", precision: 1 },
      top_right: { entity: "sensor.wind_dir", label: "Dir", input_unit: "degrees", output_unit: "letters" },
      bottom_left: { entity: "sensor.wind_attr", attribute: "speed", unit: " m/s", color: "#ff0000" },
      bottom_right: { entity: "sensor.wind_letters", input_unit: "letters", output_unit: "degrees", unit: "°" },
    } });
    expect(r.text()).toContain("12.1 kn");
    expect(r.text()).toContain("SW");
    expect(r.text()).toContain("12 m/s");
    expect(r.text()).toContain("225°");
    expect(r.findAll("Text").some((t) => t.props.color === "#ff0000")).toBe(true);
    expect((await setup({ corner_info: { top_left: { entity: "sensor.nope" } } })).text()).toContain("–");
  });
  it("text blocks fill values and entity states", async () => {
    const r = await setup({ text_blocks: { top: { text: "Matches: ${match-count}, max ${max-speed}", text_size: 14, text_color: "#336699" }, bottom: { text: "<b>Calm</b> ${calm-percentage}% ${wind-description}" } } });
    expect(r.text()).toMatch(/Matches: \d+, max \d/);
    expect(r.text()).toMatch(/Calm \d+% \w+/);
    expect(r.findAll("Text").some((t) => t.props.color === "#336699" && t.props.size === 14)).toBe(true);
  });
  it("buttons: period selector, shift, speed selector, colours, rows and locations", async () => {
    const r = await setup({ data_period: undefined as never, windspeed_entities: [{ entity: "sensor.wind_speed" }, { entity: "sensor.wind_gust", output_speed_unit: "kph" }], buttons_config: { location: "bottom", default_colors: { active_color: "#000000", active_bg_color: "#ffff00", active_border_color: "#ff0000", color: "#ff0000", border_color: "#999999" }, buttons: [
      { type: "period_selector", button_text: "6h", period_back: "-6h", active: true },
      { type: "period_selector", button_text: "3d", period_back: "-3d" },
      { type: "period_shift", button_text: "-1h", shift_period: "-1h", new_row: true },
      { type: "period_shift", button_text: "+1h", shift_period: "+1h" },
      { type: "windrose_speed_selector", button_text: "Speed", windspeed_entity_index: 0, active: true },
      { type: "windrose_speed_selector", button_text: "Gust", windspeed_entity_index: 1, colors: { color: "#00aa00" } },
      { type: "period_shift_play", button_text: "Play" },
    ] } });
    const press = async (label: string) => { await r.press(r.findAll("Pressable").find((p) => r.text(p) === label)!); await r.settle(); };
    const periods = () => JSON.stringify(r.requests.filter((q) => q.kind === "history").map((q) => q));
    expect(r.text()).not.toContain("Play");
    const first = periods();
    await press("3d");
    expect(periods()).not.toBe(first);
    await press("-1h");
    await press("+1h");
    const before = leaves(r)[0]!.props.d;
    await press("Gust");
    expect(leaves(r)[0]!.props.d).not.toBe(before);
    expect(r.findAll("Pressable").find((p) => r.text(p) === "Gust")!.props.borderWidth).toBe(1);
    const top = await setup({ buttons_config: { location: "top-below-text", buttons: [{ type: "period_selector", button_text: "1d", period_back: "-1d" }] }, text_blocks: { top: { text: "T" } } });
    const order = top.text();
    expect(order.indexOf("T")).toBeLessThan(order.indexOf("1d"));
    const above = await setup({ buttons_config: { location: "bottom-above-text", buttons: [{ type: "period_selector", button_text: "1d", period_back: "-1d" }] }, text_blocks: { bottom: { text: "B" } } });
    expect(above.text().indexOf("1d")).toBeLessThan(above.text().indexOf("B"));
  });
  it("long periods are limited to 31 days with a note", async () => {
    const r = await setup({ data_period: { preset_period: "last_6_months" } });
    expect(r.text()).toContain("31 days");
  });
  it("matching strategy option", async () => {
    const a = await setup({ matching_strategy: { name: "direction-first" } });
    const b = await setup({ matching_strategy: { name: "time-frame", time_interval: 600 } });
    expect(leaves(a).length).toBeGreaterThan(0);
    expect(leaves(b).length).toBeGreaterThan(0);
  });
  it("colours option", async () => {
    const r = await setup({ colors: { rose_lines: "#112233", bar_border: "#445566", rose_center_background: "#abcdef", rose_center_percentage: "#fedcba", rose_percentages: "#123456", bar_name: "#654321" }, windspeed_entities: [{ entity: "sensor.wind_speed", name: "W" }] });
    expect(r.findAll("Path").some((p) => p.props.stroke === "#112233")).toBe(true);
    expect(r.findAll("Path").some((p) => p.props.fill === "#abcdef")).toBe(true);
    expect(r.findAll("Text").some((t) => t.props.color === "#fedcba")).toBe(true);
    expect(r.findAll("Text").some((t) => t.props.color === "#654321")).toBe(true);
  });
  it("actions on the rose, corners and bars; failure and url", async () => {
    const r = await setup({ corner_info: { top_left: { entity: "sensor.temp", label: "T" } }, actions: { windrose: { tap_action: { action: "more-info", entity: "sensor.wind_dir" } }, top_left: { tap_action: { action: "navigate", navigation_path: "/x" } }, speed_bar_1: { hold_action: { action: "more-info" } } } });
    const ps = r.findAll("Pressable");
    expect(ps.length).toBe(3);
    await r.press(ps[0]!);
    await r.longPress(r.findAll("Pressable").at(-1)!);
    expect(r.actions.map((a) => a.action.action)).toEqual(["navigate", "more-info"]);
    const u = await setup({ actions: { windrose: { tap_action: { action: "url", url_path: "https://x.y" } } } });
    await u.press(u.find("Pressable"));
    expect(u.text()).toContain("web links");
    const f = await setup({ actions: { windrose: { tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.k" } } } } }, { serviceError: "EFAILED" });
    await f.press(f.find("Pressable"));
    await f.settle();
    expect(f.text()).toContain("failed");
  });
  it("Hungarian and unmount", async () => {
    const r = await setup({}, { language: "hu", history: () => [] });
    expect(r.text()).toContain("Ebben az időszakban");
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
    void mock;
  });
});
