import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { segments } from "../src/template.ts";
import manifest from "../manifest.json" with { type: "json" };

const entities = {
  ...mock.entities(
    mock.light("light.bed_light"),
    mock.climate("climate.ecobee", { current_temperature: 23.4 }),
    mock.sensor("sensor.battery_a", 12, { unit: "%", device_class: "battery" }),
    mock.sensor("sensor.battery_b", 80, { unit: "%", device_class: "battery" }),
    mock.sensor("sensor.secret", 1),
  ),
  "cover.garage_door": { state: "open", attributes: { device_class: "garage", friendly_name: "Garage" } },
  "alarm_control_panel.alarm": { state: "armed_home", attributes: { friendly_name: "Alarm" } },
};
const setup = async (config: Record<string, unknown>, e: Record<string, unknown> = entities) => {
  const r = await render(Card, { manifest, config: { type: "custom:config-template-card", ...config } as Record<string, JSONValue>, entities: e as never });
  return { r, c: r.childCard(r.find("ChildCard")) };
};

describe("config-template-card", () => {
  it("segments", () => {
    expect(segments("a ${x} b ${ {a:1}.a }")).toEqual([[2, 6], [9, 21]]);
    expect(segments("${'}'}")).toEqual([[0, 6]]);
  });
  it("README main example: type, names and entity from templates", async () => {
    const { c } = await setup({
      variables: { LIGHT_STATE: "states['light.bed_light'].state", GARAGE_STATE: "states['cover.garage_door'].state" },
      entities: ["light.bed_light", "cover.garage_door", "alarm_control_panel.alarm", "climate.ecobee"],
      card: {
        type: "${LIGHT_STATE === 'on' ? 'glance' : 'entities'}",
        entities: [
          { entity: "alarm_control_panel.alarm", name: "${GARAGE_STATE === 'open' && states['alarm_control_panel.alarm'].state === 'armed_home' ? 'Close the garage!' : ''}" },
          { entity: "climate.ecobee", name: "${states['climate.ecobee'].attributes.current_temperature > 22 ? 'Cozy' : 'Too Hot/Cold'}" },
          { entity: "${LIGHT_STATE === 'on' ? 'light.bed_light' : 'climate.ecobee'}", icon: "${GARAGE_STATE === 'open' ? 'mdi:hotel' : '' }" },
        ],
      },
    });
    expect(c.dropped).toEqual([]);
    expect(c.card).toEqual({ type: "glance", entities: [
      { entity: "alarm_control_panel.alarm", name: "Close the garage!" }, { entity: "climate.ecobee", name: "Cozy" }, { entity: "light.bed_light", icon: "mdi:hotel" },
    ] });
  });
  it("list variables, vars[0], text joins, types kept, output and config", async () => {
    const { c } = await setup({
      variables: ["states['light.bed_light']", "vars[0].state === 'on' ? 'Light On' : 'Light Off'"],
      entities: ["light.bed_light", "sensor.battery_a", "sensor.battery_b"],
      card: {
        type: "entities", title: "Batteries: ${output.entities.length}", state_color: "${vars[1] === 'Light On'}",
        entities: "${Object.keys(states).filter((id) => states[id].attributes.device_class === 'battery')}",
        name: "${config.card.type} / ${vars[1]}",
      },
    });
    expect(c.card.state_color).toBe(true);
    expect(c.card.entities).toEqual(["sensor.battery_a", "sensor.battery_b"]);
    expect(c.card.name).toBe("entities / Light On");
  });
  it("statements, functions in variables, static variables, $! pass-through, errors", async () => {
    const { c } = await setup({
      staticVariables: { BATTERIES: "Object.keys(states).filter((id) => id.includes('battery'))" },
      variables: { setTempMessage: "temp => { if (temp < 20) { return 'Quick, get a blanket!'; } return 'Cozy!'; }", currentTemp: "states['climate.ecobee'].attributes.current_temperature", LOW: "BATTERIES.filter((id) => Number(states[id].state) < 20)" },
      entities: ["climate.ecobee", "sensor.battery_a", "sensor.battery_b"],
      card: {
        type: "entities", title: "${LOW.length} of ${BATTERIES.length} batteries low",
        entities: [{ entity: "climate.ecobee", name: "${ setTempMessage(currentTemp) }" }, "${\n  const list = [];\n  list.push('sensor.' + 'battery_b');\n  list[0];\n}"],
        label: "$! ${value} items", broken: "${nope.x}", partly: "a ${nope.x} b",
      },
    });
    expect(c.card.title).toBe("1 of 2 batteries low");
    expect(c.card.entities).toEqual([{ entity: "climate.ecobee", name: "Cozy!" }, "sensor.battery_b"]);
    expect(c.card.label).toBe("${value} items");
    expect(c.card.broken).toBeNull();
    expect(c.card.partly).toBe("a <error> b");
  });
  it("the app refuses unreadable entities and action templates", async () => {
    const { c } = await setup({
      entities: ["light.bed_light"],
      card: { type: "button", entity: "${'sensor.' + 'secret'}", tap_action: { action: "perform-action", perform_action: "${'lock.unlock'}" }, name: "${'ok'}" },
    });
    expect(c.dropped).toEqual(["entity", "tap_action.perform_action"]);
    expect(c.card.name).toBe("ok");
  });
  it("rows inside an entities card; element and missing config", async () => {
    const { c } = await setup({ variables: ["states['light.bed_light'].state"], entities: ["light.bed_light"], row: { type: "section", label: "${vars[0] === 'on' ? 'Light On' : 'Light Off'}" } });
    expect(c.card).toEqual({ type: "section", label: "Light On" });
    const r = await render(Card, { manifest, config: { type: "custom:config-template-card", element: { type: "icon", icon: "${'mdi:home'}" } } });
    expect(r.text()).toContain("aren't supported");
    expect((await render(Card, { manifest, config: { type: "custom:config-template-card" } })).text()).toContain("Set `card`");
  });
  it("hass helpers and window", async () => {
    const { c } = await setup({ entities: ["sensor.battery_a"], card: { type: "markdown", content: "${hass.formatEntityState(states['sensor.battery_a'])} at ${window.innerHeight > 0 ? 'ok' : 'no'}" } });
    expect(c.card.content).toBe("12% at ok");
  });
});
