import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { availableStates, prettyName, sensorList } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { alarmo, config, entities } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof render>>;
const setup = async (o: { config?: Record<string, JSONValue>; ents?: ReturnType<typeof entities>; fake?: ReturnType<typeof alarmo> | null; serviceError?: "EFAILED"; language?: string } = {}) =>
{
  const r = await render(Card, {
    manifest, config: o.config ?? config, entities: o.ents ?? entities(), serviceError: o.serviceError,
    integrations: o.fake === null ? undefined : { alarmo: o.fake ?? alarmo() }, locale: { language: o.language ?? "en", uses24h: true },
  });
  await r.settle();
  return r;
};
const btn = (r: R, label: string) => r.find("Pressable", (b) => b.props.accessibilityLabel === label);
const has = (r: R, label: string) => r.findAll("Pressable").some((b) => b.props.accessibilityLabel === label);
const field = (r: R) => r.find("TextField");

describe("alarmo-card", () => {
  it("shows the name, the state and the arm mode buttons of the area", async () => {
    const r = await setup();
    expect(r.text()).toContain("Alarmo");
    expect(r.text()).toContain("Disarmed");
    for (const l of ["Away", "Home", "Night", "Vacation", "Custom"]) expect(has(r, l)).toBe(true);
    const few = await setup({ fake: alarmo({ modes: ["away", "night"] }) });
    expect(has(few, "Home")).toBe(false);
    expect(has(few, "Away")).toBe(true);
  });

  it("falls back to the supported features when the integration is missing", async () => {
    const r = await setup({ fake: null, ents: entities("disarmed", { supported_features: 2 | 4 }) });
    expect(has(r, "Away")).toBe(true);
    expect(has(r, "Home")).toBe(false);
    expect(r.text()).toContain("Disarmed");
  });

  it("arms with the typed code: the field is secure (pin), the keypad edits it", async () => {
    const r = await setup();
    expect(field(r).props.keyboard).toBe("pin");
    await r.press(btn(r, "1"));
    await r.press(btn(r, "2"));
    await r.press(btn(r, "3"));
    await r.press(btn(r, "4"));
    expect(field(r).props.value).toBe("1234");
    await r.press(btn(r, "Delete"));
    await r.press(btn(r, "4"));
    await r.press(btn(r, "Away"));
    expect(r.calls).toEqual([{ domain: "alarmo", service: "arm", data: { entity_id: "alarm_control_panel.alarmo", mode: "away", code: "1234" }, target: undefined }]);
    expect(field(r).props.value).toBe("");
  });

  it("typing into the field works the same; Clear empties it", async () => {
    const r = await setup();
    await r.type(field(r), "9876");
    await r.press(btn(r, "Clear"));
    expect(field(r).props.value).toBe("");
    await r.type(field(r), "1111");
    await r.press(btn(r, "Night"));
    expect(r.calls[0]!.data).toMatchObject({ mode: "night", code: "1111" });
  });

  it("no code needed: no keypad unless keep_keypad_visible; hide_keypad keeps only the field", async () => {
    const fake = alarmo({ codeArm: false, codeDisarm: false });
    const r = await setup({ fake });
    expect(r.findAll("TextField")).toHaveLength(0);
    await r.press(btn(r, "Home"));
    expect(r.calls[0]!.data).toEqual({ entity_id: "alarm_control_panel.alarmo", mode: "home" });
    const k = await setup({ fake: alarmo({ codeArm: false }), config: { ...config, keep_keypad_visible: true } });
    expect(k.findAll("TextField")).toHaveLength(1);
    expect(has(k, "5")).toBe(true);
    const h = await setup({ config: { ...config, hide_keypad: true } });
    expect(h.findAll("TextField")).toHaveLength(1);
    expect(has(h, "5")).toBe(false);
  });

  it("a required code that was not entered is not sent", async () => {
    const r = await setup();
    await r.press(btn(r, "Away"));
    expect(r.calls).toHaveLength(0);
    expect(r.text()).toContain("No code entered");
  });

  it("a text code format uses a plain text field and no keypad", async () => {
    const r = await setup({ fake: alarmo({ format: "text" }) });
    expect(field(r).props.keyboard).toBe("text");
    expect(has(r, "5")).toBe(false);
  });

  it("an alarm without a code format needs no code", async () => {
    const r = await setup({ fake: alarmo({ format: null, codeArm: false, codeDisarm: false }) });
    expect(r.findAll("TextField")).toHaveLength(0);
    await r.press(btn(r, "Away"));
    expect(r.calls).toHaveLength(1);
  });

  it("armed: a disarm button with the code; the arm buttons are gone", async () => {
    const r = await setup({ ents: entities("armed_away") });
    expect(r.text()).toContain("Armed away");
    expect(has(r, "Away")).toBe(false);
    await r.type(field(r), "1234");
    await r.press(btn(r, "Disarm"));
    expect(r.calls).toEqual([{ domain: "alarmo", service: "disarm", data: { entity_id: "alarm_control_panel.alarmo", code: "1234" }, target: undefined }]);
  });

  it("arming options: skip delay and bypass are sent with the next arm only", async () => {
    const r = await setup({ fake: alarmo({ codeArm: false }) });
    await r.press(btn(r, "Arming options"));
    await r.toggle(r.find("Toggle", (t) => t.props.accessibilityLabel === "Skip delay"), true);
    await r.toggle(r.find("Toggle", (t) => t.props.accessibilityLabel === "Bypass open sensors"), true);
    await r.press(btn(r, "Away"));
    expect(r.calls[0]!.data).toMatchObject({ mode: "away", skip_delay: true, force: true });
    await r.press(btn(r, "Home"));
    expect(r.calls[1]!.data).not.toHaveProperty("skip_delay");
  });

  it("the options button exists only while disarmed", async () => {
    expect(has(await setup({ ents: entities("armed_home") }), "Arming options")).toBe(false);
  });

  it("countdown while arming and pending, from alarmo/countdown, ticking with the clock", async () => {
    const r = await setup({ ents: entities("arming", { delay: 30 }) });
    expect(r.text()).toContain("25 s");
    expect(r.find("Progress").props.value).toBeCloseTo(25 / 30);
    await r.advance(5000);
    expect(r.text()).toContain("20 s");
    const p = await setup({ ents: entities("pending") });
    expect(p.text()).toContain("Pending");
    expect(p.text()).toContain("25 s");
  });

  it("ready indicators on the arm buttons (show_ready_indicator)", async () => {
    const r = await setup({ fake: alarmo({ ready: ["away"] }) });
    const walk = (n: { children: unknown[] }): { type: string; props: Record<string, unknown> }[] => (n.children as { type: string; props: Record<string, unknown>; children: unknown[] }[]).flatMap((c) => [c, ...walk(c)]);
    const dot = (label: string) => walk(btn(r, label)).find((c) => c.type === "Icon" && c.props.name === "mdi:circle")?.props.color;
    expect(dot("Away")).toBe("success");
    expect(dot("Home")).toBe("error");
    const off = await setup({ config: { ...config, show_ready_indicator: false } });
    expect(walk(btn(off, "Away")).some((c) => c.props.name === "mdi:circle")).toBe(false);
  });

  it("diagnostics: open sensors block arming, triggered shows the sensors; show_messages: false", async () => {
    const attrs = { open_sensors: { "binary_sensor.front_door": "open", "binary_sensor.kitchen_window": "open" } };
    const a = await setup({ ents: entities("disarmed", attrs) });
    expect(a.text()).toContain("could not be armed");
    expect(a.text()).toContain("Front door: open");
    const t = await setup({ ents: entities("triggered", attrs) });
    expect(t.text()).toContain("Triggered by:");
    expect(t.text()).toContain("Kitchen window: open");
    const n = await setup({ ents: entities("triggered", attrs), config: { ...config, show_messages: false } });
    expect(n.text()).not.toContain("Front door");
  });

  it("bypassed sensors warning (show_bypassed_sensors)", async () => {
    const e = entities("armed_away", { bypassed_sensors: ["binary_sensor.garage_door"] });
    expect((await setup({ ents: e })).text()).toContain("Garage door");
    expect((await setup({ ents: e, config: { ...config, show_bypassed_sensors: false } })).text()).not.toContain("Garage door");
  });

  it("states: hide, labels, icons, colors and order", async () => {
    const states = {
      armed_home: { hide: true },
      armed_away: { button_label: "Turn on", button_icon: "mdi:lock", state_label: "Enabled", color: "#112233", button_order: 5 },
      armed_night: { button_order: -1 },
      disarmed: { button_label: "Turn off", state_label: "Disabled" },
    };
    const r = await setup({ config: { ...config, states } });
    expect(has(r, "Home")).toBe(false);
    expect(has(r, "Turn on")).toBe(true);
    const order = r.findAll("Pressable").map((b) => b.props.accessibilityLabel).filter((l) => ["Turn on", "Night", "Vacation", "Custom"].includes(l));
    expect(order[0]).toBe("Night");
    expect(order[order.length - 1]).toBe("Turn on");
    expect(r.text()).toContain("Disabled");
    const armed = await setup({ config: { ...config, states }, ents: entities("armed_away") });
    expect(armed.text()).toContain("Enabled");
    expect(has(armed, "Turn off")).toBe(true);
    const hiddenDisarm = await setup({ config: { ...config, states: { disarmed: { hide: true } } }, ents: entities("armed_away") });
    expect(has(hiddenDisarm, "Disarm")).toBe(false);
  });

  it("name overrides the entity name", async () => {
    expect((await setup({ config: { ...config, name: "House alarm" } })).text()).toContain("House alarm");
  });

  it("button scales make the buttons and keypad bigger", async () => {
    const small = await setup();
    const big = await setup({ config: { ...config, button_scale_actions: 2, button_scale_keypad: 2 } });
    const h = (r: R, l: string) => btn(r, l).children[0]!.props.height;
    expect(h(big, "Away")).toBeGreaterThan(h(small, "Away"));
    expect(h(big, "5")).toBeGreaterThan(h(small, "5"));
  });

  it("use_code_dialog asks for the code in a sheet", async () => {
    const r = await setup({ config: { ...config, use_code_dialog: true } });
    expect(r.find("Modal").props.presented).toBe(false);
    await r.press(btn(r, "Away"));
    expect(r.find("Modal").props.presented).toBe(true);
    expect(r.calls).toHaveLength(0);
    await r.press(btn(r, "1"));
    await r.press(btn(r, "2"));
    await r.press(btn(r, "OK"));
    expect(r.calls[0]!.data).toMatchObject({ mode: "away", code: "12" });
    expect(r.find("Modal").props.presented).toBe(false);
    await r.press(btn(r, "Home"));
    await r.dismiss(r.find("Modal"));
    expect(r.find("Modal").props.presented).toBe(false);
  });

  it("a rejected call (wrong code) shows a message and clears the code", async () => {
    const r = await setup({ serviceError: "EFAILED" });
    await r.type(field(r), "0000");
    await r.press(btn(r, "Away"));
    await r.settle();
    expect(r.text()).toContain("Wrong code");
    expect(field(r).props.value).toBe("");
  });

  it("speaks Hungarian", async () => {
    const r = await setup({ language: "hu" });
    expect(r.text()).toContain("Kikapcsolva");
    expect(has(r, "Távol")).toBe(true);
  });

  it("unavailable shows the state and disables the buttons", async () => {
    const r = await setup({ ents: { "alarm_control_panel.alarmo": { state: "unavailable", attributes: { friendly_name: "Alarmo" } } } as never });
    expect(r.text()).toContain("Unavailable");
  });

  it("errors: missing entity, wrong domain, unknown entity", async () => {
    expect((await setup({ config: { type: "custom:alarmo-card" } })).text()).toContain("Set `entity`");
    expect((await setup({ config: { type: "custom:alarmo-card", entity: "switch.x" } })).text()).toContain("alarm_control_panel domain");
    expect((await setup({ config: { type: "custom:alarmo-card", entity: "alarm_control_panel.none" } })).text()).toContain("not found");
  });

  it("helpers", () => {
    expect(prettyName("binary_sensor.front_door")).toBe("Front door");
    expect(sensorList(["a.b"])).toEqual([{ id: "a.b", state: "" }]);
    expect(availableStates(undefined, 2 | 32)).toEqual(["armed_away", "armed_vacation"]);
  });
});
