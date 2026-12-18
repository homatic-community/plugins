import { describe, expect, it } from "vitest";
import { render, renderStory, mock } from "@homatic/testing";
import Card from "../src/index.tsx";
import { mediaMatches, pick } from "../src/model.ts";
import stories from "../stories.tsx";
import manifest from "../manifest.json" with { type: "json" };

const states = {
  Home: { type: "entities", entities: ["light.bed_light"] },
  Away: { type: "alarm-panel", entity: "alarm_control_panel.alarm" },
  Guests: { type: "glance", entities: ["light.bed_light"] },
  default: { type: "markdown", content: "Unknown" },
};
const base = { type: "custom:state-switch", entity: "input_select.home_mode", states };
const mode = (state: string) => ({ "input_select.home_mode": { state, attributes: { friendly_name: "Home mode" } } });
const setup = (config: Record<string, unknown>, entities: Record<string, unknown> = mode("Home"), language = "en") =>
  render(Card, { manifest, config: config as never, entities: entities as never, locale: { language, uses24h: true } });
type R = Awaited<ReturnType<typeof render>>;
const shown = (r: R) => r.findAll("ChildCard").map((n) => n.props.configPath);

describe("state-switch", () => {
  it("shows the card of the entity's state", async () => {
    expect(shown(await setup(base))).toEqual(["states.Home"]);
    expect(shown(await setup(base, mode("Away")))).toEqual(["states.Away"]);
    const r = await setup(base, mode("Guests"));
    expect(r.childCard(r.find("ChildCard")).card).toEqual(states.Guests);
  });

  it("follows the entity when it changes", async () => {
    const r = await setup(base);
    await r.setEntity("input_select.home_mode", "Guests");
    expect(shown(r)).toEqual(["states.Guests"]);
  });

  it("default: the card of a state nobody listed", async () => {
    expect(shown(await setup({ ...base, default: "default" }, mode("Holiday")))).toEqual(["states.default"]);
    expect(shown(await setup({ ...base, default: "Home" }, mode("Holiday")))).toEqual(["states.Home"]);
  });

  it("matches states exactly (case sensitive) and shows nothing without a default", async () => {
    const r = await setup(base, mode("home"));
    expect(shown(r)).toEqual([]);
    expect(r.text()).toBe("");
  });

  it("an unavailable entity gets its own card when there is one, else the default", async () => {
    const withUnavailable = { ...base, default: "default", states: { ...states, unavailable: { type: "markdown", content: "Offline" } } };
    expect(shown(await setup(withUnavailable, mode("unavailable")))).toEqual(["states.unavailable"]);
    expect(shown(await setup({ ...base, default: "default" }, mode("unavailable")))).toEqual(["states.default"]);
    expect(shown(await setup({ ...base, default: "default" }, {}))).toEqual(["states.default"]); // missing entity
  });

  it("works for on/off entities", async () => {
    const config = { type: base.type, entity: "switch.fan", states: { on: { type: "markdown", content: "On" }, off: { type: "markdown", content: "Off" } } };
    const r = await setup(config, { "switch.fan": "on" });
    expect(shown(r)).toEqual(["states.on"]);
    await r.setEntity("switch.fan", "off");
    expect(shown(r)).toEqual(["states.off"]);
  });

  it("works with mock entities too", async () => {
    const config = { type: base.type, entity: "light.desk", states: { on: { type: "markdown", content: "On" }, off: { type: "markdown", content: "Off" } } };
    expect(shown(await setup(config, mock.entities(mock.light("light.desk", { brightness: 120 }))))).toEqual(["states.on"]);
  });

  it("state names with spaces, dashes or digits use quoted paths", async () => {
    const config = { ...base, states: { "Not home": { type: "markdown", content: "x" }, "9a-b": { type: "markdown", content: "y" } } };
    expect(shown(await setup(config, mode("Not home")))).toEqual(['states["Not home"]']);
    expect(shown(await setup(config, mode("9a-b")))).toEqual(['states["9a-b"]']);
    expect(pick(config, "Not home").path).toBe('states["Not home"]');
  });

  it("a state name with a quote can't be addressed and says so", async () => {
    const config = { ...base, states: { 'a"b': { type: "markdown", content: "x" } } };
    const r = await setup(config, mode('a"b'));
    expect(shown(r)).toEqual([]);
    expect(r.text()).toContain('"a"b"');
    expect(pick(config, 'a"b').unreachable).toBe('a"b');
  });

  it("a state without a card config shows nothing", async () => {
    expect(shown(await setup({ ...base, states: { Home: "light.x" } }))).toEqual([]);
  });

  it("entity: template renders `template` through Home Assistant", async () => {
    const config = { type: base.type, entity: "template", template: "{{ 'Home' if is_state('switch.fan', 'on') else 'Away' }}", states };
    const r = await setup(config, { "switch.fan": "on" });
    expect(shown(r)).toEqual(["states.Home"]);
    expect(r.requests.filter((q) => q.kind === "template")).toHaveLength(1);
    await r.setEntity("switch.fan", "off");
    expect(shown(r)).toEqual(["states.Away"]);
  });

  it("entity as a template string works too, with surrounding whitespace", async () => {
    const entity = "{% if is_state('switch.fan', 'on') %} Home {% else %} Away {% endif %}";
    const config = { type: base.type, entity, states };
    const r = await render(Card, { manifest, config: config as never, entities: { "switch.fan": "on" } as never, templates: { [entity]: " Home " } });
    expect(shown(r)).toEqual(["states.Home"]);
  });

  it("a template that fails shows a note and the default card", async () => {
    const config = { type: base.type, entity: "template", template: "{% for x in y %}a{% endfor %}", default: "default", states };
    const r = await render(Card, { manifest, config: config as never });
    expect(shown(r)).toEqual(["states.default"]);
    expect(r.text()).toContain("couldn't be rendered");
  });

  it("entity: user picks the card named like the signed-in user", async () => {
    const config = { type: base.type, entity: "user", default: "default", states: { Anna: states.Home, Bob: states.Away, default: states.default } };
    expect(shown(await render(Card, { manifest, config: config as never }))).toEqual(["states.Anna"]);
    expect(shown(await render(Card, { manifest, config: config as never, user: { name: "Bob" } }))).toEqual(["states.Bob"]);
    expect(shown(await render(Card, { manifest, config: config as never, user: { id: "x", name: "Eve" } }))).toEqual(["states.default"]);
    expect(shown(await render(Card, { manifest, config: { ...config, default: undefined, states: { Bob: states.Away } } as never }))).toEqual([]);
  });

  it("entity: group is admin or user", async () => {
    const config = { type: base.type, entity: "group", states: { admin: states.Home, user: states.Away } };
    expect(shown(await render(Card, { manifest, config: config as never }))).toEqual(["states.admin"]);
    expect(shown(await render(Card, { manifest, config: config as never, user: { isAdmin: false } }))).toEqual(["states.user"]);
  });

  it("entity: mediaquery picks the first state whose query matches the window", async () => {
    const config = {
      type: base.type, entity: "mediaquery",
      states: { "(min-width: 1000px)": { type: "markdown", content: "wide" }, "(min-width: 500px)": { type: "markdown", content: "mid" }, all: { type: "markdown", content: "small" } },
    };
    const at = (w: number, h = 800) => render(Card, { manifest, config: config as never, layout: { viewportWidth: w, viewportHeight: h } });
    expect(shown(await at(1200))).toEqual(['states["(min-width: 1000px)"]']);
    expect(shown(await at(700))).toEqual(['states["(min-width: 500px)"]']);
    expect(shown(await at(390))).toEqual(["states.all"]);
    const r = await at(390);
    await r.setLayout({ viewportWidth: 800 });
    expect(shown(r)).toEqual(['states["(min-width: 500px)"]']);
  });

  it("media queries: max-width, heights, orientation, and, comma, not", () => {
    expect(mediaMatches("(max-width: 400px)", 390, 800)).toBe(true);
    expect(mediaMatches("(min-width: 300px) and (max-width: 400px)", 390, 800)).toBe(true);
    expect(mediaMatches("(min-width: 300px) and (max-width: 350px)", 390, 800)).toBe(false);
    expect(mediaMatches("(min-height: 900px), (max-height: 900px)", 390, 800)).toBe(true);
    expect(mediaMatches("(orientation: portrait)", 390, 800)).toBe(true);
    expect(mediaMatches("(orientation: landscape)", 390, 800)).toBe(false);
    expect(mediaMatches("not (min-width: 500px)", 390, 800)).toBe(true);
    expect(mediaMatches("@media screen and (min-width: 100px)", 390, 800)).toBe(true);
    expect(mediaMatches("(prefers-color-scheme: dark)", 390, 800)).toBe(false);
    expect(mediaMatches("garbage", 390, 800)).toBe(false);
  });

  it.each(["hash", "deviceID", "browser"])("entity: %s isn't available: says so and shows the default card", async (entity) => {
    const r = await setup({ ...base, entity, default: "default" }, {});
    expect(r.text()).toContain("isn't available in the app");
    expect(shown(r)).toEqual(["states.default"]);
  });

  it("transition and transition_time are accepted and have no effect", async () => {
    expect(shown(await setup({ ...base, transition: "slide-left", transition_time: 300 }))).toEqual(["states.Home"]);
  });

  it("asks for an entity and for states", async () => {
    expect(await setup({ type: base.type, states }).then((r) => r.text())).toContain("`entity`");
    expect(await setup({ type: base.type, entity: "", states }).then((r) => r.text())).toContain("`entity`");
    expect(await setup({ type: base.type, entity: "switch.fan" }).then((r) => r.text())).toContain("`states`");
    expect(await setup({ type: base.type, entity: "switch.fan", states: [1] }).then((r) => r.text())).toContain("`states`");
  });

  it("speaks Hungarian when the app does", async () => {
    expect(await setup({ type: base.type, states }, {}, "hu").then((r) => r.text())).toContain("entity");
    expect(await setup({ type: base.type, states }, {}, "hu").then((r) => r.text())).toContain("Ehhez");
  });

  it("has no services or leaks", async () => {
    const r = await setup(base);
    expect(r.calls).toEqual([]);
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
  });

  for (const s of stories) it(`story: ${s.name}`, async () => { await renderStory(Card, s, { manifest }); });
});
