import { describe, expect, it } from "vitest";
import { render, renderStory, mock } from "@homatic/testing";
import Card from "../src/index.tsx";
import { renderLocal, evalExpr, renderDeep } from "../src/tmpl.ts";
import { isChecked, parseOptionList, planAction, readValue, autofillAction } from "../src/model.ts";
import stories from "../stories.tsx";
import { entities } from "./fixtures.ts";
import manifest from "../manifest.json" with { type: "json" };

type R = Awaited<ReturnType<typeof render>>;
interface Opts { language?: string; ents?: Record<string, unknown>; serviceError?: "EFAILED" | "EDENIED"; templates?: Record<string, string>; layout?: { width: number } }
const feature = (entries: unknown[], extra: Record<string, unknown> = {}, o: Opts = {}) =>
  render(Card, {
    manifest, config: { type: "custom:service-call", entity: "light.ceiling", entries, ...extra } as never,
    entities: (o.ents ?? entities) as never, now: mock.NOW, locale: { language: o.language ?? "en", uses24h: true },
    ...(o.serviceError ? { serviceError: o.serviceError } : {}), ...(o.templates ? { templates: o.templates } : {}),
  });
const calls = (r: R) => r.calls.map((c) => ({ s: `${c.domain}.${c.service}`, d: { ...(c.target?.entity_id ? { entity_id: c.target.entity_id } : {}), ...c.data } }));
const turnOn = (data: Record<string, unknown> = {}) => ({ action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.ceiling" }, data });
const press = (r: R, label: string) => r.press(r.find("Pressable", (n) => n.props.accessibilityLabel === label));

describe("templates (local subset)", () => {
  it("variables, filters, functions", () => {
    expect(renderLocal("{{ value | float }}", { value: "21.5" })).toBe("21.5");
    expect(renderLocal("{{ (value | float * 2) | round(1) }}{{ unit }}", { value: "2.25", unit: "°" })).toBe("4.5°");
    expect(renderLocal("light.turn_{{ iif(checked, 'on', 'off') }}", { checked: true })).toBe("light.turn_on");
    expect(renderLocal("{{ number_translated(value, 1) }}", { value: 3 })).toBe("3.0");
    expect(renderLocal("{{ stateObj.attributes.friendly_name | upper }}", { stateObj: { attributes: { friendly_name: "tv" } } })).toBe("TV");
    expect(renderLocal("{{ option | title }}", { option: "hello world" })).toBe("Hello World");
    expect(renderLocal("{{ 'a' if value > 5 else 'b' }}", { value: 7 })).toBe("a");
    expect(renderLocal("{% if checked %}brightness_pct: 100{% else %}off{% endif %}", { checked: false })).toBe("off");
    expect(renderLocal("{% if v == 1 %}one{% elif v == 2 %}two{% else %}many{% endif %}", { v: 2 })).toBe("two");
    expect(renderLocal("{{ value ~ '%' }}", { value: 5 })).toBe("5%");
    expect(evalExpr("[1, 2] | length", {})).toBe(2);
  });
  it("leaves what it can't do to Home Assistant", () => {
    expect(renderLocal("{{ states('sensor.x') }}", {})).toBeUndefined();
    expect(renderLocal("{{ missing }}", {})).toBeUndefined();
    expect(renderLocal("{% for x in y %}{% endfor %}", {})).toBeUndefined();
  });
  it("renders deep config and keeps types of a single expression", () => {
    expect(renderDeep({ brightness_pct: "{{ value | float }}", name: "x {{ value }}", list: ["{{ checked }}"] }, { value: 40, checked: true })).toEqual({ brightness_pct: 40, name: "x 40", list: [true] });
    expect(() => renderDeep({ a: "{{ states('x') }}" }, {})).toThrow();
  });
});

describe("model", () => {
  it("toggle values: allow list, block list, numeric", () => {
    expect(isChecked("on", {}, [])).toBe(true);
    expect(isChecked("off", {}, [])).toBe(false);
    expect(isChecked("5", {}, [])).toBe(true);
    expect(isChecked("5", { check_numeric: false }, [])).toBe(false);
    expect(isChecked("locked", {}, ["locked"])).toBe(true);
    expect(isChecked("unlocked", {}, ["locked"])).toBe(false);
    expect(isChecked("off", { allow_list: false }, [])).toBe(false);
    expect(isChecked("armed", { allow_list: false }, [])).toBe(true);
    expect(isChecked("away", { allow_list: "false" }, ["home"])).toBe(true);
  });
  it("special attributes", () => {
    const tv = mock.mediaPlayer("media_player.tv", { position: 100, duration: 120 });
    expect(readValue(tv, "media_position", mock.NOW + 5000)).toBeGreaterThanOrEqual(105);
    expect(readValue(tv, "media_position", mock.NOW + 500_000)).toBe(120);
    expect(readValue(mock.light("light.a", { brightness: 255 }), "brightness", 0)).toBe(100);
    expect(readValue({ entity_id: "timer.pasta", ...entities["timer.pasta"] } as never, "elapsed", mock.NOW)).toBe(360);
    expect(readValue(mock.light("light.a"), "nope", 0)).toBeUndefined();
  });
  it("option lists and autofill", () => {
    expect(parseOptionList("a, b ,c")).toEqual(["a", "b", "c"]);
    expect(parseOptionList("- a\n- b")).toEqual(["a", "b"]);
    expect(parseOptionList("- option: x\n  label: X\n- option: y")).toEqual([{ option: "x", label: "X" }, { option: "y" }]);
    expect(autofillAction("climate.hall", "preset_modes")?.perform_action).toBe("climate.set_preset_mode");
    expect(autofillAction("sensor.x", "options")).toBeUndefined();
  });
  it("plans actions", () => {
    expect(planAction({ action: "toggle", target: { entity_id: "scene.movie" } }, {}, undefined)[0]!.action).toMatchObject({ perform_action: "scene.turn_on" });
    expect(planAction({ action: "none" }, {}, undefined)).toEqual([]);
    expect(planAction({ action: "eval", eval: "alert(1)" }, {}, undefined)).toEqual([]);
    expect(planAction({ action: "more-info" }, {}, "light.a")[0]!.entity).toBe("light.a");
    expect(planAction({ action: "perform-action", perform_action: "x.y", data: { v: "{{ states('a') }}" } }, {}, undefined)).toEqual([]);
  });
});

describe("custom-card-features: button", () => {
  it("tap, hold and double tap; icon and label; unit", async () => {
    const r = await feature([{ type: "button", icon: "mdi:lightbulb", label: "On", entity_id: "light.ceiling",
      tap_action: turnOn(), hold_action: { action: "toggle", target: { entity_id: "light.ceiling" } },
      double_tap_action: turnOn({ brightness_pct: 100 }) }]);
    expect(r.text()).toContain("On");
    expect(r.find("Icon").props.name).toBe("mdi:lightbulb");
    const p = r.find("Pressable");
    await r.press(p); await r.longPress(p); await r.doubleTap(p);
    expect(calls(r)).toEqual([
      { s: "light.turn_on", d: { entity_id: "light.ceiling" } },
      { s: "light.toggle", d: { entity_id: "light.ceiling" } },
      { s: "light.turn_on", d: { entity_id: "light.ceiling", brightness_pct: 100 } },
    ]);
  });
  it("defaults to a button; hold repeat fires the tap action once; momentary actions are ignored", async () => {
    const r = await feature([{ label: "Go", tap_action: turnOn(), hold_action: { action: "repeat" }, momentary_start_action: turnOn({ brightness_pct: 1 }) }]);
    await r.longPress(r.find("Pressable"));
    expect(calls(r)).toHaveLength(1);
  });
  it("label templates: local and from Home Assistant", async () => {
    const r = await feature([
      { type: "button", label: "{{ value }} {{ unit }}", entity_id: "input_number.target" },
      { type: "button", label: "{{ states('input_select.mode') }}!" },
    ], {}, { templates: { "{{ states('input_select.mode') }}!": "Eco!" } });
    expect(r.text()).toContain("21.5 °C");
    expect(r.text()).toContain("Eco!");
  });
  it("toggle_styles highlights an active entity; thumb variants", async () => {
    const on = await feature([{ label: "A", entity_id: "light.ceiling", toggle_styles: true, thumb: "md3-filled", tap_action: { action: "none" } }]);
    expect(on.find("HStack", (n) => n.props.height === 42).props.backgroundOpacity).toBe(0.6);
    const outlined = await feature([{ label: "A", thumb: "md3-outlined" }]);
    expect(outlined.find("HStack", (n) => n.props.height === 42).props.borderWidth).toBe(1);
    const transparent = await feature([{ label: "A", thumb: "transparent" }]);
    expect(transparent.find("HStack", (n) => n.props.height === 42).props.background).toBe("none");
  });
  it("actions: more-info, navigate, toggle on a scene and a button, url and eval do nothing", async () => {
    const r = await feature([
      { label: "info", tap_action: { action: "more-info" } },
      { label: "nav", tap_action: { action: "navigate", navigation_path: "/lovelace/1" } },
      { label: "scene", tap_action: { action: "toggle", target: { entity_id: "scene.movie" } } },
      { label: "url", tap_action: { action: "url", url_path: "https://example.com" } },
      { label: "eval", tap_action: { action: "eval", eval: "1" } },
    ], {}, {});
    for (const l of ["info", "nav", "scene", "url", "eval"]) await press(r, l);
    expect(r.actions.map((a) => a.action.action)).toEqual(["more-info", "navigate", "perform-action"]);
    expect(calls(r)).toEqual([{ s: "scene.turn_on", d: { entity_id: "scene.movie" } }]);
  });
  it("a service outside the manifest and non-readable targets are denied without breaking the card", async () => {
    const r = await feature([{ label: "bad", tap_action: { action: "perform-action", perform_action: "homeassistant.restart", target: { entity_id: "light.ceiling" } } }, { label: "other", tap_action: turnOn() }]);
    await press(r, "bad");
    expect(calls(r)).toEqual([]);
    const other = await feature([{ label: "x", tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.secret" } } }]);
    await press(other, "x");
    expect(calls(other)).toEqual([]);
  });
  it("a failed service call doesn't break the card", async () => {
    const r = await feature([{ label: "go", tap_action: turnOn() }], {}, { serviceError: "EFAILED" });
    await press(r, "go");
    await r.settle();
    expect(r.text()).toContain("go");
  });
});

describe("custom-card-features: slider", () => {
  const slider = (extra: Record<string, unknown> = {}) => ({ type: "slider", entity_id: "light.ceiling", value_attribute: "brightness", label: "{{ value }}%", icon: "mdi:brightness-6",
    tap_action: turnOn({ brightness_pct: "{{ value | float }}" }), ...extra });
  it("reads the brightness as 0-100 and sends the released value", async () => {
    const r = await feature([slider()]);
    expect(r.find("Slider").props).toMatchObject({ value: 50, min: 0, max: 100, step: 1 });
    expect(r.text()).toContain("50%");
    await r.slide(r.find("Slider"), 80);
    expect(calls(r)).toEqual([{ s: "light.turn_on", d: { entity_id: "light.ceiling", brightness_pct: 80 } }]);
    expect(r.text()).toContain("80%");
  });
  it("range, step and templates in them", async () => {
    const r = await feature([slider({ value_attribute: "temperature", entity_id: "input_number.target", range: [10, "{{ 30 }}"], step: 0.5, value_attribute_x: 1 })]);
    expect(r.find("Slider").props).toMatchObject({ min: 10, max: 30, step: 0.5 });
    const d = await feature([{ type: "slider", range: [0, 5] }]);
    expect(d.find("Slider").props).toMatchObject({ max: 5, step: 0.1 });
  });
  it("is a thick knob-less fill slider with the icon and label on top", async () => {
    const r = await feature([slider()]);
    expect(r.find("Slider").props).toMatchObject({ thumb: false, thickness: 42, cornerRadius: 14 });
    expect(r.find("ZStack").children.map((c) => c.type)).toEqual(["Slider", "HStack"]);
    expect((await feature([slider()], { type: "custom:custom-features-card", feature_height: 56 })).find("Slider").props.thickness).toBe(56);
  });
  it("ticks, thumb, haptics, styles are accepted and ignored", async () => {
    const r = await feature([slider({ ticks: true, thumb: "round", haptics: true, styles: ":host { --x: 1px }" })]);
    expect(r.findAll("Slider")).toHaveLength(1);
  });
  it("a value outside the range is clamped", async () => {
    const r = await feature([slider({ entity_id: "input_number.target", value_attribute: "state", range: [0, 10] })]);
    expect(r.find("Slider").props.value).toBe(10);
  });
  it("value_template without an entity", async () => {
    const r = await feature([{ type: "slider", value_template: "{{ 30 + 5 }}", label: "{{ value }}" }]);
    expect(r.find("Slider").props.value).toBe(35);
  });
  it("follows the entity after the update delay", async () => {
    const r = await feature([slider({ value_from_hass_delay: 0 })]);
    await r.setEntity("light.ceiling", mock.light("light.ceiling", { brightness: 255 }));
    await r.settle();
    expect(r.find("Slider").props.value).toBe(100);
  });
});

describe("custom-card-features: toggle", () => {
  const toggle = (extra: Record<string, unknown> = {}) => ({ type: "toggle", entity_id: "switch.fan", label: "Fan", icon: "mdi:fan", checked_icon: "mdi:fan", unchecked_icon: "mdi:fan-off",
    tap_action: { action: "perform-action", perform_action: "light.turn_{{ iif(checked, 'on', 'off') }}", target: { entity_id: "light.ceiling" } }, ...extra });
  it("on/off from the state, checked in the action; checked and unchecked icons", async () => {
    const r = await feature([toggle()]);
    expect(r.find("Toggle").props.value).toBe(true);
    expect(r.find("Icon").props.name).toBe("mdi:fan");
    await r.toggle(r.find("Toggle"), false);
    // The service name comes from a template: not a service the config names, so the app refuses it.
    expect(calls(r)).toEqual([]);
    const off = await feature([toggle({ entity_id: "switch.lamp" })]);
    expect(off.find("Toggle").props.value).toBe(false);
    expect(off.find("Icon").props.name).toBe("mdi:fan-off");
  });
  it("toggle actions", async () => {
    const r = await feature([toggle({ tap_action: { action: "toggle", target: { entity_id: "switch.fan" } } })]);
    await r.toggle(r.find("Toggle"), false);
    expect(calls(r)).toEqual([{ s: "switch.toggle", d: { entity_id: "switch.fan" } }]);
  });
  it("checked_values, allow_list, check_numeric", async () => {
    const lock = await feature([toggle({ entity_id: "lock.front", checked_values: ["locked"] })], {}, { ents: { ...entities } });
    expect(lock.find("Toggle").props.value).toBe(false); // lock is a sensitive domain: unreadable
    const block = await feature([toggle({ entity_id: "switch.fan", allow_list: false, checked_values: ["on"] })]);
    expect(block.find("Toggle").props.value).toBe(false);
    const num = await feature([toggle({ entity_id: "input_number.target", check_numeric: false })]);
    expect(num.find("Toggle").props.value).toBe(false);
    expect((await feature([toggle({ entity_id: "input_number.target" })])).find("Toggle").props.value).toBe(true);
  });
  it("swipe_only, full_swipe and thumb are accepted", async () => {
    expect((await feature([toggle({ swipe_only: true, full_swipe: true, thumb: "md3-switch" })])).findAll("Toggle")).toHaveLength(1);
  });
});

describe("custom-card-features: spinbox", () => {
  const spin = (extra: Record<string, unknown> = {}) => ({ type: "spinbox", entity_id: "input_number.target", icon: "mdi:thermometer", label: "{{ value }}{{ unit }}", step: 0.5, range: [10, 30], debounce_time: 50,
    tap_action: { action: "perform-action", perform_action: "input_number.set_value", target: { entity_id: "input_number.target" }, data: { value: "{{ value | float }}" } }, ...extra });
  it("increments, decrements and sends once after the debounce time", async () => {
    const r = await feature([spin()]);
    expect(r.text()).toContain("21.5°C");
    await press(r, "increment"); await press(r, "increment");
    expect(r.text()).toContain("22.5°C");
    expect(calls(r)).toEqual([]);
    await new Promise((res) => setTimeout(res, 120));
    await r.settle();
    expect(calls(r)).toEqual([{ s: "input_number.set_value", d: { entity_id: "input_number.target", value: 22.5 } }]);
    await press(r, "decrement");
  });
  it("the spinbox buttons are proper buttons with minus and plus icons", async () => {
    const r = await feature([spin()]);
    const inc = r.find("Pressable", (n) => n.props.accessibilityLabel === "increment");
    expect(inc.children[0]!.props).toMatchObject({ width: 44, height: 42 });
    expect(r.findAll("Icon").map((i) => i.props.name)).toEqual(expect.arrayContaining(["mdi:minus", "mdi:plus"]));
  });
  it("stays within its range", async () => {
    const r = await feature([spin({ range: [21, 22], step: 1 })]);
    await press(r, "decrement"); await press(r, "decrement");
    expect(r.text()).toContain("21°C");
  });
  it("increment and decrement with their own actions become buttons", async () => {
    const r = await feature([spin({ increment: { icon: "mdi:arrow-up", tap_action: { action: "navigate", navigation_path: "/a" } }, decrement: { tap_action: { action: "none" } } })]);
    expect(r.findAll("Icon").map((i) => i.props.name)).toContain("mdi:arrow-up");
    await press(r, "increment");
    expect(r.actions.map((a) => a.action.action)).toEqual(["navigate"]);
    expect(r.text()).toContain("21.5°C");
  });
});

describe("custom-card-features: dropdown and selector", () => {
  const select = (option: string) => ({ action: "perform-action", perform_action: "input_select.select_option", target: { entity_id: "input_select.mode" }, data: { option } });
  const options = [
    { option: "Off", label: "Off", tap_action: select("Off") },
    { option: "Eco", icon: "mdi:leaf", tap_action: select("Eco") },
    { option: "Comfort", tap_action: select("Comfort") },
  ];
  it("dropdown shows the matching option and runs its action", async () => {
    const r = await feature([{ type: "dropdown", entity_id: "input_select.mode", icon: "mdi:cog", label: "Mode", options }]);
    expect(r.find("Picker").props.value).toBe("Eco");
    expect(r.find("Picker").props.options).toHaveLength(3);
    await r.pick(r.find("Picker"), "Comfort");
    expect(calls(r)).toEqual([{ s: "input_select.select_option", d: { entity_id: "input_select.mode", option: "Comfort" } }]);
  });
  it("dropdown without a match shows its default label", async () => {
    const r = await feature([{ type: "dropdown", entity_id: "input_select.mode", label: "Mode", options: [{ option: "X" }] }], {}, { ents: { ...entities, "input_select.mode": { state: "none", attributes: { friendly_name: "M" } } } });
    expect(r.text()).toContain("Mode");
    expect(r.find("Picker").props.value).toBe("");
  });
  it("selector highlights and runs the tapped option", async () => {
    const r = await feature([{ type: "selector", entity_id: "input_select.mode", options }]);
    expect(r.findAll("Pressable")).toHaveLength(3);
    expect(r.find("HStack", (n) => n.props.background === "accent" && n.props.backgroundOpacity === 0.35)).toBeTruthy();
    await press(r, "Comfort");
    expect(calls(r)[0]).toEqual({ s: "input_select.select_option", d: { entity_id: "input_select.mode", option: "Comfort" } });
    expect(r.text()).toContain("Comfort");
  });
  it("options from an attribute get the original's autofilled action", async () => {
    const r = await feature([{ type: "selector", entity_id: "climate.hall", value_attribute: "preset_mode", option_type: "attribute", option_entity: "climate.hall", option_attribute: "preset_modes" }]);
    expect(r.text()).toContain("eco");
    await press(r, "comfort");
    expect(calls(r)).toEqual([{ s: "climate.set_preset_mode", d: { entity_id: "climate.hall", preset_mode: "comfort" } }]);
  });
  it("options from a template and the option template with {{ option }}", async () => {
    const r = await feature([{ type: "dropdown", entity_id: "input_select.mode", option_type: "template", options_template: "Off, Eco, Comfort",
      option_template: { label: "Mode {{ option }}", tap_action: { action: "perform-action", perform_action: "input_select.select_option", target: { entity_id: "input_select.mode" }, data: { option: "{{ option }}" } } } }]);
    expect(r.find("Picker").props.options.map((o: { label: string }) => o.label)).toEqual(["Mode Off", "Mode Eco", "Mode Comfort"]);
    await r.pick(r.find("Picker"), "Off");
    expect(calls(r)[0]!.d).toMatchObject({ option: "Off" });
    const hard = await feature([{ type: "selector", option_type: "template", options_template: "{{ state_attr('climate.hall', 'preset_modes') | join(',') }}" }], {}, { templates: { "{{ state_attr('climate.hall', 'preset_modes') | join(',') }}": "- eco\n- comfort" } });
    expect(hard.text()).toContain("comfort");
  });
  it("short labels get the room (no spacers squeezing the text)", async () => {
    const r = await feature([{ label: "D", thumb: "default" }, { label: "Fi" }, { label: "T" }]);
    expect(r.findAll("Spacer")).toHaveLength(0);
    expect(r.findAll("Text").every((t) => t.props.fillWidth === true)).toBe(true);
  });
  it("option actions can target other entities and services from the config (deep keys and wildcards)", async () => {
    const r = await feature([{ type: "selector", entity_id: "input_select.mode", options: [{ option: "a", label: "A", tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.color" } } }] }]);
    await press(r, "A");
    expect(calls(r)).toEqual([{ s: "light.turn_on", d: { entity_id: "light.color" } }]);
    const inc = await feature([{ type: "spinbox", entity_id: "input_number.target", increment: { tap_action: { action: "perform-action", perform_action: "input_number.increment", target: { entity_id: "input_number.target" } } } }]);
    await press(inc, "increment");
    expect(calls(inc)).toEqual([{ s: "input_number.increment", d: { entity_id: "input_number.target" } }]);
  });
  it("no options", async () => {
    expect((await feature([{ type: "selector" }])).text()).toContain("No options");
    expect((await feature([{ type: "dropdown" }], {}, { language: "hu" })).text()).toContain("Nincs lehetőség");
  });
  it("hold and double tap on selector options", async () => {
    const r = await feature([{ type: "selector", options: [{ option: "a", label: "A", tap_action: select("a"), hold_action: select("held"), double_tap_action: select("twice") }] }]);
    const p = r.find("Pressable");
    await r.longPress(p); await r.doubleTap(p);
    expect(calls(r).map((c) => c.d.option)).toEqual(["held", "twice"]);
  });
});

describe("custom-card-features: input", () => {
  const set = { action: "perform-action", perform_action: "input_text.set_value", target: { entity_id: "light.ceiling" }, data: { value: "{{ value }}" } };
  it("text: sent on submit; typing alone does nothing", async () => {
    const r = await feature([{ type: "input", entity_id: "input_text.note", label: "Note", tap_action: set }], {}, { ents: { ...entities, "input_text.note": { state: "hello", attributes: {} } } });
    expect(r.find("TextField").props.value).toBe("hello");
    await r.type(r.find("TextField"), "bye");
    expect(calls(r)).toEqual([]);
    await r.type(r.find("TextField"), "bye", { submit: true });
    expect(calls(r).map((c) => c.s)).toEqual(["input_text.set_value"]);
  });
  it("number with range and step: invalid values are flagged and not sent", async () => {
    const e = { type: "input", thumb: "number", label: "N", range: [0, 10], step: 2, tap_action: { ...set, perform_action: "input_number.set_value" } };
    const r = await feature([e]);
    expect(r.find("TextField").props.keyboard).toBe("number");
    await r.type(r.find("TextField"), "11", { submit: true });
    expect(r.text()).toContain("Value out of range");
    expect(calls(r)).toEqual([]);
    await r.type(r.find("TextField"), "3", { submit: true });
    expect(calls(r)).toEqual([]);
    await r.type(r.find("TextField"), "4", { submit: true });
    expect(calls(r)).toEqual([{ s: "input_number.set_value", d: { entity_id: "light.ceiling", value: 4 } }]);
  });
  it("time, date and datetime-local use the native pickers", async () => {
    const t = await feature([{ type: "input", thumb: "time", entity_id: "input_datetime.alarm", tap_action: set }]);
    expect(t.find("DatePicker").props).toMatchObject({ mode: "time", value: "07:30:00" });
    await t.pick(t.find("DatePicker"), "08:15");
    expect(calls(t)[0]!.d).toMatchObject({ value: "08:15" });
    expect((await feature([{ type: "input", thumb: "date" }])).find("DatePicker").props.mode).toBe("date");
    expect((await feature([{ type: "input", thumb: "datetime-local" }])).find("DatePicker").props.mode).toBe("datetime");
  });
  it("text length range", async () => {
    const r = await feature([{ type: "input", range: [2, 4], tap_action: set }]);
    await r.type(r.find("TextField"), "abcdef", { submit: true });
    expect(calls(r)).toEqual([]);
  });
});

describe("custom-card-features: layout, card and errors", () => {
  it("several entries share the row; feature_height sets the height", async () => {
    const r = await feature([{ label: "A" }, { label: "B" }, { label: "C" }], { type: "custom:custom-features-card", feature_height: 56 });
    expect(r.findAll("Pressable")).toHaveLength(3);
    expect(r.find("HStack", (n) => n.props.height === 56)).toBeTruthy();
    expect(r.find("Pressable").props.fillWidth).toBe(true);
  });
  it("the card shows a row per feature", async () => {
    const r = await render(Card, { manifest, config: { type: "custom:custom-features-card", features: [
      { type: "custom:service-call", entries: [{ label: "A", entity_id: "light.ceiling", tap_action: turnOn() }] },
      { type: "custom:service-call", entries: [{ label: "B", type: "toggle", entity_id: "switch.fan" }] },
    ] } as never, entities: entities as never });
    expect(r.text()).toContain("A");
    expect(r.findAll("Toggle")).toHaveLength(1);
    await press(r, "A");
    expect(calls(r)).toEqual([{ s: "light.turn_on", d: { entity_id: "light.ceiling" } }]);
  });
  it("legacy buttons list", async () => {
    const r = await render(Card, { manifest, config: { type: "custom:service-call", entity: "light.ceiling", buttons: [{ label: "Old" }] } as never, entities: entities as never });
    expect(r.text()).toContain("Old");
  });
  it("empty configs", async () => {
    expect((await feature([])).text()).toContain("no entries");
    expect((await render(Card, { manifest, config: { type: "custom:custom-features-card", features: [] } as never, entities: {} })).text()).toContain("no features");
    expect((await render(Card, { manifest, config: { type: "custom:service-call", entity: "light.ceiling" } as never, entities: entities as never, locale: { language: "hu", uses24h: true } })).text()).toContain("nincs eleme");
  });
  it("an unknown entry type falls back to a button; an unreadable entity gives no value", async () => {
    const r = await feature([{ type: "fancy", label: "F" }, { type: "slider", entity_id: "light.nope" }]);
    expect(r.findAll("Pressable")).toHaveLength(1);
    expect(r.find("Slider").props.value).toBe(0);
  });
  it("unavailable parent entity", async () => {
    const r = await feature([{ label: "U", entity_id: "light.ceiling", value_attribute: "brightness" }], {}, { ents: { "light.ceiling": mock.light("light.ceiling", { unavailable: true }) } });
    expect(r.text()).toContain("U");
  });
});

describe("custom-card-features: stories", () => {
  for (const st of stories) it(st.name, async () => { const r = await renderStory(Card, st, { manifest }); r.unmount(); });
});
