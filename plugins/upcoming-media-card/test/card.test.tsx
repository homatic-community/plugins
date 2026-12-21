import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { formatDate, renderLine, keywordValues, colour } from "../src/model.ts";
import { config, data, sensor } from "./fixtures.ts";

const NOW = Date.parse("2026-12-20T12:00:00Z");
const setup = (o: { config?: Record<string, JSONValue>; ents?: ReturnType<typeof sensor>; language?: string; layout?: { width: number } } = {}) =>
  render(Card, { manifest, config: o.config ?? config, entities: o.ents ?? sensor(), now: NOW, locale: { language: o.language ?? "en", uses24h: true }, ...(o.layout ? { layout: o.layout } : {}) } as never);
const titles = (r: Awaited<ReturnType<typeof setup>>) => r.findAll("Text").map((t) => r.text(t)).filter((x) => ["Night Harbour", "Orbit", "Green Valley", "Zebra"].includes(x));

describe("upcoming-media-card", () => {
  it("title and default lines from the sensor's defaults", async () => {
    const r = await setup();
    const t = r.text();
    expect(t).toContain("TV");
    expect(t).toContain("Night Harbour");
    expect(t).toContain("The Tide");
    expect(t).toContain("★ 8.3 - 1hr 2min");
    expect(t).toContain("HBO");
  });
  it("data may be a JSON string", async () => {
    expect((await setup({ ents: sensor(data, { asString: true }) })).text()).toContain("Orbit");
  });
  it("max limits the items", async () => {
    expect(titles(await setup({ config: { ...config, max: 2 } }))).toEqual(["Night Harbour", "Orbit"]);
  });
  it("date and clock formats", async () => {
    const r = await setup({ config: { ...config, date: "dd/mm/yyyy", clock: 24, line2_text: "$date $time" } });
    expect(r.text()).toMatch(/2[13]\/12\/2026/);
    expect(formatDate("2026-12-05", "d.m.yy")).toBe("5.12.26");
    expect(formatDate("2026-12-05", "mmddyy")).toBe("12/05/26");
    expect(formatDate("2026", "yyyy")).toBe("2026");
  });
  it("12 hour clock shows AM/PM", async () => {
    const r = await setup({ config: { ...config, clock: 12, line2_text: "$time" } });
    expect(r.text()).toMatch(/(AM|PM)/);
  });
  it("custom lines: keywords, sections without a value are dropped, $empty", () => {
    const vals = keywordValues(data[3] as never, {}, NOW, { weekdaysLong: Array(7).fill("D"), weekdaysShort: Array(7).fill("d") });
    expect(renderLine("$rating - $runtime - $studio", vals)).toBe("★ 6.0 - BBC");
    expect(renderLine("$empty", vals)).toBe("");
    expect(renderLine(undefined, vals)).toBeNull();
    expect(vals.release).toBe("Premiere 26");
  });
  it("title_text and line1_text..line4_text override the defaults", async () => {
    const r = await setup({ config: { ...config, title_text: "$studio: $title", line1_text: "$number", line2_text: "$genres" } });
    expect(r.text()).toContain("HBO: Night Harbour");
    expect(r.text()).toContain("S02E05");
    expect(r.text()).toContain("Drama, Crime");
  });
  it("sort_by and sort_ascending", async () => {
    expect(titles(await setup({ config: { ...config, sort_by: "title" } }))).toEqual(["Green Valley", "Night Harbour", "Orbit", "Zebra"]);
    expect(titles(await setup({ config: { ...config, sort_by: "title", sort_ascending: false } }))).toEqual(["Zebra", "Orbit", "Night Harbour", "Green Valley"]);
    expect(titles(await setup({ config: { ...config, sort_by: "airdate", sort_ascending: false } }))[0]).toBe("Zebra");
  });
  it("filter: partial match, flag=true and empty value", async () => {
    expect(titles(await setup({ config: { ...config, filter: "studio=bb" } }))).toEqual(["Green Valley"]);
    expect(titles(await setup({ config: { ...config, filter: "flag=true" } }))).toEqual(["Night Harbour", "Green Valley"]);
    expect(titles(await setup({ config: { ...config, filter: "runtime=" } }))).toEqual(["Green Valley"]);
  });
  it("hide_flagged and hide_unflagged", async () => {
    expect(titles(await setup({ config: { ...config, hide_flagged: true } }))).toEqual(["Orbit", "Zebra"]);
    expect(titles(await setup({ config: { ...config, hide_unflagged: true } }))).toEqual(["Night Harbour", "Green Valley"]);
  });
  it("flag: false hides the corner flag", async () => {
    const a = await setup();
    expect(a.findAll("Path").length).toBe(2);
    const b = await setup({ config: { ...config, flag: false, flag_color: "red" } });
    expect(b.findAll("Path").length).toBe(0);
    const c = await setup({ config: { ...config, flag_color: "#ff0000" } });
    expect(c.find("Path").props.fill).toBe("#ff0000");
  });
  it("collapse: a number keeps the first N, the rest expands", async () => {
    const r = await setup({ config: { ...config, collapse: 2 } });
    expect(titles(r)).toEqual(["Night Harbour", "Orbit"]);
    await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "Show more"));
    expect(titles(r)).toHaveLength(4);
    await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "Show less"));
    expect(titles(r)).toHaveLength(2);
  });
  it("collapse: attr=value groups matching items first", async () => {
    const r = await setup({ config: { ...config, collapse: "flag=true" } });
    expect(titles(r)).toEqual(["Night Harbour", "Green Valley"]);
    await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "Show more"));
    expect(titles(r)).toEqual(["Night Harbour", "Green Valley", "Orbit", "Zebra"]);
    const none = await setup({ config: { ...config, collapse: "flag=maybe" } });
    expect(none.text()).toContain("No uncollapsed items");
  });
  it("overflow: columns by card width, capped by max_columns; no collapse", async () => {
    const wide = await setup({ config: { ...config, overflow: true, collapse: 1 }, layout: { width: 900 } });
    expect(wide.findAll("Pressable")).toHaveLength(0);
    expect(titles(wide)).toHaveLength(4);
    expect(wide.findAll("VStack").filter((v) => v.props.fillWidth && v.props.spacing === 10).length).toBeGreaterThan(2);
    const narrow = await setup({ config: { ...config, overflow: true }, layout: { width: 358 } });
    expect(titles(narrow)).toHaveLength(4);
  });
  it("hide_empty hides a card without items, else a message shows", async () => {
    const empty = sensor([data[0]!]);
    expect((await setup({ ents: empty })).text()).toContain("Nothing upcoming.");
    const r = await setup({ ents: empty, config: { ...config, hide_empty: true } });
    expect(r.text()).not.toContain("Nothing upcoming.");
    expect(r.text()).not.toContain("TV");
  });
  it("poster and fanart use /local images only", async () => {
    const poster = await setup();
    expect(poster.findAll("Image").map((i) => i.props.path)).toEqual(["/local/posters/night.jpg"]);
    const fan = await setup({ config: { ...config, image_style: "fanart" } });
    expect(fan.findAll("Image").map((i) => i.props.path)).toEqual(["/local/fanart/night.jpg"]);
  });
  it("corner_radius, accent, border, transparency and colours", async () => {
    const r = await setup({ config: { ...config, image_style: "fanart", corner_radius: 12, accent_color: "#112233", border_color: "rgb(255, 0, 0)", enable_transparency: true, title_color: "var(--primary-color)", line_color: "yellow" } });
    const row = r.findAll("HStack").find((h) => h.props.background === "#112233")!;
    expect(row.props).toMatchObject({ cornerRadius: 12, borderColor: "#ff0000", backgroundOpacity: 0.55 });
    expect(colour("var(--primary-color)", "x")).toBe("accent");
    expect(colour("#abc", "x")).toBe("#aabbcc");
    expect(colour("nonsense", "x")).toBe("x");
  });
  it("title_size and line_size", async () => {
    const r = await setup({ config: { ...config, title_size: "small", line_size: "large" } });
    const sizes = r.findAll("Text").filter((t) => r.text(t) === "Night Harbour" || r.text(t) === "The Tide").map((t) => t.props.size);
    expect(sizes).toEqual([12, 18]);
  });
  it("icon, icon_color and icon: none", async () => {
    const a = await setup({ config: { ...config, icon: "mdi:movie", icon_color: "red" } });
    expect(a.findAll("Icon").some((i) => i.props.name === "mdi:movie" && i.props.color === "#ff0000")).toBe(true);
    const b = await setup({ config: { ...config, icon: "none" } });
    expect(b.findAll("Icon").some((i) => i.props.name === "none" || i.props.name === "mdi:arrow-down-bold")).toBe(false);
  });
  it("enable_tooltips: a long press shows the summary", async () => {
    const r = await setup({ config: { ...config, enable_tooltips: true } });
    await r.longPress(r.find("Pressable", (p) => p.props.accessibilityLabel === "Night Harbour"));
    expect(r.find("Modal").props.presented).toBe(true);
    expect(r.text()).toContain("A harbour town wakes up");
    await r.dismiss(r.find("Modal"));
    expect(r.find("Modal").props.presented).toBe(false);
    expect((await setup()).findAll("Pressable")).toHaveLength(0);
  });
  it("speaks Hungarian", async () => {
    const r = await setup({ language: "hu", config: { ...config, collapse: 1 } });
    expect(r.find("Pressable").props.accessibilityLabel).toBe("Több megjelenítése");
  });
  it("errors: missing entity, wrong domain, unknown, unavailable, bad data", async () => {
    expect((await setup({ config: { type: "custom:upcoming-media-card" } })).text()).toContain("Set `entity`");
    expect((await setup({ config: { ...config, entity: "light.x" } })).text()).toContain("not a sensor");
    expect((await setup({ config: { ...config, entity: "sensor.none" } })).text()).toContain("not found");
    expect((await setup({ ents: sensor(data, { unavailable: true }) })).text()).toContain("Unavailable");
    expect((await setup({ ents: sensor([] as never) })).text()).toContain("no valid");
  });
  it("needs no services and reads only the sensor", async () => {
    const r = await setup();
    expect(r.calls).toEqual([]);
    expect(manifest.permissions).not.toHaveProperty("services");
  });
});
