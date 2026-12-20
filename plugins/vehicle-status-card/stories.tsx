// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, type Rendered } from "@homatic/testing";
import { config, entities, templates } from "./test/fixtures.ts";

const base = { entities: entities(), templates, locale: { language: "en", uses24h: true } };
const tap = (...labels: string[]) => async (r: Rendered) => {
  for (const l of labels) await r.press(r.find("Pressable", (b) => b.props.accessibilityLabel === l));
};

export default defineStories([
  { name: "Full card", config, ...base },
  { name: "Indicators only", config: { type: "custom:vehicle-status-card", name: "My EV", indicator_rows: config.indicator_rows }, ...base },
  { name: "Indicator options", config: { type: "custom:vehicle-status-card", indicator_rows: [{ global_icon_size: 26, alignment: "center", row_items: [{ type: "entity", entity: "sensor.car_soc", name: "Charge", show_name: true, color: "#34c759", row_reverse: true }, { type: "entity", entity: "sensor.car_range", name: "Range", show_name: true, column_reverse: true, icon: "mdi:map-marker-distance" }, { type: "entity", entity: "lock.car_lock", state_color: true, show_name: true, name: "Doors" }] }] }, ...base },
  { name: "Scrolling indicator row", config: { type: "custom:vehicle-status-card", indicator_rows: [{ no_wrap: true, row_items: config.indicator_rows[0]!.row_items }] }, ...base },
  { name: "Indicator group sheet", config, ...base, play: tap("Tires") },
  { name: "Legacy indicators", config: { type: "custom:vehicle-status-card", indicators: { single: [{ entity: "sensor.car_soc" }], group: [{ name: "Tires", icon: "mdi:car-tire-alert", items: [{ entity: "sensor.tire_fl", name: "FL" }] }] } }, ...base },
  { name: "Range bars in a row", config: { ...config, layout_config: { range_info_config: { layout: "row" } }, range_info: [config.range_info[0]!, { energy_level: { entity: "sensor.car_range", max_value: 600, value_position: "inside" }, color_blocks: true, color_thresholds: [{ value: 0, color: "red" }, { value: 30, color: "orange" }, { value: 60, color: "green" }] }] }, ...base },
  { name: "Images", config: { ...config, layout_config: { images_swipe: { autoplay: true, delay: 4000, height: 120 } } }, ...base },
  { name: "Buttons in pages", config: { ...config, images: undefined as never, layout_config: { button_grid: { rows: 1, columns: 2, swipe: true } } }, ...base },
  { name: "Button default card", config, ...base, play: tap("Doors") },
  { name: "Button tire card", config, ...base, play: tap("Tires") },
  { name: "Button custom card", config, ...base, play: tap("Extra") },
  { name: "Section order and hidden name", config: { ...config, layout_config: { hide_card_name: true, section_order: ["buttons", "range_info", "indicators"] } }, ...base },
  { name: "Hungarian", config, ...base, locale: { language: "hu", uses24h: true } },
  { name: "Unavailable entities", config, ...base, entities: entities({ unavailable: true }) },
  { name: "Action error", config: { ...config, button_cards: [{ name: "Climate", button_type: "action", entity: "switch.car_climate", icon: "mdi:air-conditioner", tap_action: { action: "toggle" } }] }, ...base, serviceError: "EFAILED", play: tap("Climate") },
  { name: "No sections configured", config: { type: "custom:vehicle-status-card" }, ...base },
]);
