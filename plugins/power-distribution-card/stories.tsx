// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { ents } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const base = [{ entity: "sensor.home", preset: "home" }, { entity: "sensor.solar", preset: "solar" }, { entity: "sensor.battery", preset: "battery" }, { entity: "sensor.grid", preset: "grid" }];
const bars = { type: "bars", bars: [{ preset: "autarky", name: "Autarky" }, { preset: "ratio", name: "Ratio" }] };
const c = (extra: Record<string, unknown> = {}, entities: unknown[] = base) => ({ type: "custom:power-distribution-card", title: "Power", entities, center: bars, ...extra });
const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ name, config, entities: ents() as never, locale: en, ...extra });

export default defineStories([
  s("Home, solar, battery, grid with bars", c()),
  s("Hungarian", c(), { locale: { language: "hu", uses24h: true } }),
  s("Dark", c(), { theme: { colorScheme: "dark" } }),
  s("Every preset", c({ center: { type: "none" } }, ["home", "solar", "battery", "grid", "car_charger", "consumer", "hydro", "pool", "producer", "wind", "heating"].map((p, i) => ({ preset: p, entity: ["sensor.home", "sensor.solar", "sensor.battery", "sensor.grid", "sensor.car", "sensor.lamp", "sensor.hydro", "sensor.pool", "sensor.wind", "sensor.wind", "sensor.heating"][i] })))),
  s("Placeholder items", c({ center: { type: "none" } }, [{ entity: "sensor.solar", preset: "solar" }, {}, { preset: "placeholder" }, { entity: "sensor.home", preset: "home" }])),
  s("Animation: slide", c({ animation: "slide" })),
  s("Animation: none", c({ animation: "none" })),
  s("Animation: flash", c({ animation: "flash" })),
  s("Centre: none", c({ center: { type: "none" } })),
  s("Centre: a custom bar with bounds and colours", c({ center: { type: "bars", bars: [{ entity: "sensor.battery_pct", name: "Battery", bar_color: "#2ecc71", bar_bg_color: "#555555", lower_bound: 20, upper_bound: 80 }, { entity: "sensor.autarky", preset: "", name: "Grid", unit_of_measurement: "%", invert_value: true, bar_color: "red" }, { preset: "autarky" }] } })),
  s("Centre: card", c({ center: { type: "card", card: { type: "glance", entities: ["sensor.solar"] } } }), { childCards: { "center.card": "Glance: Solar sensor 3400 W" } }),
  s("Bar actions", c({ center: { type: "bars", bars: [{ entity: "sensor.battery_pct", name: "Battery", tap_action: { action: "more-info" }, double_tap_action: { action: "navigate", navigation_path: "/battery" } }] } })),
  s("Invert value and arrow", c({ center: { type: "none" } }, [{ entity: "sensor.solar", preset: "solar", invert_value: true, display_abs: false }, { entity: "sensor.home", preset: "home", invert_arrow: true }])),
  s("Hide arrows, display_abs false, decimals", c({ center: { type: "none" } }, [{ entity: "sensor.home", preset: "home", hide_arrows: true, display_abs: false, decimals: 0 }, { entity: "sensor.solar", preset: "solar", decimals: 1 }])),
  s("Units: kW, adaptive, W", c({ center: { type: "none" } }, [{ entity: "sensor.grid", preset: "grid", unit_of_display: "kW" }, { entity: "sensor.solar", preset: "solar", unit_of_display: "adaptive" }, { entity: "sensor.lamp", preset: "consumer", unit_of_display: "adaptive" }, { entity: "sensor.home", preset: "home", unit_of_display: "W", unit_of_measurement: "W" }])),
  s("Colours by value", c({ center: { type: "none" } }, [{ entity: "sensor.battery", preset: "battery", icon_color: { bigger: "green", equal: "", smaller: "red" }, arrow_color: { bigger: "#2ecc71", smaller: "#e74c3c" } }, { entity: "sensor.home", preset: "home", color_threshold: -4000, icon_color: { bigger: "orange" } }])),
  s("Threshold ignores small values", c({ center: { type: "none" } }, [{ entity: "sensor.small", preset: "producer", threshold: 2 }, { entity: "sensor.lamp", preset: "consumer", threshold: 20 }])),
  s("Icon, name and attribute", c({ center: { type: "none" } }, [{ entity: "climate.heating", attribute: "current_temperature", name: "Dishwasher", icon: "mdi:dishwasher", unit_of_measurement: "W", preset: "consumer" }])),
  s("Secondary info", c({ center: { type: "none" } }, [{ entity: "sensor.solar", preset: "solar", secondary_info_entity: "sensor.battery_pct" }, { entity: "climate.heating", preset: "heating", secondary_info_entity: "climate.heating", secondary_info_attribute: "min_temp", secondary_info_decimals: 1 }, { entity: "sensor.home", preset: "home", secondary_info_entity: "sensor.autarky", secondary_info_replace_name: true }])),
  s("Battery level and grid buy/sell", c({ center: { type: "none" } }, [{ entity: "sensor.battery", preset: "battery", battery_percentage_entity: "sensor.battery_pct" }, { entity: "sensor.grid", preset: "grid", grid_buy_entity: "sensor.grid_buy", grid_sell_entity: "sensor.grid_sell" }])),
  s("Producer, consumer and calc_excluded", c({}, [{ entity: "sensor.solar", preset: "solar" }, { entity: "sensor.wind", preset: "producer", calc_excluded: true }, { entity: "sensor.pool", preset: "consumer", consumer: true }, { entity: "sensor.car", preset: "car_charger", consumer: false }])),
  s("Actions on items", c({}, [{ entity: "sensor.solar", preset: "solar", tap_action: { action: "navigate", navigation_path: "/solar" }, double_tap_action: { action: "more-info" } }, { entity: "sensor.home", preset: "home" }])),
  s("Action fails", c({}, [{ entity: "sensor.solar", preset: "solar", tap_action: { action: "call-service", service: "light.turn_on", target: { entity_id: "sensor.solar" } } }]), { serviceError: "EFAILED", play: async (r: any) => { await r.press(r.findAll("Pressable")[0]); } }),
  s("Unavailable and missing entities", c({}, [{ entity: "sensor.broken", preset: "solar" }, { entity: "sensor.missing", preset: "home" }])),
  s("No entities", { type: "custom:power-distribution-card" }),
]);
