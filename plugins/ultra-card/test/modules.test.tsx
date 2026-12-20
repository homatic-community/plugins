import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { card, entities, manifest, mod } from "./fixtures.ts";

type O = Record<string, JSONValue>;
type Opts = Parameters<typeof render>[1];
type R = Awaited<ReturnType<typeof render>>;
const one = (m: O, extra: Partial<NonNullable<Opts>> = {}) =>
  render(Card, { manifest, entities: entities() as never, locale: { language: "en", uses24h: true }, history: mock.history.auto, forecasts: mock.forecast, config: card([m]) as never, ...extra });
const label = (r: R, l: string) => r.find("Pressable", (n) => n.props.accessibilityLabel === l);
const svc = (r: R) => r.calls.map((c) => `${c.domain}.${c.service} ${JSON.stringify(c.data)} ${JSON.stringify(c.target ?? null)}`);

describe("content modules", () => {
  it("text: icon before/after, alignment, rich text", async () => {
    const r = await one(mod("text", { rich_text_content: "<p>Hello <b>you</b></p>", icon: "mdi:star", icon_position: "after", alignment: "right", font_size: 18 }));
    expect(r.text()).toBe("Hello you");
    const h = r.find("HStack", (n) => n.props.spacing === 8);
    expect(h.children.map((c) => c.type)).toEqual(["Spacer", "Text", "Icon"]);
    expect(r.find("Text").props).toMatchObject({ size: 18, alignment: "trailing" });
  });
  it("separator: title, styles, blank", async () => {
    const r = await one(mod("separator", { show_title: true, title: "Lights", separator_style: "dotted", thickness: 2 }));
    expect(r.text()).toBe("Lights");
    expect(r.findAll("Path")).toHaveLength(2);
    expect((await one(mod("separator", { separator_style: "blank", thickness: 20 }))).find("VStack", (n) => n.props.height === 20)).toBeTruthy();
  });
  it("image: /local/, entity, unsupported remote URL", async () => {
    expect((await one(mod("image", { image_type: "url", image: "/local/x.jpg" }))).find("Image").props.path).toBe("/local/x.jpg");
    expect((await one(mod("image", { image_type: "entity", image_entity: "camera.driveway" }))).find("Image").props.entity).toBe("camera.driveway");
    const remote = await one(mod("image", { image_type: "url", image: "https://example.com/x.png" }));
    expect(remote.findAll("Image")).toHaveLength(0);
    expect(remote.text()).toContain("https://example.com/x.png");
  });
  it("markdown with a template", async () => {
    const r = await one(mod("markdown", { markdown_content: "# Hi\n- Temp {{ states('sensor.temperature') }}" }));
    expect(r.text()).toContain("Hi");
    expect(r.text()).toContain("Temp 21.6");
  });
  it("clock and native cards", async () => {
    expect((await one(mod("clock", { time_format: "24", timezone: "UTC", show_date: false }))).find("Text").props.monospacedDigit).toBe(true);
    const r = await one(mod("native_card", { card_config: { type: "entities", entities: ["light.kitchen"] } }), { childCards: { "layout.rows[0].columns[0].modules[0].card_config": "Kitchen card" } });
    expect(r.childCard(r.find("ChildCard")).text).toBe("Kitchen card");
    expect((await one(mod("external_card", { card_type: "custom:x" }))).text()).toContain("Card config without a type: custom:x");
  });
  it("camera snapshot refreshes; unavailable shows a placeholder", async () => {
    const r = await one(mod("camera", { entity: "camera.driveway", refresh_interval: 30 }));
    expect(r.find("Image").props).toMatchObject({ entity: "camera.driveway", refreshSeconds: 30 });
    expect(r.text()).toContain("Driveway");
    const off = await one(mod("camera", { entity: "camera.driveway" }), { entities: { ...entities(), "camera.driveway": "unavailable" } as never });
    expect(off.text()).toContain("Unavailable");
  });
});

describe("data modules", () => {
  it("icon: active colours and icons, custom texts, tap toggles", async () => {
    const r = await one(mod("icon", { icons: [{ id: "a", entity: "light.living_room", icon_inactive: "mdi:lightbulb-outline", icon_active: "mdi:lightbulb", active_icon_color: "#ffaa00", custom_active_state_text: "Shining" }, { id: "b", entity: "light.kitchen", icon_inactive: "mdi:lightbulb-outline" }] }));
    const icons = r.findAll("Icon");
    expect(icons.map((i) => [i.props.name, i.props.color])).toEqual([["mdi:lightbulb", "#ffaa00"], ["mdi:lightbulb-outline", "secondary"]]);
    expect(r.text()).toContain("Shining");
    await r.press(label(r, "Kitchen"));
    expect(svc(r)).toEqual(['light.toggle {} {"entity_id":"light.kitchen"}']);
  });
  it("icon: per-icon unified template", async () => {
    const r = await one(mod("icon", { icons: [{ id: "a", entity: "sensor.temperature", unified_template_mode: true, unified_template: "{\"icon\": \"mdi:fire\", \"icon_color\": \"red\", \"state\": \"{{ states('sensor.temperature') }} deg\"}" }] }));
    expect(r.find("Icon").props).toMatchObject({ name: "mdi:fire", color: "#ff0000" });
    expect(r.text()).toContain("21.6 deg");
  });
  it("info: attribute, hidden parts, legacy click action", async () => {
    const r = await one(mod("info", { info_entities: [{ id: "a", entity: "light.living_room", attribute: "brightness", name: "Level", show_icon: false, click_action: "toggle" }] }));
    expect(r.text()).toBe("Level180");
    expect(r.findAll("Icon")).toHaveLength(0);
    await r.press(label(r, "Level"));
    expect(r.calls).toHaveLength(1);
  });
  it("bar: fill width, value label, sides, scale", async () => {
    const r = await one(mod("bar", { entity: "sensor.phone_battery", show_value: true, height: 24, left_enabled: true, left_title: "Phone", left_entity: "sensor.phone_battery", show_scale: true }));
    expect(r.text()).toContain("76 %");
    expect(r.text()).toContain("Phone");
    const fill = r.find("VStack", (n) => n.props.background === "accent" && n.props.height === 24);
    expect(fill.props.width).toBe(Math.round(342 * 0.76));
    expect(r.text()).toContain("100");
  });
  it("bar: range span with a current marker", async () => {
    const r = await one(mod("bar", { entity: "sensor.humidity", percentage_type: "range", range_start_entity: "counter.coffees", range_end_entity: "sensor.humidity", range_current_entity: "input_number.target", range_current_color: "#ff0000", height: 20 }));
    expect(r.text()).toContain("3–48%");
    expect(r.find("VStack", (n) => n.props.background === "#ff0000").props.offsetX).toBe(Math.round(342 * 0.4) - 1);
    expect(r.find("VStack", (n) => n.props.background === "accent").props).toMatchObject({ width: Math.round(342 * 0.48) - Math.round(342 * 0.03), offsetX: Math.round(342 * 0.03) });
  });
  it("icon: per-icon user visibility", async () => {
    const r = await one(mod("icon", { icons: [{ id: "a", entity: "light.kitchen", name: "Mine", user_visibility: { mode: "show", users: ["Anna"] } }, { id: "b", entity: "switch.coffee", name: "Not mine", user_visibility: { mode: "hide", users: ["Anna"] } }] }));
    expect(r.text()).toContain("Mine");
    expect(r.text()).not.toContain("Not mine");
  });
  it("image: legacy single_click_action", async () => {
    const r = await one(mod("image", { image_type: "url", image: "/local/x.jpg", single_click_action: "navigate", single_navigation_path: "/lovelace/garden" }));
    await r.press(r.find("Pressable"));
    expect(r.actions[0]!.action).toEqual({ action: "navigate", navigation_path: "/lovelace/garden" });
  });
  it("gauge: value, segments colour, pointer", async () => {
    const r = await one(mod("gauge", { entity: "sensor.power", max_value: 3000, gauge_color_mode: "segments", segments: [{ id: "a", from: 0, to: 1000, color: "#00ff00" }, { id: "b", from: 1000, to: 3000, color: "#ff0000" }], pointer_enabled: true }));
    expect(r.text()).toContain("1240 W");
    const strokes = r.findAll("Path").map((p) => p.props.stroke);
    expect(strokes).toContain("#ff0000");
    expect(r.findAll("Path").some((p) => p.props.fill === "primary")).toBe(true);
  });
  it("graphs: history chart, pie, forecast", async () => {
    const line = await one(mod("graphs", { chart_type: "area", time_period: "12h", entities: [{ id: "a", entity: "sensor.temperature" }] }));
    const chart = line.find("Chart");
    expect(chart.props.kind).toBe("area");
    expect((chart.props.series as { y: unknown[] }[])[0]!.y.length).toBeGreaterThan(5);
    expect(line.requests.find((q) => q.kind === "history")!.payload).toMatchObject({ hours: 12 });
    const pie = await one(mod("graphs", { chart_type: "pie", entities: [{ id: "a", entity: "sensor.power" }, { id: "b", entity: "sensor.humidity" }] }));
    expect(pie.findAll("Path")).toHaveLength(2);
    const fc = await one(mod("graphs", { data_source: "forecast", forecast_entity: "weather.home", entities: [{ id: "a", entity: "weather.home", forecast_attribute: "temperature" }] }));
    expect(fc.find("Chart").props.xKind).toBe("time");
  });
  it("weather and status summary", async () => {
    const w = await one(mod("weather", { weather_entity: "weather.home", forecast_count: 3 }));
    expect(w.findAll("Icon").length).toBe(4);
    const s = await one(mod("status_summary", { title: "Doors", entities: [{ id: "a", entity: "binary_sensor.front_door", color_mode: "state", state_colors: { off: "#00ff00" } }] }));
    expect(s.text()).toContain("Doors");
    expect(s.text()).toContain("Closed");
    expect(s.find("Icon").props.color).toBe("#00ff00");
  });
  it("todo list: items from todo.get_items, check off, add", async () => {
    const r = await one(mod("todo_list", { entity: "todo.shopping" }), { serviceResponses: { "todo.get_items": { "todo.shopping": { items: [{ uid: "1", summary: "Milk", status: "needs_action" }] } } } });
    await r.settle();
    expect(r.text()).toContain("Milk");
    await r.press(label(r, "Milk"));
    await r.type(r.find("TextField"), "Eggs", { submit: true });
    expect(svc(r).filter((x) => !x.startsWith("todo.get_items"))).toEqual(['todo.update_item {"item":"1","status":"completed"} {"entity_id":"todo.shopping"}', 'todo.add_item {"item":"Eggs"} {"entity_id":"todo.shopping"}']);
  });
});

describe("controls", () => {
  it("button runs its action; entity state colours", async () => {
    const r = await one(mod("button", { label: "Coffee", background_color_entity: "switch.coffee", background_state_colors: { off: "#333333" }, tap_action: { action: "toggle", entity: "switch.coffee" } }));
    expect(r.find("HStack", (n) => n.props.background === "#333333")).toBeTruthy();
    await r.press(label(r, "Coffee"));
    expect(svc(r)).toEqual(['switch.toggle {} {"entity_id":"switch.coffee"}']);
  });
  it("spinbox: steps the entity, local value without one", async () => {
    const r = await one(mod("spinbox", { entity: "input_number.target", step: 5, min_value: 0, max_value: 100 }));
    await r.press(label(r, "Increase"));
    expect(svc(r)).toEqual(['input_number.set_value {"value":45} {"entity_id":"input_number.target"}']);
    const local = await one(mod("spinbox", { value: 3, min_value: 0, max_value: 5, step: 1 }));
    await local.press(label(local, "Increase"));
    expect(local.text()).toContain("4");
    expect(local.calls).toEqual([]);
  });
  it("dropdown: entity options and manual actions", async () => {
    const r = await one(mod("dropdown", { source_mode: "entity", source_entity: "input_select.mode" }));
    await r.pick(r.find("Picker"), "Night");
    expect(svc(r)).toEqual(['input_select.select_option {"option":"Night"} {"entity_id":"input_select.mode"}']);
    const m = await one(mod("dropdown", { options: [{ id: "o1", label: "Kitchen", action: { action: "navigate", navigation_path: "/lovelace/kitchen" } }] }));
    expect(m.find("Picker").props.value).toBe("__none");
    await m.pick(m.find("Picker"), "o1");
    expect(m.actions[0]!.action).toMatchObject({ action: "navigate", navigation_path: "/lovelace/kitchen" });
    expect(m.find("Picker").props.value).toBe("o1");
  });
  it("toggle: active point follows the entity, tap runs the point's action", async () => {
    const r = await one(mod("toggle", { tracking_entity: "input_select.mode", toggle_points: [{ id: "h", label: "Home" }, { id: "a", label: "Away", tap_action: { action: "more-info", entity: "input_select.mode" } }] }));
    expect(label(r, "Home").props.backgroundOpacity).toBe(1);
    await r.press(label(r, "Away"));
    expect(r.actions[0]!.action.action).toBe("more-info");
    await r.setEntity("input_select.mode", "Away");
    expect(label(r, "Away").props.backgroundOpacity).toBe(1);
  });
  it("slider control: brightness and position calls on release", async () => {
    const r = await one(mod("slider_control", { bars: [{ id: "a", type: "brightness", entity: "light.living_room", name: "Bright" }] }));
    await r.slide(r.find("Slider"), 40);
    expect(svc(r)).toEqual(['light.turn_on {"brightness_pct":40} {"entity_id":"light.living_room"}']);
  });
  it("light presets call light services on their entities", async () => {
    const r = await one(mod("light", { presets: [{ id: "p", name: "Dim", entities: ["light.living_room", "light.kitchen"], brightness: 50 }] }));
    await r.press(label(r, "Dim"));
    expect(svc(r)).toEqual(['light.turn_on {"brightness":50} {"entity_id":["light.living_room","light.kitchen"]}']);
  });
  it("climate: target steps, modes", async () => {
    const r = await one(mod("climate", { entity: "climate.living_room" }));
    await r.press(label(r, "Increase"));
    expect(svc(r)[0]).toMatch(/^climate.set_temperature \{"temperature":22.5\}/);
    await r.press(label(r, "Off"));
    expect(svc(r)[1]).toMatch(/^climate.set_hvac_mode \{"hvac_mode":"off"\}/);
  });
  it("cover, fan, humidifier", async () => {
    const c = await one(mod("cover", { entity: "cover.living_room_blinds" }));
    await c.press(label(c, "Open"));
    expect(svc(c)).toEqual(['cover.open_cover {} {"entity_id":"cover.living_room_blinds"}']);
    const f = await one(mod("fan", { entity: "fan.bedroom", show_speed_steppers: true }));
    await f.press(label(f, "Decrease"));
    expect(svc(f)[0]).toMatch(/^fan.set_percentage \{"percentage":32.67/);
    await f.toggle(f.find("Toggle", (n) => n.props.accessibilityLabel === "Oscillate"), false);
    expect(svc(f)[1]).toBe('fan.oscillate {"oscillating":false} {"entity_id":"fan.bedroom"}');
    const h = await one(mod("humidifier", { entity: "humidifier.bedroom" }));
    await h.slide(h.find("Slider"), 50);
    expect(svc(h)).toEqual(['humidifier.set_humidity {"humidity":50} {"entity_id":"humidifier.bedroom"}']);
  });
  it("lock: PIN checked locally before unlocking", async () => {
    const r = await one(mod("lock", { entity: "lock.front_door", unlock_style: "pin", unlock_pin: "1234" }));
    await r.press(label(r, "Unlock"));
    await r.type(r.find("TextField"), "0000", { submit: true });
    expect(r.calls).toEqual([]);
    expect(r.text()).toContain("Failed (PIN)");
    await r.press(label(r, "Unlock"));
    await r.type(r.find("TextField"), "1234", { submit: true });
    expect(svc(r)).toEqual(['lock.unlock {} {"entity_id":"lock.front_door"}']);
  });
  it("media player: transport and volume", async () => {
    const r = await one(mod("media_player", { entity: "media_player.living_room" }));
    expect(r.text()).toContain("Mock Song");
    await r.press(label(r, "Pause"));
    await r.slide(r.find("Slider", (n) => n.props.accessibilityLabel === "Volume"), 20);
    expect(svc(r)).toEqual(['media_player.media_play_pause {} {"entity_id":"media_player.living_room"}', 'media_player.volume_set {"volume_level":0.2} {"entity_id":"media_player.living_room"}']);
    const hidden = await one(mod("media_player", { entity: "media_player.living_room", auto_hide_when_off: true }), { entities: { ...entities(), "media_player.living_room": "off" } as never });
    expect(hidden.text()).toBe("");
  });
  it("timer: local countdown runs its action at zero; timer entities use services", async () => {
    const r = await one(mod("timer", { duration_seconds: 5, on_expire_action: { action: "toggle", entity: "switch.coffee" } }));
    expect(r.text()).toContain("00:05");
    await r.press(label(r, "Start"));
    for (let i = 0; i < 7; i++) await r.advance(1000);
    expect(svc(r)).toEqual(['switch.toggle {} {"entity_id":"switch.coffee"}']);
    expect(r.text()).toContain("Time's up");
    const t = await one(mod("timer", { timer_entity: "timer.laundry" }));
    expect(t.text()).toContain("45:00");
    await t.press(label(t, "Start"));
    expect(svc(t)).toEqual(['timer.start {} {"entity_id":"timer.laundry"}']);
  });
  it("helper inputs", async () => {
    const r = await render(Card, { manifest, entities: entities() as never, config: card([
      mod("boolean_input", { entity: "input_boolean.guest_mode" }, "1"), mod("button_input", { entity: "input_button.doorbell", button_label: "Ring" }, "2"),
      mod("counter_input", { entity: "counter.coffees" }, "3"), mod("number_input", { entity: "input_number.target" }, "4"),
      mod("select_input", { entity: "input_select.mode" }, "5"), mod("text_input", { entity: "input_text.note" }, "6"),
      mod("datetime_input", { entity: "input_datetime.alarm" }, "7"), mod("color_input", { entity: "light.living_room" }, "8"),
    ]) as never });
    await r.toggle(r.find("Toggle"), false);
    await r.press(label(r, "Ring"));
    await r.press(label(r, "Increase"));
    await r.type(r.find("TextField", (n) => n.props.keyboard === "number"), "55", { submit: true });
    await r.pick(r.find("Picker"), "Away");
    await r.type(r.find("TextField", (n) => n.props.keyboard !== "number"), "Bread", { submit: true });
    await r.pick(r.find("DatePicker"), "08:15");
    await r.press(label(r, "#ff3b30"));
    expect(svc(r)).toEqual([
      'input_boolean.toggle {} {"entity_id":"input_boolean.guest_mode"}',
      'input_button.press {} {"entity_id":"input_button.doorbell"}',
      'counter.increment {} {"entity_id":"counter.coffees"}',
      'input_number.set_value {"value":55} {"entity_id":"input_number.target"}',
      'input_select.select_option {"option":"Away"} {"entity_id":"input_select.mode"}',
      'input_text.set_value {"value":"Bread"} {"entity_id":"input_text.note"}',
      'input_datetime.set_datetime {"time":"08:15"} {"entity_id":"input_datetime.alarm"}',
      'light.turn_on {"rgb_color":[255,59,48]} {"entity_id":"light.living_room"}',
    ]);
  });
});

describe("layout modules", () => {
  it("horizontal and vertical containers", async () => {
    const r = await one(mod("horizontal", { gap: 4, modules: [mod("text", { text: "L" }, "a"), mod("vertical", { modules: [mod("text", { text: "R1" }, "b"), mod("text", { text: "R2" }, "c")] }, "v")] }));
    expect(r.text()).toBe("LR1R2");
  });
  it("stack overlay places layers by anchor", async () => {
    const r = await one(mod("stack", { aspect_ratio: "1:1", modules: [mod("text", { text: "corner", stack_layer: { anchor: "top-right", offset_x: "-8px" } })] }));
    expect(r.find("ZStack", (n) => n.props.align === "topTrailing")).toBeTruthy();
    expect(r.find("VStack", (n) => n.props.offsetX === -8)).toBeTruthy();
  });
  it("grid layout spans and scroll rows", async () => {
    const g = await one(mod("grid_layout", { columns: 3, gap: 0, item_spans: { w: { columns: 2 } }, modules: [mod("text", { text: "wide" }, "w"), mod("text", { text: "x" }, "x")] }));
    expect(g.findAll("VStack").map((v) => v.props.width)).toEqual(expect.arrayContaining([228, 114]));
    const s = await one(mod("scroll_row", { item_width: "100px", modules: [mod("text", { text: "a" }, "a"), mod("text", { text: "b" }, "b")] }));
    expect(s.find("ScrollView").props.axis).toBe("horizontal");
  });
  it("state switcher shows the first match, else the fallback", async () => {
    const r = await one(mod("state_switcher", { fallback_mode: "last", modules: [
      // Nested modules' condition entities are 7 levels deep (not grantable); templates work at any depth.
      mod("text", { text: "coffee", display_mode: "every", display_conditions: [{ id: "c", type: "template", template: "{{ is_state('switch.coffee', 'on') }}" }] }, "a"),
      mod("text", { text: "idle" }, "b"),
    ] }));
    expect(r.text()).toBe("idle");
    await r.setEntity("switch.coffee", "on");
    expect(r.text()).toBe("coffee");
  });
  it("flip card, accordion, tabs, carousel", async () => {
    const f = await one(mod("flip_card", { modules: [mod("text", { text: "front" }, "a"), mod("text", { text: "back" }, "b")] }));
    await f.press(f.find("Pressable"));
    expect(f.text()).toBe("back");
    const a = await one(mod("accordion", { title_text: "More", modules: [mod("text", { text: "inside" }, "a")] }));
    expect(a.text()).toBe("More");
    await a.press(label(a, "More"));
    expect(a.text()).toBe("Moreinside");
    const auto = await one(mod("accordion", { title_text: "Auto", open_mode: "every", open_conditions: [{ id: "c", type: "entity_state", entity: "switch.coffee", value: "on" }], modules: [mod("text", { text: "open" }, "a")] }));
    expect(auto.text()).toBe("Auto");
    await auto.setEntity("switch.coffee", "on");
    expect(auto.text()).toBe("Autoopen");
    const t = await one(mod("tabs", { sections: [{ id: "1", title: "One", modules: [mod("text", { text: "first" }, "a")] }, { id: "2", title: "Two", modules: [mod("text", { text: "second" }, "b")] }] }));
    expect(t.text()).toBe("OneTwofirst");
    await t.press(label(t, "Two"));
    expect(t.text()).toBe("OneTwosecond");
    const c = await one(mod("slider", { modules: [mod("text", { text: "p1" }, "a"), mod("pagebreak", {}, "pb"), mod("text", { text: "p2" }, "b")] }));
    expect(c.text()).toContain("p1");
    await c.press(label(c, "Next"));
    expect(c.text()).toContain("p2");
    await c.swipe(c.find("Swipe"), "right");
    expect(c.text()).toContain("p1");
  });
  it("popup opens its modules in a sheet after a tap", async () => {
    const r = await one(mod("popup", { title_text: "Details", trigger_button_text: "Open", modules: [mod("text", { text: "in sheet" }, "a")] }));
    expect(r.find("Modal").props.presented).toBe(false);
    await r.press(label(r, "Details"));
    expect(r.find("Modal").props.presented).toBe(true);
    expect(r.text()).toContain("in sheet");
    await r.dismiss(r.find("Modal"));
    expect(r.find("Modal").props.presented).toBe(false);
  });
  it("popup closes itself with auto_close_timer", async () => {
    const r = await one(mod("popup", { title_text: "Timed", auto_close_timer_enabled: true, auto_close_timer_seconds: 1, modules: [mod("text", { text: "soon gone" }, "a")] }));
    await r.press(label(r, "Timed"));
    expect(r.find("Modal").props.presented).toBe(true);
    await new Promise((res) => setTimeout(res, 1100));
    await r.settle();
    expect(r.find("Modal").props.presented).toBe(false);
  });
});
