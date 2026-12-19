import { describe, expect, it } from "vitest";
import { mock, render, renderStory } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { color, columnsFor, titleOf, viewOf, calendars as readCals } from "../src/model.ts";
import { luxon } from "../src/luxon.ts";
import stories from "../stories.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { NOW, both, calendars, card, entities } from "./fixtures.ts";

type Cfg = Record<string, JSONValue>;
type Opts = { cals?: unknown; ents?: Record<string, unknown>; language?: string; now?: number; width?: number; m?: unknown; serviceError?: "EFAILED"; forecasts?: unknown };
const setup = async (c: Cfg, o: Opts = {}) => {
  const r = await render(Card, { manifest: (o.m ?? manifest) as never, config: c, entities: (o.ents ?? entities()) as never, calendars: (o.cals ?? calendars()) as never, now: o.now ?? NOW, layout: { width: o.width ?? 358 } as never,
    forecasts: o.forecasts as never, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true } });
  await r.settle();
  return r;
};
const press = async (r: Awaited<ReturnType<typeof setup>>, label: string) => { await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === label)); await r.settle(); };
const t = async (c: Cfg, o: Opts = {}) => (await setup(c, o)).text();

describe("week-planner-card", () => {
  it("shows 7 days of day cards with the events", async () => {
    const x = await t(card);
    for (const w of ["Today", "Tomorrow", "Breakfast", "09:00 - 10:00", "Entire day", "Dentist", "Holiday trip"]) expect(x).toContain(w);
    expect(x).toContain("Wednesday");
  });

  it("days, startingDay, startingDayOffset, month, hideWeekend", async () => {
    expect(await t({ ...card, days: 1 })).not.toContain("Dentist");
    const y = await t({ ...card, days: 2, startingDay: "yesterday" });
    expect(y).toContain("Yesterday");
    expect(y).not.toContain("Dentist");
    expect(await t({ ...card, days: 1, startingDay: "tomorrow" })).toContain("Dentist");
    expect(await t({ ...card, days: 1, startingDayOffset: 1 })).toContain("Dentist");
    const mon = await t({ ...card, days: 1, startingDay: "sunday" });
    expect(mon).not.toContain("Breakfast");
    const wk = await setup({ ...card, days: 7, hideWeekend: true, startingDay: "monday" });
    expect(wk.text()).not.toContain("Saturday");
    expect(wk.text()).not.toContain("Sunday");
    const month = await setup({ ...card, days: "month", startingDay: "month" });
    expect(month.text()).toContain("Breakfast");
    expect(month.findAll("Text").filter((n) => n.props.weight === "bold" && n.props.size === 22).length).toBe(30);
    const aligned = await setup({ ...card, days: "month", startingDay: "monday", showWeekDayText: false, columns: { small: 7 } }, { width: 700 });
    expect(aligned.text()).toContain("Mon");
    expect(viewOf({ days: "month", startingDay: "monday" }, NOW, 0).targetMonth).toBe(5);
    expect(viewOf({ days: 7, startingDay: "today" }, NOW, 1).start).toBe(new Date(2026, 5, 22).getTime());
    expect(viewOf({ days: 7, hideWeekend: true, startingDay: "saturday" }, NOW, 0).start).toBe(new Date(2026, 5, 15).getTime());
  });

  it("maxEvents and maxDayEvents", async () => {
    const x = await t({ ...card, maxEvents: 3 });
    expect(x).toContain("Breakfast");
    expect(x).not.toContain("Dentist");
    const d = await t({ ...card, maxDayEvents: 1, days: 1 });
    expect(d).toContain("More events");
    expect(d).not.toContain("Breakfast");
    expect(await t({ ...card, maxDayEvents: 1, days: 1, texts: { moreEvents: "Plus" } })).toContain("Plus");
  });

  it("overview options: showTitle, showDescription, showLocation, hidePastEvents, hideAllDayEvents, compact", async () => {
    expect(await t({ ...card, showTitle: false })).not.toContain("Breakfast");
    expect(await t({ ...card, showDescription: true })).toContain("Table for two");
    expect(await t({ ...card, showLocation: true })).toContain("Cafe Central");
    expect(await t(card)).not.toContain("Cafe Central");
    expect(await t(card)).toContain("Standup");
    expect(await t({ ...card, hidePastEvents: true })).not.toContain("Standup");
    expect(await t({ ...card, hideAllDayEvents: true })).not.toContain("Anna's birthday");
    const c = await setup({ ...card, compact: true }, { width: 358 });
    expect(c.findAll("HStack").some((n) => n.props.fillWidth)).toBe(true);
  });

  it("days without events: hideDaysWithoutEvents, hideTodayWithoutEvents, noEvents text", async () => {
    const one = { cals: { "calendar.family": [calendars()["calendar.family"][4]] } };
    expect(await t({ ...card, days: 3 }, one)).toContain("No events");
    const hidden = await setup({ ...card, days: 3, hideDaysWithoutEvents: true }, one);
    expect(hidden.text().match(/No events/g)).toHaveLength(1);
    const todayToo = await setup({ ...card, days: 3, hideDaysWithoutEvents: true, hideTodayWithoutEvents: true }, one);
    expect(todayToo.text()).not.toContain("No events");
    expect(await t({ ...card, days: 1, texts: { noEvents: "Free" } }, { cals: { "calendar.family": [] } })).toContain("Free");
  });

  it("filter, filterText, replaceTitleText (global and per calendar), eventTitleField", async () => {
    expect(await t({ ...card, filter: "Dent|Gym" })).not.toContain("Dentist");
    expect(await t({ ...card, calendars: [{ entity: "calendar.family", filter: "^Break" }] })).not.toContain("Breakfast");
    expect(await t({ ...card, filterText: "fast$" })).toContain("Break");
    expect(await t({ ...card, filterText: "fast$" })).not.toContain("Breakfast");
    expect(await t({ ...card, calendars: [{ entity: "calendar.family", filterText: "^Gym" }] })).not.toContain("Gym");
    expect(await t({ ...card, replaceTitleText: { Breakfast: "Brunch" } })).toContain("Brunch");
    expect(await t({ ...card, calendars: [{ entity: "calendar.family", replaceTitleText: { Dentist: "Doc" } }] })).toContain("Doc");
    expect(await t({ ...card, calendars: [{ entity: "calendar.family", eventTitleField: "title" }] })).not.toContain("Breakfast");
    expect(titleOf("A-b", readCals(card)[0], { replaceTitleText: { "-": "+" } })).toBe("A+b");
  });

  it("combineSimilarEvents merges the same event of two calendars", async () => {
    const c = { ...card, calendars: [{ entity: "calendar.family", color: "#e6c229" }, { entity: "calendar.shared", color: "#1a8fe3" }], days: 1 };
    expect((await t(c)).match(/Breakfast/g)).toHaveLength(2);
    const r = await setup({ ...c, combineSimilarEvents: true });
    expect(r.text().match(/Breakfast/g)).toHaveLength(1);
    expect(r.findAll("VStack").some((n) => n.props.width === 4 && n.props.background === "#1a8fe3")).toBe(true);
  });

  it("multi-day modes", async () => {
    const count = async (m: string) => (await t({ ...card, days: 5, multiDayMode: m })).match(/Holiday trip/g)?.length ?? 0;
    expect(await count("default")).toBe(3);
    expect(await count("multiple")).toBe(3);
    expect(await count("single")).toBe(1);
    const multi = await t({ ...card, days: 5, multiDayMode: "multiple", multiDayTimeFormat: "d LL" });
    expect(multi).toContain("17 06 - 20 06");
    const night = await t({ ...card, days: 5 });
    expect(night).toContain("22:00 - 23:59");
    expect(night).toContain("00:00 - 06:00");
  });

  it("formats: dayFormat, dateFormat, timeFormat, locale, texts, weekday overrides", async () => {
    expect(await t({ ...card, dayFormat: "dd/MM", days: 1 })).toContain("15/06");
    expect(await t({ ...card, timeFormat: "h:mm a" })).toContain("9:00 AM - 10:00 AM");
    expect(await t({ ...card, locale: "hu", days: 4 })).toContain("szerda");
    expect(await t({ ...card, texts: { today: "", tomorrow: "Morgen", wednesday: "Mittwoch" }, days: 3 })).toContain("Mittwoch");
    expect(await t({ ...card, texts: { today: "", tomorrow: "Morgen" }, days: 1 })).toContain("Monday");
    expect(await t({ ...card, texts: { fullDay: "Hele dag" } })).toContain("Hele dag");
    expect(luxon(NOW, "cccc d LLLL yyyy", "en")).toBe("Monday 15 June 2026");
    expect(luxon(NOW, "'W'W", "en")).toBe("W25");
    expect(await t(card, { language: "hu" })).toContain("Egész nap");
  });

  it("weather: condition, temperature, low temperature, rounding, twice daily, click", async () => {
    const fc = { "weather.home": { daily: [{ datetime: new Date(2026, 5, 15).toISOString(), condition: "rainy", temperature: 21.6, templow: 12.4 }], twice_daily: [{ datetime: new Date(2026, 5, 15, 6).toISOString(), condition: "sunny", temperature: 25, is_daytime: true }] } };
    const w = (extra: Record<string, JSONValue>) => setup({ ...card, days: 1, weather: { entity: "weather.home", ...extra } }, { forecasts: fc });
    const a = await w({ showTemperature: true, showLowTemperature: true });
    expect(a.text()).toContain("21.6");
    expect(a.text()).toContain("12.4");
    expect(a.findAll("Icon").map((i) => i.props.name)).toContain("mdi:weather-rainy");
    expect((await w({ showTemperature: true, roundTemperature: true })).text()).toContain("22");
    expect((await w({ showCondition: false })).findAll("Icon").map((i) => i.props.name)).not.toContain("mdi:weather-rainy");
    expect((await w({ showTemperature: true, useTwiceDaily: true })).text()).toContain("25");
    await press(a, "Weather");
    expect(a.actions[0]).toMatchObject({ action: { action: "more-info" }, entity: "weather.home" });
  });

  it("legend, toggle, hideInLegend, initiallyHidden, navigation, columns", async () => {
    const r = await setup({ ...both, days: 1, showLegend: true, legendToggle: true });
    expect(r.text()).toContain("Office");
    expect(r.text()).toContain("Sprint planning");
    await press(r, "Office");
    expect(r.text()).not.toContain("Sprint planning");
    await press(r, "Office");
    expect(r.text()).toContain("Sprint planning");
    expect((await setup({ ...both, days: 1, showLegend: true, legendToggle: false })).text()).toContain("Office");
    const nolegend = await t({ ...both, days: 1, showLegend: true, calendars: [{ entity: "calendar.family", hideInLegend: true, name: "Fam" }] });
    expect(nolegend).not.toContain("Fam");
    expect(await t({ ...both, days: 1, calendars: [{ entity: "calendar.family" }, { entity: "calendar.work", initiallyHidden: true }] })).not.toContain("Sprint planning");
    const nav = await setup({ ...card, days: 7, showNavigation: true });
    expect(nav.text()).toContain("June");
    await press(nav, "Next");
    expect(nav.text()).not.toContain("Breakfast");
    expect(nav.text()).toContain("22");
    await press(nav, "Previous");
    expect(nav.text()).toContain("Breakfast");
    expect(columnsFor(358, {}, false)).toBe(1);
    expect(columnsFor(358, {}, true)).toBe(2);
    expect(columnsFor(800, {}, false)).toBe(3);
    expect(columnsFor(1100, {}, false)).toBe(5);
    expect(columnsFor(3000, { extraLarge: 4 }, false)).toBe(4);
    expect(columnsFor(358, { extraSmall: 2 }, false)).toBe(2);
    const wide = await setup({ ...card, days: 6 }, { width: 700 });
    expect(wide.findAll("HStack").filter((n) => n.props.align === "top" && n.props.fillWidth).length).toBeGreaterThan(1);
    const forced = await setup({ ...card, days: 4, columns: { extraSmall: 2 } });
    expect(forced.findAll("VStack").filter((n) => n.props.cornerRadius === 12).length).toBe(4);
  });

  it("event details sheet, eventBackground, calendar icon, actions", async () => {
    const r = await setup({ ...both, days: 1, eventBackground: "rgba(0, 0, 0, .75)", locationLink: "https://example.com/?q=", showLocation: true });
    await press(r, "Sprint planning");
    expect(r.find("Modal").props.presented).toBe(true);
    expect(r.text()).toContain("Monday 15 June 2026, 11:00 - 12:00");
    expect(r.text()).toContain("Office");
    expect(r.findAll("Icon").map((i) => i.props.name)).toContain("mdi:briefcase");
    expect(r.findAll("HStack").some((n) => n.props.background === "#000000bf")).toBe(true);
    await r.dismiss(r.find("Modal"));
    await r.settle();
    expect(r.find("Modal").props.presented).toBe(false);
    const act = await setup({ ...card, days: 1, actions: { tap_action: { action: "navigate", navigation_path: "/lovelace/home" } } });
    await act.press(act.find("Pressable", (p) => p.props.accessibilityLabel === "Action"));
    await act.settle();
    expect(act.actions).toHaveLength(1);
    expect(act.find("Modal").props.presented).toBe(false);
    const fail = await setup({ ...card, days: 1, actions: { tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.desk" } } } }, { serviceError: "EFAILED" });
    await fail.press(fail.findAll("Pressable")[0]);
    await fail.settle();
    expect(fail.text()).toContain("!");
    expect(color("inherit")).toBeUndefined();
  });

  it("title, noCardBackground, updateInterval, errors", async () => {
    expect(await t({ ...card, title: "Family week", noCardBackground: true })).toContain("Family week");
    const r = await setup({ ...card, updateInterval: 60 });
    const n = r.requests.filter((q) => q.kind === "calendar").length;
    r.advance(61_000);
    await r.settle();
    expect(r.requests.filter((q) => q.kind === "calendar").length).toBeGreaterThan(n);
    expect(await t({ type: "custom:week-planner-card" })).toContain("No calendars are configured");
    const m = { ...manifest, permissions: { ...manifest.permissions, entities: { ...manifest.permissions.entities, sensitiveDomains: [] } } };
    expect(await t(card, { m })).toContain("isn't readable");
    expect(await t(card, { ents: { "calendar.family": "unavailable" } })).toContain("Breakfast");
  });

  it("works with the mock calendar generator", async () => {
    const r = await render(Card, { manifest, config: card, entities: entities() as never, calendars: mock.calendar.events, now: mock.NOW, locale: { language: "en", uses24h: true } });
    await r.settle();
    expect(r.text()).toContain("Workout");
  });

  it("a toggle action toggles any readable entity through homeassistant.toggle", async () => {
    const r = await setup({ ...card, days: 1, actions: { tap_action: { action: "toggle", entity: "light.desk" } } });
    await press(r, "Action");
    expect(manifest.permissions.services).toContain("homeassistant.toggle");
    expect(r.calls[0]).toMatchObject({ service: "toggle", target: { entity_id: "light.desk" } });
  });

  for (const s of stories) it(`story: ${s.name}`, async () => { await renderStory(Card, s, { manifest }); });
});
