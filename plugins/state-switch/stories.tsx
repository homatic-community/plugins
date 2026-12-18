// Storybook scenarios (`npm run storybook`): one per documented option and error state.
// CI renders every story (registry/test/stories.test.tsx). The card has no services, so no "service error" story.
import { defineStories, mock } from "@homatic/testing";

const states = {
  Home: { type: "entities", title: "Lights", entities: ["light.bed_light", "light.ceiling_lights"] },
  Away: { type: "alarm-panel", entity: "alarm_control_panel.alarm" },
  Guests: { type: "glance", title: "Guests", entities: ["light.bed_light"] },
  default: { type: "markdown", content: "Unknown mode" },
};
const config = { type: "custom:state-switch", entity: "input_select.home_mode", states };
const mode = (state: string) => ({ "input_select.home_mode": { state, attributes: { friendly_name: "Home mode", options: ["Home", "Away", "Guests"] } } });
const childCards = { "states.Home": "Lights: Bed light, Ceiling lights", "states.Away": "Alarm panel", "states.Guests": "Guests: Bed light", "states.default": "Unknown mode", "states.unavailable": "Offline" };
const locale = { language: "en", uses24h: true };

export default defineStories([
  { name: "Home", config, entities: mode("Home"), childCards, locale },
  { name: "Hungarian", config: { ...config, entity: "" }, entities: mode("Home"), childCards, locale: { language: "hu", uses24h: true } },
  { name: "Away", config, entities: mode("Away"), childCards, locale },
  { name: "Switching state", config, entities: mode("Home"), childCards, locale, play: async (r) => { await r.setEntity("input_select.home_mode", "Guests"); } },
  { name: "default: unlisted state", config: { ...config, default: "default" }, entities: mode("Holiday"), childCards, locale },
  { name: "On/off entity", config: { type: "custom:state-switch", entity: "light.desk", states: { on: { type: "markdown", content: "On" }, off: { type: "markdown", content: "Off" } } }, entities: mock.entities(mock.light("light.desk", { brightness: 150 })), childCards: { "states.on": "The lamp is on", "states.off": "The lamp is off" }, locale },
  { name: "transition (no effect)", config: { ...config, transition: "slide-left", transition_time: 300 }, entities: mode("Home"), childCards, locale },
  { name: "Unavailable entity", config: { ...config, default: "default", states: { ...states, unavailable: { type: "markdown", content: "Offline" } } }, entities: mode("unavailable"), childCards, locale },
  { name: "Unavailable entity, no default", config, entities: mode("unavailable"), childCards, locale },
  { name: "Missing entity, default", config: { ...config, default: "default" }, entities: {}, childCards, locale },
  { name: "entity: template", config: { ...config, entity: "template", template: "{{ 'Home' if is_state('input_boolean.someone_home', 'on') else 'Away' }}" }, entities: { "input_boolean.someone_home": "on" }, childCards, locale },
  { name: "entity as a template string", config: { ...config, entity: "{{ 'Guests' if is_state('input_boolean.someone_home', 'on') else 'Away' }}" }, entities: { "input_boolean.someone_home": "on" }, childCards, locale },
  { name: "entity: template (fails)", config: { ...config, entity: "template", template: "{% for x in y %}a{% endfor %}", default: "default" }, childCards, locale },
  { name: "entity: user", config: { ...config, entity: "user", default: "default", states: { Anna: states.Home, Bob: states.Away, default: states.default } }, childCards: { "states.Anna": "Anna's lights", "states.Bob": "Bob's alarm", "states.default": "Unknown user" }, locale, user: { name: "Anna" } },
  { name: "entity: user (not listed)", config: { ...config, entity: "user", default: "default", states: { Bob: states.Away, default: states.default } }, childCards, locale },
  { name: "entity: group (user)", config: { ...config, entity: "group", states: { admin: states.Home, user: states.Away } }, childCards, locale, user: { isAdmin: false } },
  { name: "entity: mediaquery (wide)", config: { ...config, entity: "mediaquery", states: { "(min-width: 1000px)": states.Home, "(min-width: 500px)": states.Guests, all: states.Away } }, childCards: { 'states["(min-width: 1000px)"]': "Wide layout", 'states["(min-width: 500px)"]': "Medium layout", "states.all": "Small layout" }, locale, layout: { viewportWidth: 1100, viewportHeight: 800 } },
  { name: "entity: mediaquery (phone)", config: { ...config, entity: "mediaquery", states: { "(min-width: 1000px)": states.Home, "(max-width: 500px) and (orientation: portrait)": states.Guests, all: states.Away } }, childCards: { 'states["(max-width: 500px) and (orientation: portrait)"]': "Phone layout" }, locale },
  { name: "entity: hash (unsupported)", config: { ...config, entity: "hash", default: "default" }, entities: {}, childCards, locale },
  { name: "State names with spaces and dashes", config: { ...config, states: { "Not home": states.Away, "away-2": states.Guests } }, entities: mode("Not home"), childCards: { 'states["Not home"]': "Alarm panel" }, locale },
  { name: "State name with a quote", config: { ...config, states: { 'a"b': states.Away } }, entities: mode('a"b'), childCards, locale },
  { name: "No entity", config: { type: "custom:state-switch", states }, locale },
  { name: "No states", config: { type: "custom:state-switch", entity: "switch.fan" }, entities: { "switch.fan": "on" }, locale },
]);
