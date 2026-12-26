// Storybook scenarios (`npm run storybook`): one per documented option and error state. The storybook draws the
// child card as a placeholder with the config the app would render (templates applied).
import { defineStories } from "@homatic/testing";
import { entities } from "./test/fixtures.ts";

const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  ({ name, config: { type: "custom:config-template-card", ...config }, entities: entities as never, locale: { language: "en", uses24h: true }, ...extra });

export default defineStories([
  s("Main example", {
    variables: { LIGHT_STATE: "states['light.bed_light'].state", GARAGE_STATE: "states['cover.garage_door'].state" },
    entities: ["light.bed_light", "cover.garage_door", "alarm_control_panel.alarm", "climate.ecobee"],
    card: { type: "${LIGHT_STATE === 'on' ? 'glance' : 'entities'}", entities: [
      { entity: "alarm_control_panel.alarm", name: "${GARAGE_STATE === 'open' && states['alarm_control_panel.alarm'].state === 'armed_home' ? 'Close the garage!' : ''}" },
      { entity: "climate.ecobee", name: "${states['climate.ecobee'].attributes.current_temperature > 22 ? 'Cozy' : 'Too Hot/Cold'}" },
      { entity: "${LIGHT_STATE === 'on' ? 'light.bed_light' : 'climate.ecobee'}", icon: "${GARAGE_STATE === 'open' ? 'mdi:hotel' : '' }" },
    ] },
  }),
  s("List variables and vars[0]", { variables: ["states['light.bed_light']"], entities: ["light.bed_light"], card: { type: "light", entity: "${vars[0].entity_id}", name: "${vars[0].state === 'on' ? 'Light On' : 'Light Off'}" } }),
  s("Entities list from a template", { variables: { BATTERIES: "Object.keys(states).filter((id) => states[id].attributes.device_class === 'battery')", LOW: "BATTERIES.filter((id) => Number(states[id].state) < 20)" }, entities: ["sensor.battery_a", "sensor.battery_b"],
    card: { type: "entities", title: "${LOW.length ? 'Low batteries: ' + LOW.length : 'All batteries OK'}", entities: "${LOW.length ? LOW : [{ type: 'section', label: 'Nothing to charge' }]}" } }),
  s("Tile icon and colour from state", { entities: ["binary_sensor.front_door"], card: { type: "tile", entity: "binary_sensor.front_door", icon: "${states[config.card.entity].state === 'on' ? 'mdi:door-open' : 'mdi:door-closed'}", color: "${states[config.card.entity].state === 'on' ? 'red' : 'green'}" } }),
  s("Functions in variables", { variables: { setTempMessage: "temp => {\n  if (temp < 20) {\n    return 'Quick, get a blanket!';\n  }\n  if (temp <= 22) {\n    return 'Cozy!';\n  }\n  return \"It's getting hot in here...\";\n}", currentTemp: "states['climate.ecobee'].attributes.current_temperature" }, entities: ["climate.ecobee"], card: { type: "entities", entities: [{ entity: "climate.ecobee", name: "${ setTempMessage(currentTemp) }" }] } }),
  s("Static variables and output", { staticVariables: { BATTERIES: "Object.keys(states).filter((id) => id.includes('battery'))" }, variables: { LOW: "BATTERIES.filter((id) => Number(states[id].state) < 20)" }, entities: ["sensor.battery_a", "sensor.battery_b"],
    card: { type: "entities", entities: "${BATTERIES}", title: "${LOW.length} of ${output.entities.length} batteries low" } }),
  s("Several statements and $! pass-through", { variables: { MODEL: "'gfs'" }, entities: ["light.bed_light"], card: { type: "entities", title: "Forecast (${MODEL})", entities: "${\n  const list = [];\n  list.push('light.' + 'bed_light');\n  list;\n}", label: "$! ${value} items" } }),
  s("Markdown with hass helpers", { entities: ["sensor.battery_a"], card: { type: "markdown", content: "### Battery ${hass.formatEntityState(states['sensor.battery_a'])}" } }),
  s("Row in an entities card", { variables: ["states['light.bed_light'].state"], entities: ["light.bed_light"], row: { type: "section", label: "${vars[0] === 'on' ? 'Light On' : 'Light Off'}" } }),
  s("Refused: unlisted entity and templated action", { entities: ["light.bed_light"], card: { type: "button", entity: "${'sensor.' + 'secret'}", name: "${'Run'}", tap_action: { action: "perform-action", perform_action: "${'lock.unlock'}" } } }),
  s("Template error", { entities: [], card: { type: "entities", title: "Value: ${states['sensor.nope'].state}", entities: ["light.bed_light"] } }),
  s("Element (not supported)", { entities: ["light.bed_light"], element: { type: "icon", icon: "${'mdi:home'}" } }),
  s("Missing card", {}),
]);
