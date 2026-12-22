import { describe, expect, it } from "vitest";
import { render, renderStory, mock } from "@homatic/testing";
import Card from "../src/index.tsx";
import { clock, colour, colourFor, formatValue, gap, hidden, nameOf } from "../src/model.ts";
import { strings } from "../src/strings.ts";
import stories from "../stories.tsx";
import { entities } from "./fixtures.ts";
import manifest from "../manifest.json" with { type: "json" };

const base = { type: "custom:multiple-entity-row", entity: "sensor.bedroom_temperature", name: "Bedroom" };
type R = Awaited<ReturnType<typeof render>>;
interface Opts { language?: string; ents?: Record<string, unknown>; manifest?: boolean; serviceError?: "EFAILED" }
const setup = (config: Record<string, unknown>, o: Opts = {}) =>
  render(Card, {
    ...(o.manifest === false ? {} : { manifest }),
    config: config as never, entities: (o.ents ?? entities) as never, locale: { language: o.language ?? "en", uses24h: true }, now: mock.NOW,
    ...(o.serviceError ? { serviceError: o.serviceError } : {}),
  });
const ctx = { now: mock.NOW, language: "en", uses24h: true, s: strings("en") };
const label = (r: R, l: string) => r.find("Pressable", (n) => n.props.accessibilityLabel === l);

describe("multiple-entity-row: main entity", () => {
  it("shows the name, the state with its unit and the icon", async () => {
    const r = await setup(base);
    expect(r.text()).toContain("Bedroom");
    expect(r.text()).toContain("21.5 °C");
  });

  it("name defaults to the friendly name; name: false hides it", async () => {
    const { name: _n, ...noName } = base;
    expect((await setup(noName)).text()).toContain("Bedroom temperature");
    expect((await setup({ ...base, name: false })).text()).not.toContain("Bedroom");
    expect(nameOf([{ type: "text", text: "Hello" }, { type: "entity" }], "Lamp")).toBe("Hello Lamp");
  });

  it("attribute shows an attribute instead of the state; unit overrides", async () => {
    const r = await setup({ type: base.type, entity: "vacuum.xiaomi", attribute: "battery_level", unit: "%" });
    expect(r.text()).toContain("80 %");
    expect((await setup({ ...base, unit: "°F" })).text()).toContain("21.5 °F");
    expect((await setup({ ...base, unit: false })).text()).not.toContain("°C");
  });

  it("icon, state_icon and image", async () => {
    expect((await setup({ ...base, icon: "mdi:fire" })).findAll("Icon")[0]!.props.name).toBe("mdi:fire");
    const r = await setup({ type: base.type, entity: "binary_sensor.back_door", state_icon: { off: "mdi:door-closed", on: "mdi:door-open" } });
    expect(r.findAll("Icon")[0]!.props.name).toBe("mdi:door-closed");
    const img = await setup({ ...base, image: "/local/me.png" });
    expect(img.find("Image").props.path).toBe("/local/me.png");
  });

  it("icon_color, color and state_color", async () => {
    expect((await setup({ ...base, icon_color: "#ff0000" })).findAll("Icon")[0]!.props.color).toBe("#ff0000");
    expect((await setup({ type: base.type, entity: "switch.livingroom_tv", color: "state" })).findAll("Icon")[0]!.props.color).toBe("accent");
    expect((await setup({ type: base.type, entity: "switch.livingroom_tv", color: "none" })).findAll("Icon")[0]!.props.color).toBe("secondary");
    expect((await setup({ type: base.type, entity: "switch.livingroom_tv", color: "deep-purple" })).findAll("Icon")[0]!.props.color).toBe("#673ab7");
    expect((await setup({ type: base.type, entity: "switch.livingroom_tv", state_color: { on: "red" } })).findAll("Icon")[0]!.props.color).toBe("#f44336");
    expect(colourFor({ state_color: false }, "on", undefined)).toBeUndefined();
    expect(colour("var(--x)")).toBeUndefined();
  });

  it("name_gap sets the space between icon and name", async () => {
    const r = await setup({ ...base, name_gap: "8px" });
    expect(r.findAll("HStack").some((h) => h.props.spacing === 8)).toBe(true);
    expect(gap("x")).toBeUndefined();
    expect(gap(500)).toBe(64);
  });

  it("toggle shows a switch instead of the state, and flips it", async () => {
    const r = await setup({ type: base.type, entity: "switch.livingroom_tv", name: "TV", toggle: true });
    await r.toggle(r.find("Toggle"), false);
    expect(r.calls).toEqual([{ domain: "switch", service: "toggle", data: {}, target: { entity_id: "switch.livingroom_tv" } }]);
    expect(r.text()).not.toContain("On");
  });

  it("show_state: false hides the main value; show_state_first orders it", async () => {
    const cfg = { ...base, entities: ["sensor.bedroom_max_temp"] };
    expect((await setup({ ...base, show_state: false })).text()).not.toContain("21.5");
    const text = (r: R) => r.text();
    expect(text(await setup(cfg)).indexOf("24.25")).toBeLessThan(text(await setup(cfg)).indexOf("21.5"));
    expect(text(await setup({ ...cfg, show_state_first: true })).indexOf("21.5")).toBeLessThan(text(await setup({ ...cfg, show_state_first: true })).indexOf("24.25"));
  });

  it("state_header sits above the main value", async () => {
    expect((await setup({ ...base, state_header: "current" })).text()).toContain("current");
  });

  it("column, align, wrap, reserve_header are layout options", async () => {
    const cfg = { ...base, entities: ["sensor.bedroom_max_temp"] };
    expect(await setup(cfg).then((r) => r.findAll("HStack").length)).toBeGreaterThan(await setup({ ...cfg, column: true }).then((r) => r.findAll("HStack").length) - 1);
    const top = await setup({ ...cfg, align: "top" });
    expect(top.findAll("HStack").some((h) => h.props.align === "top")).toBe(true);
    expect((await setup({ ...cfg, wrap: true, reserve_header: false })).text()).toContain("24.25");
  });

  it("default shows when the value is hidden, hide_unavailable hides", async () => {
    const ents = { ...entities, "sensor.bedroom_temperature": { state: "unavailable", attributes: { friendly_name: "Bedroom temperature" } } };
    expect((await setup({ ...base, hide_unavailable: true }, { ents })).text()).not.toContain("Unavailable");
    expect((await setup({ ...base, hide_unavailable: true, default: "n/a" }, { ents })).text()).toContain("n/a");
    expect((await setup(base, { ents })).text()).toContain("Unavailable");
  });

  it("an entity that doesn't exist shows a warning icon, or its default", async () => {
    const r = await setup({ ...base, entity: "sensor.gone" }, { ents: {} });
    expect(r.findAll("Icon").some((n) => n.props.name === "mdi:alert-circle-outline")).toBe(true);
    expect((await setup({ ...base, entity: "sensor.gone", default: "-" }, { ents: {} })).text()).toContain("-");
  });

  it("styles are ignored", async () => {
    expect((await setup({ ...base, styles: { width: "80px" } })).text()).toContain("21.5 °C");
  });

  it("name, icon, color and icon_color templates are rendered by Home Assistant", async () => {
    const r = await setup({ ...base, name: "Bedroom {{ states('sensor.bedroom_max_temp') }}", icon: "{{ 'mdi:fire' if is_state('switch.livingroom_tv', 'on') else 'mdi:snowflake' }}", icon_color: "{{ '#ff0000' }}" });
    expect(r.text()).toContain("Bedroom 24.25");
    expect(r.findAll("Icon")[0]!.props).toMatchObject({ name: "mdi:fire", color: "#ff0000" });
    await r.setEntity("switch.livingroom_tv", "off");
    expect(r.findAll("Icon")[0]!.props.name).toBe("mdi:snowflake");
    expect(r.requests.filter((q) => q.kind === "template")).toHaveLength(3);
  });

  it("only options that hold a template subscribe, with the owning entity as `entity`", async () => {
    const r = await setup({ ...base, name: "Static", entities: [{ entity: "sensor.bedroom_max_temp", name: "{{ entity }}" }] });
    const reqs = r.requests.filter((q) => q.kind === "template").map((q) => q.payload as { configPath: string; variables: { entity: string } });
    expect(reqs).toEqual([{ configPath: "entities[0].name", variables: { entity: "sensor.bedroom_max_temp" } }]);
    expect(r.text()).toContain("sensor.bedroom_max_temp");
  });

  it("template replaces the value; vars are passed to templates", async () => {
    const r = await setup({ ...base, vars: { factor: 2 }, entities: [{ entity: "sensor.bedroom_max_temp", name: "Max", template: "{{ states(entity) | round(0) }} min" }] });
    expect(r.text()).toContain("24 min");
    const payload = r.requests.find((q) => q.kind === "template")!.payload as { variables: Record<string, unknown> };
    expect(payload.variables).toEqual({ factor: 2, entity: "sensor.bedroom_max_temp" });
  });

  it("hide_if as a template, and hide_if.template", async () => {
    const t = (hide_if: unknown) => setup({ ...base, entities: [{ entity: "sensor.bedroom_max_temp", name: "Max", hide_if }] }).then((r) => r.text());
    expect(await t("{{ is_state('switch.livingroom_tv', 'on') }}")).not.toContain("24.25");
    expect(await t("{{ is_state('switch.livingroom_tv', 'off') }}")).toContain("24.25");
    expect(await t({ template: "{{ states('sensor.bedroom_max_temp') | float > 20 }}" })).not.toContain("24.25");
    expect(await t({ below: 1, template: "{{ false }}" })).toContain("24.25");
  });

  it("secondary_info as a template and its object form", async () => {
    expect((await setup({ ...base, secondary_info: "Now {{ states('sensor.bedroom_min_temp') }}" })).text()).toContain("Now 18");
    const r = await setup({ ...base, secondary_info: { template: "{{ 'x' ~ states('sensor.bedroom_min_temp') }}", name: "Min" } });
    expect(r.text()).toContain("Min: x18");
  });

  it("at most 8 templates are rendered; the rest are flagged", async () => {
    const entities9 = Array.from({ length: 9 }, (_, i) => ({ entity: "sensor.power", name: `{{ ${i} }}` }));
    const r = await setup({ ...base, entities: entities9 });
    expect(r.requests.filter((q) => q.kind === "template")).toHaveLength(8);
    expect(r.text()).toContain("`entities[8].name` is a template beyond the first 8");
  });

  it("a template that fails shows a note", async () => {
    const r = await setup({ ...base, name: "{% for x in y %}a{% endfor %}" });
    expect(r.text()).toContain("A template couldn't be rendered.");
  });

  it("wrap puts values that don't fit on further lines", async () => {
    const cfg = { ...base, entities: ["sensor.bedroom_min_temp", "sensor.bedroom_max_temp", "sensor.power", "sensor.bedroom_min_temp"] };
    const lines = (r: R) => r.findAll("VStack").filter((v) => v.props.align === "trailing" && v.children.every((c) => c.type === "HStack"));
    expect(lines(await setup(cfg))).toHaveLength(0);
    const w = await render(Card, { manifest, config: { type: "custom:multiple-entity-row", ...cfg, wrap: true } as never, entities: entities as never, layout: { width: 358 } });
    expect(lines(w)[0]!.children).toHaveLength(3); // five values, two per line
    const wide = await render(Card, { manifest, config: { type: "custom:multiple-entity-row", ...cfg, wrap: true } as never, entities: entities as never, layout: { width: 700 } });
    expect(lines(wide)).toHaveLength(0);
    await w.setLayout({ width: 700 });
    expect(lines(w)).toHaveLength(0);
  });
});

describe("multiple-entity-row: additional entities", () => {
  const cfg = { ...base, entities: ["sensor.bedroom_min_temp", { entity: "sensor.bedroom_max_temp", name: "Max" }, { entity: "vacuum.xiaomi", attribute: "battery_level", name: "Battery", unit: "%" }] };

  it("shows each with its header", async () => {
    const t = (await setup(cfg)).text();
    for (const x of ["Bedroom min temp", "18 °C", "Max", "24.25 °C", "Battery", "80 %"]) expect(t).toContain(x);
  });

  it("name: false hides the header; the entity key may be left out for the main entity", async () => {
    const r = await setup({ ...base, entities: [{ entity: "sensor.bedroom_min_temp", name: false }, { attribute: "friendly_name", name: "Self" }] });
    expect(r.text()).not.toContain("Bedroom min temp");
    expect(r.text()).toContain("Bedroom temperature");
    expect(r.text()).toContain("Self");
  });

  it("special attributes last-changed and last-updated", async () => {
    const ents = { ...entities, "sensor.bedroom_temperature": { state: "21", attributes: {}, last_changed: new Date(mock.NOW - 300_000).toISOString(), last_updated: new Date(mock.NOW - 60_000).toISOString() } };
    const r = await setup({ ...base, entities: [{ attribute: "last-changed", name: "c" }, { attribute: "last-updated", name: "u" }], secondary_info: "last-changed" }, { ents });
    expect(r.text()).toContain("5 minutes ago");
    expect(r.text()).toContain("1 minute ago");
  });

  it("icon: true shows an icon, tappable; toggle: true a switch", async () => {
    const r = await setup({ ...base, entities: [{ entity: "switch.livingroom_light", icon: true, tap_action: { action: "none" } }, { entity: "switch.livingroom_tv", toggle: true, name: "tv" }] });
    expect(r.findAll("Icon").length).toBeGreaterThan(1);
    await r.toggle(r.find("Toggle"), false);
    expect(r.calls.map((c) => `${c.domain}.${c.service}`)).toEqual(["switch.toggle"]);
  });

  it("color, state_color and icon_color on an additional entity colour its icon or text", async () => {
    const r = await setup({ ...base, entities: [{ entity: "switch.livingroom_tv", icon: true, color: "red" }, { entity: "switch.livingroom_tv", name: "t", state_color: { on: "#00ff00" } }] });
    expect(r.findAll("Icon").some((n) => n.props.color === "#f44336")).toBe(true);
    expect(r.findAll("Text").some((n) => n.props.color === "#00ff00")).toBe(true);
  });

  it("hide_unavailable and hide_if hide a value; default replaces it", async () => {
    const ents = { ...entities, "sensor.bedroom_min_temp": { state: "unavailable", attributes: { friendly_name: "Bedroom min temp" } } };
    const t = (config: Record<string, unknown>) => setup({ ...base, entities: [config] }, { ents }).then((r) => r.text());
    expect(await t({ entity: "sensor.bedroom_min_temp", hide_unavailable: true })).not.toContain("Bedroom min");
    expect(await t({ entity: "sensor.bedroom_min_temp", hide_unavailable: true, default: "gone" })).toContain("gone");
    expect(await t({ entity: "sensor.bedroom_max_temp", hide_if: { above: 20 } })).not.toContain("24.25");
    expect(await t({ entity: "sensor.bedroom_max_temp", hide_if: { below: 20 } })).toContain("24.25");
    expect(await t({ entity: "switch.livingroom_tv", hide_if: "on" })).not.toContain("livingroom");
    expect(await t({ entity: "sensor.bedroom_max_temp", hide_if: { entity: "switch.livingroom_tv", value: "on" } })).not.toContain("24.25");
    expect(await t({ entity: "sensor.bedroom_max_temp", hide_if: { entity: "switch.livingroom_tv", value: "off" } })).toContain("24.25");
    expect(await t({ entity: "sensor.bedroom_max_temp", hide_if: ["x", "24.25"] })).not.toContain("24.25");
    expect(hidden({ template: "{{ true }}" }, "1", () => ({} as never))).toBe(false);
  });

  it("an attribute that is missing counts as unavailable for hide_unavailable", async () => {
    const t = (config: Record<string, unknown>) => setup({ ...base, entities: [config] }).then((r) => r.text());
    expect(await t({ entity: "sensor.bedroom_max_temp", attribute: "nope", hide_unavailable: true, name: "nope" })).not.toContain("nope");
    expect(await t({ entity: "sensor.bedroom_max_temp", attribute: "nope", name: "nope" })).toContain("?");
  });

  it("timers count down, show paused time, or their state", async () => {
    const r = await setup({ ...base, entities: ["timer.pasta", "timer.egg"] });
    expect(r.text()).toContain("02:05");
    expect(r.text()).toContain("01:30 (Paused)");
    expect(clock(3725)).toBe("1:02:05");
  });

  it("more than 12 additional values are cut", async () => {
    const r = await setup({ ...base, entities: Array.from({ length: 20 }, () => "sensor.power") });
    expect(r.findAll("Text").filter((n) => r.text(n) === "1500 W")).toHaveLength(12);
  });
});

describe("multiple-entity-row: formats", () => {
  const f = (v: unknown, format: string) => formatValue(v, format, ctx);
  it("number formats", () => {
    expect(f("1500", "kilo")).toBe("1.5");
    expect(f("2500000", "mega")).toBe("2.5");
    expect(f("0.2", "milli")).toBe("200");
    expect(f("1500", "kilo3")).toBe("1.500");
    expect(f("18.1234", "precision3")).toBe("18.123");
    expect(f("5", "invert")).toBe("-5");
    expect(f("128", "brightness")).toBe("50 %");
    expect(f("0.25", "percent")).toBe("25 %");
    expect(f("70", "position")).toBe("30");
    expect(f("20", "celsius_to_fahrenheit")).toBe("68");
    expect(f("68", "fahrenheit_to_celsius")).toBe("20");
    expect(f("18.123", "invert, precision3")).toBe("-18.123");
    expect(f("1500", "invert, kilo3")).toBe("-1.500");
    expect(f("abc", "kilo")).toBeUndefined();
  });
  it("duration formats", () => {
    expect(f("20330", "duration")).toBe("5:38:50");
    expect(f("20330000", "duration-m")).toBe("5:38:50");
    expect(f("1.5", "duration-h")).toBe("1:30:00");
  });
  it("text formats", () => {
    expect(f("hello world", "upper")).toBe("HELLO WORLD");
    expect(f("Hello", "lower")).toBe("hello");
    expect(f("hello", "capitalize")).toBe("Hello");
    expect(f("hello big world", "title")).toBe("Hello Big World");
  });
  it("time formats", () => {
    const iso = new Date(mock.NOW - 5 * 60_000).toISOString();
    expect(f(iso, "relative")).toBe("5 minutes ago");
    expect(f(iso, "total")).toBe("5 minutes");
    expect(f(iso, "date")).toMatch(/\d/);
    expect(f(iso, "time")).toMatch(/\d\d:\d\d/);
    expect(f(iso, "datetime")).toMatch(/\d.*\d\d:\d\d/);
    expect(f("nope", "relative")).toBeUndefined();
    expect(f("x", "unknown-format")).toBeUndefined();
  });
  it("format applies to the main state and to extra entities", async () => {
    const r = await setup({ type: base.type, entity: "sensor.power", format: "kilo", unit: "kW", entities: [{ entity: "sensor.bedroom_max_temp", format: "precision0" }] });
    expect(r.text()).toContain("1.5 kW");
    expect(r.text()).toContain("24 °C");
  });
});

describe("multiple-entity-row: secondary_info and actions", () => {
  it("secondary_info as text, keyword and object", async () => {
    expect((await setup({ ...base, secondary_info: "Some text" })).text()).toContain("Some text");
    expect((await setup({ ...base, secondary_info: "entity-id" })).text()).toContain("sensor.bedroom_temperature");
    expect((await setup({ type: base.type, entity: "light.living_room", secondary_info: "brightness" })).text()).toContain("50 %");
    const r = await setup({ type: base.type, entity: "vacuum.xiaomi", secondary_info: { attribute: "battery_level", name: "Battery", unit: "%" } });
    expect(r.text()).toContain("Battery: 80 %");
    const o = await setup({ ...base, secondary_info: { entity: "sensor.bedroom_max_temp", format: "precision0" } });
    expect(o.text()).toContain("24 °C");
    const h = await setup({ ...base, secondary_info: { entity: "sensor.bedroom_max_temp", hide_if: { above: 20 } } });
    expect(h.text()).not.toContain("24");
  });

  it("tapping the row or a value opens more-info of its entity by default", async () => {
    const r = await setup({ ...base, entities: ["sensor.bedroom_max_temp"] });
    await r.press(label(r, "Bedroom"));
    await r.press(label(r, "Bedroom max temp"));
    expect(r.actions).toEqual([
      { action: { action: "more-info" }, entity: "sensor.bedroom_temperature" },
      { action: { action: "more-info" }, entity: "sensor.bedroom_max_temp" },
    ]);
  });

  it("tap_action toggle, navigate and none", async () => {
    const r = await setup({ type: base.type, entity: "light.living_room", name: "L", tap_action: { action: "toggle" } });
    await r.press(label(r, "L"));
    expect(r.calls.map((c) => `${c.domain}.${c.service}`)).toEqual(["light.toggle"]);
    const n = await setup({ ...base, tap_action: { action: "navigate", navigation_path: "/lovelace/1" } });
    await n.press(label(n, "Bedroom"));
    expect(n.actions[0]!.action).toMatchObject({ action: "navigate" });
    const none = await setup({ ...base, tap_action: { action: "none" } });
    await none.press(label(none, "Bedroom"));
    expect(none.actions).toEqual([]);
  });

  it("hold and double tap actions run on a long press and a double tap", async () => {
    const r = await setup({ type: base.type, entity: "light.living_room", name: "L", hold_action: { action: "toggle" }, double_tap_action: { action: "more-info" } });
    await r.longPress(label(r, "L"));
    expect(r.calls.map((c) => c.service)).toEqual(["toggle"]);
    await r.doubleTap(label(r, "L"));
    expect(r.actions.map((a) => a.action)).toEqual([{ action: "toggle" }, { action: "more-info" }]);
  });

  it("without a hold_action a long press runs the tap action", async () => {
    const r = await setup({ type: base.type, entity: "light.living_room", name: "L", tap_action: { action: "toggle" } });
    await r.longPress(label(r, "L"));
    expect(r.calls.map((c) => c.service)).toEqual(["toggle"]);
  });

  it("call-service actions named in the config run, and a failed call doesn't break the row", async () => {
    const cfg = { ...base, tap_action: { action: "perform-action", perform_action: "script.turn_off", target: { entity_id: "sensor.bedroom_temperature" } } };
    const r = await setup(cfg);
    await r.press(label(r, "Bedroom"));
    expect(r.calls.map((c) => `${c.domain}.${c.service}`)).toEqual(["script.turn_off"]);
    const f = await setup(cfg, { serviceError: "EFAILED" });
    await f.press(label(f, "Bedroom"));
    expect(f.text()).toContain("21.5 °C");
  });

  it("a failed toggle doesn't break the row", async () => {
    const r = await setup({ type: base.type, entity: "switch.livingroom_tv", toggle: true }, { serviceError: "EFAILED" });
    await r.toggle(r.find("Toggle"), false);
    expect(r.findAll("Toggle")).toHaveLength(1);
  });
});

describe("multiple-entity-row: errors and housekeeping", () => {
  it("needs an entity; entities must be a list", async () => {
    expect((await setup({ type: base.type })).text()).toContain("needs an `entity`");
    expect((await setup({ ...base, entities: "x" })).text()).toContain("must be a list");
  });
  it("ignores items that are neither ids nor objects", async () => {
    expect((await setup({ ...base, entities: [42, null, "sensor.bedroom_min_temp"] })).text()).toContain("18 °C");
  });
  it("speaks Hungarian when the app does", async () => {
    expect((await setup({ type: base.type }, { language: "hu" })).text()).toContain("Ehhez a sorhoz");
    expect((await setup({ type: base.type, entity: "switch.livingroom_tv" }, { language: "hu" })).text()).toContain("Be");
  });
  it("leaves nothing behind", async () => {
    const r = await setup({ ...base, entities: ["timer.pasta"] });
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
  });
  for (const s of stories) it(`story: ${s.name}`, async () => { await renderStory(Card, s, { manifest }); });
});
