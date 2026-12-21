process.env.TZ = "UTC";
import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { fieldOf, starfield, transform } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { AT, badge, card, entities } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof render>>;
const setup = (config: Record<string, JSONValue> = {}, o: { now?: number; ents?: Record<string, unknown>; language?: string; uses24h?: boolean; theme?: "light" | "dark"; width?: number; serviceError?: "EFAILED" } = {}) =>
  render(Card, { manifest, config: { ...card, ...config }, entities: (o.ents ?? entities()) as never, now: o.now, serviceError: o.serviceError, theme: { colorScheme: o.theme ?? "dark" }, locale: { language: o.language ?? "en", uses24h: o.uses24h ?? true }, ...(o.width ? { layout: { width: o.width } } : {}) });
const btn = (r: R, label: string) => r.find("Pressable", (p) => p.props.accessibilityLabel === label);
const paths = (r: R) => r.findAll("Path");

describe("lunar-phase-card model", () => {
  it("field names: the original's keys, snake_case and plain names", () => {
    expect(fieldOf("azimuthDegress")).toBe("azimuth");
    expect(fieldOf("altitude_degrees")).toBe("altitude");
    expect(fieldOf("next_full_moon")).toBe("nextFullMoon");
    expect(fieldOf("moonHighest")).toBe("moonHighest");
    expect(fieldOf("nonsense")).toBeUndefined();
  });
  it("text styles and the starfield", () => {
    expect(transform("full moon", "capitalize")).toBe("Full Moon");
    expect(transform("Full Moon", "uppercase")).toBe("FULL MOON");
    expect(transform("Full Moon", "lowercase")).toBe("full moon");
    expect(transform("Full Moon", "none")).toBe("Full Moon");
    expect(starfield(300, 200)).toBe(starfield(300, 200));
    expect(starfield(300, 200).length).toBeLessThan(8000);
  });
});

describe("lunar-phase-card base view", () => {
  it("shows the phase, age, illumination, the location-based values and a moon", async () => {
    const r = await setup();
    expect(r.text()).toContain("New Moon");
    expect(r.text()).toContain("Moon age");
    expect(r.text()).toContain("0.38 d");
    expect(r.text()).toContain("0.22 %");
    expect(r.text()).toMatch(/Azimuth.*\d+,?\d*°|Azimuth\d/);
    expect(paths(r).length).toBeGreaterThanOrEqual(2);
  });

  it("phases across the cycle", async () => {
    const names: [number, string][] = [[AT.crescent, "Waxing Crescent"], [AT.firstQuarter, "First Quarter"], [AT.gibbous, "Waxing Gibbous"], [AT.fullMoon, "Full Moon"], [AT.waning, "Waning Gibbous"], [AT.lastQuarter, "Last Quarter"], [AT.oldCrescent, "Waning Crescent"]];
    for (const [now, name] of names) expect((await setup({}, { now })).text()).toContain(name);
    const full = await setup({}, { now: AT.fullMoon });
    expect(full.text()).toContain("100.00 %");
    expect(paths(full).filter((p) => p.props.fill === "#f4f1de")).toHaveLength(1);
    expect(paths(await setup({}, { now: AT.newMoon })).filter((p) => p.props.fill === "#f4f1de")).toHaveLength(1); // 0.2 % is still a sliver
  });

  it("pages the data and respects max_data_per_page, hide_items and number_decimals", async () => {
    const r = await setup();
    expect(r.text()).toContain("Page 1 of 3");
    expect(r.text()).not.toContain("Moonrise");
    await r.press(btn(r, "Next"));
    expect(r.text()).toContain("Page 2 of 3");
    expect(r.text()).toContain("Distance");
    expect(r.text()).toContain("km");
    const wide = await setup({ max_data_per_page: 12 });
    expect(wide.text()).not.toContain("Page");
    expect(wide.text()).toContain("Next phase");
    const hidden = await setup({ max_data_per_page: 12, hide_items: ["moonAge", "azimuthDegress", "altitudeDegrees", "distance", "nextPhase", "position"] });
    expect(hidden.text()).not.toContain("Moon age");
    expect(hidden.text()).not.toContain("Next phase");
    expect(hidden.text()).toContain("Moonrise");
    const d0 = await setup({ number_decimals: 0 });
    expect(d0.text()).toContain("0 d");
    const d4 = await setup({ number_decimals: 4 });
    expect(d4.text()).toContain("0.3773 d");
  });

  it("all twelve data items, with miles, 12 hour times and moonrise/set for the location", async () => {
    const r = await setup({ max_data_per_page: 12, mile_unit: true, "12hr_format": true, number_decimals: 1 });
    const t = r.text();
    expect(t).toMatch(/Distance\d[\d,]*\.\d mi/);
    expect(t).toMatch(/Moonrise\d{1,2}:\d\d (AM|PM)/);
    expect(t).toMatch(/Moonset\d{1,2}:\d\d (AM|PM)/);
    expect(t).toMatch(/Highest point\d{1,2}:\d\d (AM|PM) · \d+\.\d°/);
    expect(t).toMatch(/Position(Above|Below) the horizon/);
    expect(t).toMatch(/Next full moon[A-Z][a-z]{2} \d+, \d{1,2}:\d\d (AM|PM)/);
    expect(t).toMatch(/Next new moon[A-Z][a-z]{2} \d+/);
    expect(t).toMatch(/Next phaseFirst quarter, [A-Z][a-z]{2} \d+/);
    const h24 = await setup({ max_data_per_page: 12 });
    expect(h24.text()).toMatch(/Moonrise\d\d:\d\d/);
    expect(h24.text()).toMatch(/Distance\d[\d,]*\.\d km/);
  });

  it("the app's clock setting decides 12/24 hours unless 12hr_format is given", async () => {
    expect((await setup({ max_data_per_page: 12 }, { uses24h: false })).text()).toMatch(/Moonrise\d{1,2}:\d\d (AM|PM)/);
    expect((await setup({ max_data_per_page: 12, "12hr_format": false }, { uses24h: false })).text()).toMatch(/Moonrise\d\d:\d\d(?! )/);
  });

  it("location_source: default (home zone), custom, entity; none shows dashes", async () => {
    const home = await setup({ max_data_per_page: 12 });
    const custom = await setup({ max_data_per_page: 12, location_source: "custom", latitude: -33.9, longitude: 151.2 });
    expect(custom.text()).not.toBe(home.text());
    const ent = await setup({ max_data_per_page: 12, location_source: "entity", entity: "sensor.cabin" });
    expect(ent.text()).not.toBe(home.text());
    const none = await setup({ max_data_per_page: 12, location_source: "entity", entity: "sensor.no_place" });
    expect(none.text()).toContain("Azimuth—");
    expect(none.text()).toContain("Moonrise—");
    const noHome = await setup({ max_data_per_page: 12 }, { ents: {} });
    expect(noHome.text()).toContain("Altitude—");
    const bad = await setup({ max_data_per_page: 12, location_source: "custom", latitude: 120, longitude: 0 });
    expect(bad.text()).toContain("Azimuth—");
  });

  it("southern_hemisphere mirrors the moon", async () => {
    const north = await setup({}, { now: AT.firstQuarter });
    const south = await setup({ southern_hemisphere: true }, { now: AT.firstQuarter });
    const lit = (r: R) => paths(r).find((p) => p.props.fill === "#f4f1de")!.props.d;
    expect(lit(south)).not.toBe(lit(north));
    expect(lit(south)).toContain("A48 48 0 0 0 50 98");
  });

  it("language: the card's own option and Hungarian; unknown languages fall back to English labels", async () => {
    expect((await setup({}, { language: "hu" })).text()).toContain("Újhold");
    expect((await setup({ language: "hu" })).text()).toContain("Újhold");
    expect((await setup({ language: "ko" })).text()).toContain("New Moon");
  });

  it("font_config: sizes, styles, colours and hidden labels", async () => {
    const r = await setup({ font_config: { header_font_size: "xx-large", header_font_style: "uppercase", header_font_color: "#ff0000", label_font_size: "large", label_font_style: "uppercase", label_font_color: "orange" } });
    const head = r.findAll("Text").find((t) => r.text(t) === "NEW MOON")!;
    expect(head.props).toMatchObject({ size: 30, color: "#ff0000" });
    const label = r.findAll("Text").find((t) => r.text(t) === "MOON AGE")!;
    expect(label.props).toMatchObject({ size: 15, color: "#ffa500" });
    const none = await setup({ font_config: { hide_label: true } });
    expect(none.text()).not.toContain("Moon age");
    expect(none.text()).toContain("0.38");
  });

  it("moon_position puts the moon on the left or the right", async () => {
    const order = (r: R) => { const row = r.findAll("HStack").find((h) => r.text(h).includes("Moon age"))!; return r.text(row.children[0]!).includes("Moon age"); };
    expect(order(await setup({ moon_position: "right" }))).toBe(true);
    expect(order(await setup({ moon_position: "left" }))).toBe(false);
  });

  it("compact_view and compact_mode: fewer rows, minimal has only the moon and the name", async () => {
    const compact = await setup({ compact_view: true });
    expect(compact.text()).toContain("Moon age");
    expect(compact.text()).not.toContain("Page");
    const hiddenLabel = await setup({ compact_view: true, hide_compact_label: true });
    expect(hiddenLabel.text()).not.toContain("Moon age");
    const minimal = await setup({ compact_view: true, compact_mode: "minimal" });
    expect(minimal.text()).not.toContain("Moon age");
    expect(minimal.text()).toContain("New Moon");
    expect(minimal.findAll("Pressable")).toHaveLength(0); // no menu either
  });

  it("background: dark sky with stars, light sky, hidden, theme_mode and custom_background", async () => {
    const dark = await setup({}, { theme: "dark" });
    expect(dark.find("ZStack").props.background).toBe("#0b1026");
    expect(paths(dark).some((p) => p.props.stroke === "#ffffff")).toBe(true);
    const lightApp = await setup({}, { theme: "light" });
    expect(lightApp.find("ZStack").props.background).toBe("#e8edf8");
    const forced = await setup({ theme_mode: "dark" }, { theme: "light" });
    expect(forced.find("ZStack").props.background).toBe("#0b1026");
    const noStars = await setup({ hide_starfield: true });
    expect(paths(noStars).some((p) => p.props.stroke === "#ffffff")).toBe(false);
    const none = await setup({ hide_background: true });
    expect(none.find("ZStack").props.background).toBeUndefined();
    const img = await setup({ custom_background: "/local/sky.png" });
    expect(img.find("Image").props.path).toBe("/local/sky.png");
    expect((await setup({ custom_background: "https://example.com/sky.png" })).findAll("Image")).toHaveLength(0);
    expect((await setup({ custom_background: "/local/sky.png", hide_background: true })).findAll("Image")).toHaveLength(0);
  });
});

describe("lunar-phase-card sections", () => {
  it("menu buttons switch sections; hide_buttons and compact_menu_button; default_section", async () => {
    const r = await setup();
    await r.press(btn(r, "Phases"));
    expect(r.text()).toContain("Upcoming Phases");
    expect(r.text()).toContain("First quarter");
    await r.press(btn(r, "Moon"));
    expect(r.text()).toContain("Moon age");
    expect((await setup({ hide_buttons: true })).findAll("Pressable").length).toBeLessThan(r.findAll("Pressable").length);
    const icons = await setup({ compact_menu_button: true });
    expect(icons.text()).not.toContain("Horizon");
    for (const k of ["calendar", "horizon", "full_calendar"]) expect((await setup({ default_section: k })).text()).not.toContain("Moon age");
    expect((await setup({ default_section: "bogus" })).text()).toContain("Moon age");
  });

  it("calendar_modal opens the phase list in a sheet instead of switching", async () => {
    const r = await setup({ calendar_modal: true });
    expect(r.find("Modal").props.presented).toBe(false);
    await r.press(btn(r, "Phases"));
    expect(r.find("Modal").props.presented).toBe(true);
    expect(r.text()).toContain("Moon age");
    await r.dismiss(r.find("Modal"));
    expect(r.find("Modal").props.presented).toBe(false);
  });

  it("horizon graph: curve, now and highest markers, ticks, legend; dynamic window; no location", async () => {
    const r = await setup({ default_section: "horizon" });
    expect(paths(r).some((p) => p.props.stroke === "#8ab4ff" && String(p.props.d).startsWith("M"))).toBe(true);
    expect(r.text()).toContain("Horizon");
    const full = await setup({ default_section: "horizon", graph_chart_config: { y_ticks: true, x_ticks: true, show_legend: true, legend_position: "bottom", legend_align: "right", y_ticks_step_size: 20, time_step_size: 60, y_ticks_position: "right" } });
    expect(full.text()).toContain("Altitude");
    expect(full.text()).toMatch(/-?\d+°/);
    expect(paths(full).length).toBeGreaterThan(paths(r).length);
    const bare = await setup({ default_section: "horizon", graph_chart_config: { show_time: false, show_current: false, show_highest: false } });
    expect(paths(bare).length).toBeLessThan(paths(r).length);
    const dyn = await setup({ default_section: "horizon", graph_chart_config: { graph_type: "dynamic", show_legend: true, legend_position: "top", legend_align: "left" } });
    expect(dyn.text()).toContain("Now");
    const none = await setup({ default_section: "horizon" }, { ents: {} });
    expect(none.text()).toContain("No location");
  });

  it("full calendar: month grid with a moon per day; tap a day to see it; previous and next month", async () => {
    const r = await setup({ default_section: "full_calendar" });
    expect(r.text()).toContain("June 2026");
    expect(r.findAll("Pressable").filter((p) => /Jun \d+, 2026/.test(String(p.props.accessibilityLabel)))).toHaveLength(30);
    await r.press(btn(r, "Next"));
    expect(r.text()).toContain("July 2026");
    await r.press(btn(r, "Previous"));
    await r.press(btn(r, "Previous"));
    expect(r.text()).toContain("May 2026");
    await r.press(btn(r, "Next"));
    await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "Jun 29, 2026"));
    expect(r.text()).toContain("Full Moon");
    expect(r.text()).toContain("Jun 29, 2026");
    await r.press(btn(r, "Today"));
    expect(r.text()).toContain("New Moon");
    expect(r.text()).not.toContain("Jun 29, 2026");
  });

  it("a month with six week rows stays inside the node budget", async () => {
    const r = await setup({ default_section: "full_calendar" }, { now: Date.UTC(2026, 7, 10, 12) }); // August 2026 starts on a Saturday
    expect(r.text()).toContain("August 2026");
    expect(r.findAll("Path").length).toBeLessThan(100);
  });
});

describe("lunar-phase-badge", () => {
  const b = (c: Record<string, JSONValue> = {}, o = {}) => render(Card, { manifest, config: { ...badge, ...c }, entities: entities() as never, ...o });
  it("shows the moon and the phase name; icon_type image, emoji, icon", async () => {
    const r = await b();
    expect(r.text()).toContain("New moon");
    expect(r.findAll("Path").length).toBeGreaterThan(0);
    expect((await b({ icon_type: "emoji" })).text()).toContain("🌑");
    expect((await b({ icon_type: "icon" })).find("Icon").props.name).toBe("mdi:moon-new");
  });
  it("name, state_content and show_* options", async () => {
    const r = await b({ show_name: true, name: "moonRise", state_content: ["moonFraction", "moonAge"] });
    expect(r.text()).toContain("Moonrise");
    expect(r.text()).toContain("0.22 % · 0.38 d");
    const custom = await b({ show_name: true, custom_name: true, name: "Luna" });
    expect(custom.text()).toContain("Luna");
    expect((await b({ show_name: true, custom_name: false, name: "free text" })).text()).not.toContain("free text");
    const hidden = await b({ show_icon: false, show_state: false });
    expect(hidden.findAll("Path")).toHaveLength(0);
    expect(hidden.findAll("Text")).toHaveLength(0);
    expect((await b({ state_content: "nextFullMoon" })).text()).toMatch(/Jun \d+/);
  });
  it("tap, hold and double tap actions", async () => {
    const r = await b({ entity: "sensor.cabin", tap_action: { action: "more-info" }, hold_action: { action: "navigate", navigation_path: "/lovelace/moon" }, double_tap_action: { action: "none" } });
    await r.press(r.find("Pressable"));
    await r.longPress(r.find("Pressable"));
    await r.doubleTap(r.find("Pressable"));
    expect(r.actions.map((a) => a.action.action)).toEqual(["more-info", "navigate"]);
    const failed = await b({ tap_action: { action: "url", url: "https://example.com" } });
    await failed.press(failed.find("Pressable"));
    expect(failed.text()).toContain("failed");
  });
});
