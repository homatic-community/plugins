// Storybook scenarios (`npm run storybook`): one per documented option and error state.
// CI renders every story (registry/test/stories.test.tsx). A tab card has no entities or services of its own, so there
// is no "unavailable" or "service error" story: the child cards (drawn by the app) handle those.
import { defineStories } from "@homatic/testing";

const tabs = [
  { card: { type: "button", entity: "light.bed_light" }, attributes: { label: "Button", icon: "mdi:gesture-tap" } },
  { card: { type: "entities", entities: ["sensor.co2", "sensor.outside_temperature"] }, attributes: { label: "Sensors", icon: "mdi:pause" } },
  { card: { type: "markdown", content: "Notes" }, attributes: { label: "Notes", icon: "mdi:note-text" } },
];
const config = { type: "custom:tabbed-card", tabs };
const childCards = { "tabs[0].card": "Bed light (button)", "tabs[1].card": "CO2, Outside temperature (entities)", "tabs[2].card": "Notes" };
const locale = { language: "en", uses24h: true };
const press = (label: string) => async (r: import("@homatic/testing").Rendered) => {
  await r.press(r.find("Pressable", (n) => n.props.accessibilityLabel === label));
};

export default defineStories([
  { name: "First tab", config, childCards, locale },
  { name: "Hungarian", config: { ...config, tabs: [{ card: tabs[0]!.card }, { card: tabs[1]!.card }] }, childCards, locale: { language: "hu", uses24h: true } },
  { name: "Second tab selected", config, childCards, locale, play: press("Sensors") },
  { name: "options.defaultTabIndex", config: { ...config, options: { defaultTabIndex: 2 } }, childCards, locale },
  { name: "Global attributes", config: { ...config, attributes: { icon: "mdi:fire" }, tabs: tabs.map((t) => ({ card: t.card, attributes: { label: t.attributes.label } })) }, childCards, locale },
  { name: "Per-tab attributes", config, childCards, locale },
  { name: "attributes.stacked", config: { ...config, attributes: { stacked: true } }, childCards, locale },
  { name: "attributes.minWidth", config: { ...config, attributes: { minWidth: true } }, childCards, locale },
  { name: "attributes.isMinWidthIndicator", config: { ...config, attributes: { isMinWidthIndicator: true } }, childCards, locale },
  { name: "attributes.isFadingIndicator (no effect)", config: { ...config, attributes: { isFadingIndicator: true } }, childCards, locale },
  {
    name: "Global styles",
    config: { ...config, styles: { "--mdc-theme-primary": "#ffcc00", "--mdc-tab-text-label-color-default": "rgba(255, 128, 0, 0.8)", "--mdc-typography-button-font-size": "16px" } },
    childCards, locale,
  },
  { name: "Per-tab styles", config: { ...config, tabs: tabs.map((t, i) => (i === 1 ? { ...t, styles: { "--mdc-theme-primary": "#ff0066" } } : t)) }, childCards, locale, play: press("Sensors") },
  { name: "Tab without card", config: { ...config, tabs: [{ attributes: { label: "Empty" } }, tabs[1]] }, childCards, locale },
  { name: "No tabs", config: { type: "custom:tabbed-card" }, locale },
]);
