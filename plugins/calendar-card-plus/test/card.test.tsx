import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };

const entities = {
  "calendar.family": { state: "off", attributes: { friendly_name: "Family" } },
  "calendar.work": { state: "off", attributes: { friendly_name: "Work" } },
};
const setup = (config: Record<string, unknown>, extra: Record<string, unknown> = {}, ents: Record<string, unknown> = entities) =>
  render(Card, { manifest, config: { type: "custom:calendar-card-plus", entities: ["calendar.family"], ...config } as Record<string, JSONValue>, entities: ents as never, calendars: mock.calendar.events, locale: { language: "en", uses24h: true }, ...extra });

describe("calendar-card-plus", () => {
  it("shows the next event and how many more follow", async () => {
    const r = await setup({ upcoming_events: true, days: 5 });
    await r.settle();
    const t = r.text();
    expect(t).toContain("Workout");
    expect(t).toContain("+3 more");
    expect(t).not.toContain("Dentist");
  });
  it("a tap unfolds the full list and folds it again", async () => {
    const r = await setup({ upcoming_events: true, days: 5 });
    await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "Workout"));
    expect(r.text()).toContain("Dentist");
    expect(r.text()).toContain("Trash pickup");
    await r.press(r.findAll("Pressable").find((p) => p.props.accessibilityLabel === "All events")!);
    expect(r.text()).not.toContain("Dentist");
  });
  it("unfold_events with max_lines, show_location and show_calendar_name", async () => {
    const r = await setup({ unfold_events: true, upcoming_events: true, days: 5, max_lines: 2, show_location: true, show_calendar_name: true });
    const t = r.text();
    expect(t).toContain("Sports hall");
    expect(t).toContain("Family");
    expect(t).toContain("Trash pickup");
    expect(t).not.toContain("Dentist");
    expect(t).toContain("… (2)");
  });
  it("time text: date and time, duration, all day", async () => {
    const r = await setup({ unfold_events: true, upcoming_events: true, days: 5, show_time: true, show_duration: true });
    expect(r.text()).toMatch(/\d\d:\d\d - \d\d:\d\d • 1 h 30 min/);
    expect(r.text()).toContain("All day");
    const d = await setup({ unfold_events: true, upcoming_events: true, days: 5, show_date: true });
    expect(d.text()).toMatch(/\d+\/\d+\/\d{4}/);
  });
  it("group_by_date and show_empty_days with empty_text", async () => {
    const r = await setup({ unfold_events: true, upcoming_events: true, days: 5, group_by_date: true, show_empty_days: true, empty_text: "Free day" });
    expect(r.text()).toContain("Free day");
    expect(r.text()).toContain("Dentist");
  });
  it("colours of the date icon: calendar_colors and calendar_icon_color", async () => {
    const r = await setup({ calendar_colors: { "calendar.family": "#3dd68c" } });
    expect(r.findAll("VStack").some((n) => n.props.background === "#3dd68c")).toBe(true);
    const d = await setup({ calendar_icon_color: "#112233" });
    expect(d.findAll("VStack").some((n) => n.props.background === "#112233")).toBe(true);
  });
  it("hide_if_no_events, exclude_entities, no events", async () => {
    const hidden = await setup({ hide_if_no_events: true, hide_hours: 1 });
    expect(hidden.toString().trim()).toBe("");
    const ex = await setup({ entities: ["calendar.family"], exclude_entities: ["calendar.family"] });
    expect(ex.text()).toContain("Name the calendars");
    const none = await setup({}, { calendars: {} });
    expect(none.text()).toContain("No events");
  });
  it("without entities, and when the calendars are not readable", async () => {
    expect((await setup({ entities: undefined })).text()).toContain("Name the calendars");
    const denied = await render(Card, { manifest: { permissions: { entities: { fromConfig: true, configKeys: ["entities[]"] } } }, config: { type: "custom:calendar-card-plus", entities: ["calendar.family"] }, entities: entities as never });
    await denied.settle();
    expect(denied.text()).toContain("couldn't be read");
  });
});
