// Storybook scenarios (`npm run storybook`): every module type, design options, logic, actions and error states.
import { defineStories, mock } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import { card, entities, mod, overview, type } from "./test/fixtures.ts";

type O = Record<string, JSONValue>;
type Play = (r: { press(n: unknown): Promise<void>; find(t: string, p?: (n: { props: Record<string, unknown> }) => boolean): unknown }) => Promise<void>;
const en = { language: "en", uses24h: true };
const s = (name: string, config: O, extra: Record<string, unknown> = {}) => ({ name, config, entities: entities() as never, locale: en, history: mock.history.auto, forecasts: mock.forecast, ...extra });
const one = (name: string, m: O, extra: Record<string, unknown> = {}) => s(name, card([m]), extra);
const todo = { "todo.get_items": { "todo.shopping": { items: [{ uid: "1", summary: "Milk", status: "needs_action" }, { uid: "2", summary: "Bread", status: "needs_action", due: "2026-12-21" }, { uid: "3", summary: "Coffee beans", status: "completed" }] } } };
const pressFirst: Play = async (r) => { await r.press(r.find("Pressable")); };

export default defineStories([
  s("Overview", overview),
  s("Overview (Hungarian)", overview, { locale: { language: "hu", uses24h: true } }),
  s("Overview (light mode)", overview, { theme: { colorScheme: "light" } }),

  // Content
  s("Text: sizes, icons, alignment", card([
    mod("text", { text: "Centred headline", font_size: 24, bold: true }, "t1"),
    mod("text", { text: "Left with an icon", alignment: "left", icon: "mdi:information-outline", icon_color: "#2196f3", font_size: 16 }, "t2"),
    mod("text", { rich_text_content: "<p>Rich <b>text</b> from the editor</p>", alignment: "right", font_size: 14, color: "#9e9e9e" }, "t3"),
    mod("text", { text: "uppercase, icon after", uppercase: true, icon: "mdi:arrow-right", icon_position: "after", font_size: 13 }, "t4"),
  ])),
  one("Text: unified template", mod("text", { text: "x", unified_template_mode: true, unified_template: "{\"content\": \"It is {{ states('sensor.temperature') }} °C\", \"color\": \"#ff9800\", \"icon\": \"mdi:thermometer\"}" })),
  s("Separator styles", card([
    mod("separator", { separator_style: "line", thickness: 1 }, "s1"),
    mod("separator", { separator_style: "double_line", thickness: 2, color: "#2196f3" }, "s2"),
    mod("separator", { separator_style: "dotted", thickness: 3 }, "s3"),
    mod("separator", { separator_style: "line", show_title: true, title: "Section", title_icon: "mdi:star", title_color: "#ff9800" }, "s4"),
    mod("separator", { separator_style: "shadow", thickness: 6, width_percent: "60%" }, "s5"),
  ])),
  s("Image: /local/ file and entity picture", card([
    mod("image", { image_type: "url", image: "/local/images/garden.jpg", aspect_ratio: "16/9", border_radius: 12 }, "i1"),
    mod("image", { image_type: "entity", image_entity: "camera.driveway", width: 160, height: 90, alignment: "left" }, "i2"),
    mod("image", { image_type: "url", image: "https://example.com/remote.png", height: 80 }, "i3"),
  ])),
  one("Markdown", mod("markdown", { markdown_content: "## Welcome home\nThe **living room** is at {{ states('sensor.temperature') }} °C.\n\n- Lights: {{ states('light.living_room') }}\n- Coffee: {{ states('switch.coffee') }}\n\n> Have a nice evening\n\n| Room | Temp |\n|---|---|\n| Living | 21.6 |\n| Kitchen | 20.1 |" })),
  s("Clock", card([mod("clock", { time_format: "24", show_seconds: false, show_date: true, date_style: "long", time_size: 44 }), mod("animated_clock", { time_format: "12" }, "ac")])),
  one("Camera", mod("camera", { entity: "camera.driveway", show_name: true, name_position: "bottom-left", refresh_interval: 10 })),
  one("Camera grid", mod("camera_grid", { columns: 2, tiles: [{ id: "a", type: "camera", entity: "camera.driveway" }, { id: "b", type: "clock" }, { id: "c", type: "text", text: "Front yard" }, { id: "d", type: "camera", entity: "camera.backyard", name: "Backyard" }] })),
  one("Native HA card", mod("native_card", { card_type: "hui-entities-card", card_config: { type: "entities", entities: ["light.living_room", "switch.coffee"] } }), { childCards: { "layout.rows[0].columns[0].modules[0].card_config": "Entities card: Living room, Coffee machine" } }),

  // Data
  one("Icons: active and inactive", mod("icon", { columns: 3, icons: [
    { id: "a", entity: "light.living_room", icon_inactive: "mdi:lightbulb-outline", icon_active: "mdi:lightbulb", use_state_color_for_active_icon: true, name: "Ceiling" },
    { id: "b", entity: "light.kitchen", icon_inactive: "mdi:lightbulb-outline", icon_active: "mdi:lightbulb", icon_background: "circle", icon_background_color: "#37474f", name: "Kitchen" },
    { id: "c", entity: "sensor.power", active_state: ">= 1000", icon_inactive: "mdi:flash-outline", icon_active: "mdi:flash", active_icon_color: "#ff5722", custom_active_state_text: "High load" },
  ] })),
  s("Icons: positions and static icons", card([
    mod("icon", { icon_position: "left", columns: 2, icons: [{ id: "a", entity: "switch.coffee", name: "Coffee" }, { id: "b", entity: "sensor.temperature" }] }, "ia"),
    mod("icon", { columns: 4, icons: [{ id: "s1", icon_mode: "static", icon_inactive: "mdi:home", inactive_icon_color: "#03a9f4" }, { id: "s2", icon_mode: "static", icon_inactive: "mdi:bell" }, { id: "s3", icon_mode: "static", icon_inactive: "mdi:cog" }] }, "ib"),
  ])),
  one("Info items in a grid", mod("info", { columns: 2, gap: 12, info_entities: [
    { id: "a", entity: "sensor.temperature", icon: "mdi:thermometer" },
    { id: "b", entity: "sensor.humidity", icon: "mdi:water-percent", icon_color: "#03a9f4" },
    { id: "c", entity: "sensor.power", name: "Power", icon_position: "top", overall_alignment: "center" },
    { id: "d", entity: "light.living_room", attribute: "brightness", name: "Brightness", name_value_layout: "horizontal" },
  ] })),
  s("Bars", card([
    mod("bar", { entity: "sensor.phone_battery", name: "Battery", height: 24, bar_color: "#4caf50" }, "b1"),
    mod("bar", { entity: "sensor.temperature", percentage_min: 0, percentage_max: 40, show_value: true, use_gradient: true, gradient_display_mode: "value-based", gradient_stops: [{ id: "1", position: 0, color: "#2196f3" }, { id: "2", position: 50, color: "#4caf50" }, { id: "3", position: 100, color: "#f44336" }], show_scale: true, scale_divisions: 5 }, "b2"),
    mod("bar", { entity: "sensor.humidity", bar_style: "minimal", value_position: "outside", left_enabled: true, left_title: "Humidity", left_entity: "sensor.humidity", right_enabled: true, right_title: "Power", right_entity: "sensor.power" }, "b3"),
    mod("bar", { entity: "sensor.power", percentage_max: 3000, bar_radius: "square", height: 12, limit_entity: "input_number.target", limit_color: "#ff9800", bar_direction: "right-to-left" }, "b4"),
    mod("bar", { entity: "sensor.humidity", name: "Comfort range", percentage_type: "range", range_start_entity: "counter.coffees", range_end_entity: "sensor.humidity", range_current_entity: "input_number.target", range_current_color: "#e91e63", height: 18, bar_color: "#26a69a" }, "b5"),
  ])),
  s("Gauges", card([], { layout: { rows: [{ id: "r", column_layout: "1-2-1-2", columns: [
    { id: "a", modules: [mod("gauge", { entity: "sensor.temperature", gauge_style: "modern", min_value: 0, max_value: 40, gauge_size: 160, gauge_color_mode: "gradient", gradient_stops: [{ id: "1", position: 0, color: "#2196f3" }, { id: "2", position: 100, color: "#f44336" }] }, "g1")] },
    { id: "b", modules: [mod("gauge", { entity: "sensor.power", gauge_style: "speedometer", max_value: 3000, gauge_size: 160, pointer_enabled: true, gauge_color_mode: "segments", segments: [{ id: "s1", from: 0, to: 1000, color: "#4caf50" }, { id: "s2", from: 1000, to: 2000, color: "#ff9800" }, { id: "s3", from: 2000, to: 3000, color: "#f44336" }], show_min_max: true }, "g2")] },
  ] }, { id: "r2", column_layout: "1-2-1-2", columns: [
    { id: "c", modules: [mod("gauge", { entity: "sensor.humidity", gauge_style: "radial", gauge_size: 150, show_name: false, gauge_color: "#03a9f4" }, "g3")] },
    { id: "d", modules: [mod("gauge", { entity: "sensor.phone_battery", gauge_style: "lines", gauge_size: 150, gauge_color: "#8bc34a", name_position: "bottom" }, "g4")] },
  ] }] } })),
  s("Graphs: line, bar, pie, forecast", card([
    mod("graphs", { title: "Climate", chart_type: "line", time_period: "24h", chart_height: 140, entities: [{ id: "a", entity: "sensor.temperature" }, { id: "b", entity: "sensor.humidity", color: "#03a9f4" }] }, "g1"),
    mod("graphs", { title: "Power", chart_type: "bar", time_period: "6h", chart_height: 120, entities: [{ id: "a", entity: "sensor.power" }], show_legend: false }, "g2"),
    mod("graphs", { title: "Share", chart_type: "donut", chart_height: 140, show_percentages: true, entities: [{ id: "a", entity: "sensor.power", name: "Power" }, { id: "b", entity: "sensor.humidity", name: "Humidity" }] }, "g3"),
    mod("graphs", { title: "Forecast", data_source: "forecast", forecast_entity: "weather.home", forecast_type: "daily", chart_type: "line", chart_height: 120, entities: [{ id: "a", entity: "weather.home", forecast_attribute: "temperature" }] }, "g4"),
  ])),
  one("Weather", mod("weather", { weather_entity: "weather.home", show_forecast: true, forecast_count: 5, show_pressure: true })),
  one("Status summary", mod("status_summary", { title: "Recent activity", entities: [{ id: "a", entity: "binary_sensor.front_door", color_mode: "time", time_colors: [{ threshold: 0, color: "#4caf50" }, { threshold: 60, color: "#9e9e9e" }] }, { id: "b", entity: "light.living_room", color_mode: "state", state_colors: { on: "#ffc107" } }, { id: "c", entity: "switch.coffee" }], sort_by: "custom" })),
  one("To-do list", mod("todo_list", { entity: "todo.shopping", show_completed: true }), { serviceResponses: todo }),

  // Controls
  s("Buttons", card([], { layout: { rows: [{ id: "r", column_layout: "1-2-1-2", gap: 8, columns: [
    { id: "a", modules: [mod("button", { label: "Movie mode", icon: "mdi:movie", show_icon: true, alignment: "justify", tap_action: { action: "perform-action", perform_action: "scene.turn_on", target: { entity_id: "scene.movie" } } }, "b1")] },
    { id: "b", modules: [mod("button", { label: "Coffee", style: "outline", background_color: "#795548", alignment: "justify", tap_action: { action: "toggle", entity: "switch.coffee" } }, "b2")] },
  ] }] } })),
  one("Spinbox", mod("spinbox", { entity: "input_number.target", min_value: 0, max_value: 100, step: 5, button_shape: "circle" })),
  s("Dropdowns", card([
    mod("dropdown", { source_mode: "entity", source_entity: "input_select.mode" }, "d1"),
    mod("dropdown", { placeholder: "Scenes", options: [{ id: "o1", label: "Relax", icon: "mdi:sofa", action: { action: "toggle", entity: "light.living_room" } }, { id: "o2", label: "Bright", action: { action: "perform-action", perform_action: "light.turn_on", data: { brightness_pct: 100 }, target: { entity_id: "light.kitchen" } } }] }, "d2"),
  ])),
  one("Toggle points", mod("toggle", { visual_style: "segmented", tracking_entity: "input_select.mode", toggle_points: [
    { id: "h", label: "Home", icon: "mdi:home", tap_action: { action: "perform-action", perform_action: "input_select.select_option", data: { option: "Home" }, target: { entity_id: "input_select.mode" } } },
    { id: "a", label: "Away", icon: "mdi:car", tap_action: { action: "perform-action", perform_action: "input_select.select_option", data: { option: "Away" }, target: { entity_id: "input_select.mode" } } },
    { id: "n", label: "Night", icon: "mdi:weather-night", tap_action: { action: "perform-action", perform_action: "input_select.select_option", data: { option: "Night" }, target: { entity_id: "input_select.mode" } } },
  ] })),
  one("Sliders", mod("slider_control", { bars: [
    { id: "a", type: "brightness", entity: "light.living_room", name: "Brightness" },
    { id: "b", type: "color_temp", entity: "light.living_room", name: "Warmth" },
    { id: "c", type: "rgb", entity: "light.living_room", name: "Hue" },
    { id: "d", type: "numeric", entity: "cover.living_room_blinds", name: "Blinds" },
  ], slider_height: 36, show_toggle: false })),
  one("Light presets", mod("light", { layout: "buttons", presets: [
    { id: "p1", name: "Warm", icon: "mdi:weather-sunset", entities: ["light.living_room"], brightness: 150, rgb_color: [255, 160, 60] },
    { id: "p2", name: "Cool", icon: "mdi:snowflake", entities: ["light.living_room", "light.kitchen"], color_temp: 200 },
    { id: "p3", name: "Off", icon: "mdi:power", action: "turn_off", entities: ["light.living_room", "light.kitchen"], button_color: "#424242" },
  ] })),
  one("Climate", mod("climate", { entity: "climate.living_room", show_fan_controls: true, show_preset_modes: true })),
  one("Cover", mod("cover", { entity: "cover.living_room_blinds", show_tilt_control: false })),
  one("Fan", mod("fan", { entity: "fan.bedroom", show_speed_steppers: true, show_direction: true })),
  one("Lock with PIN", mod("lock", { entity: "lock.front_door", unlock_style: "pin", unlock_pin: "1234", show_open_button: true })),
  s("Media player layouts", card([
    mod("media_player", { entity: "media_player.living_room", layout: "compact", show_volume: true, show_shuffle: true, show_repeat: true }, "m1"),
    mod("media_player", { entity: "media_player.living_room", layout: "mini" }, "m2"),
  ])),
  one("Humidifier", mod("humidifier", { entity: "humidifier.bedroom" })),
  s("Timers", card([mod("timer", { title: "Tea", icon: "mdi:tea", duration_seconds: 240, style: "circle", preset_durations: [120, 240, 300] }, "t1"), mod("timer", { timer_entity: "timer.laundry", style: "progress_bar", title: "Laundry" }, "t2")])),
  s("Helper inputs", card([
    mod("boolean_input", { entity: "input_boolean.guest_mode", show_state_text: true }, "i1"),
    mod("button_input", { entity: "input_button.doorbell", button_label: "Ring", button_icon: "mdi:bell" }, "i2"),
    mod("counter_input", { entity: "counter.coffees" }, "i3"),
    mod("number_input", { entity: "input_number.target" }, "i4"),
    mod("slider_input", { entity: "input_number.target", show_min_max: true }, "i5"),
    mod("select_input", { entity: "input_select.mode", select_style: "segmented" }, "i6"),
    mod("text_input", { entity: "input_text.note", show_character_count: true }, "i7"),
    mod("datetime_input", { entity: "input_datetime.alarm" }, "i8"),
    mod("color_input", { entity: "light.living_room", label: "Colour" }, "i9"),
  ])),

  // Layouts
  one("Horizontal and vertical layouts", mod("horizontal", { alignment: "space-between", gap: 8, modules: [
    mod("vertical", { gap: 2, modules: [mod("text", { text: "Temperature", font_size: 12, alignment: "left", color: "var(--secondary-text-color)" }, "vt1"), mod("text", { text: "21.6 °C", font_size: 22, alignment: "left" }, "vt2")] }, "v1"),
    mod("bar", { entity: "sensor.phone_battery", bar_width: 100, height: 14, show_percentage: false, design: { width: "120px" } }, "h2"),
  ] })),
  one("Stack overlay", mod("stack", { aspect_ratio: "16:9", modules: [
    mod("image", { image_type: "url", image: "/local/images/garden.jpg", aspect_ratio: "16/9", stack_layer: { anchor: "center" } }, "s1"),
    mod("text", { text: "Garden", font_size: 20, color: "#ffffff", stack_layer: { anchor: "bottom-left", offset_x: "12px", offset_y: "-10px" } }, "s2"),
  ] })),
  one("Grid layout", mod("grid_layout", { columns: 3, gap: 8, item_spans: { wide: { columns: 2 } }, modules: [
    mod("bar", { entity: "sensor.phone_battery", name: "Battery (2 columns)", height: 18, design: { background_color: "rgba(33,150,243,0.15)", border_radius: "12px", padding_top: "8px", padding_bottom: "8px", padding_left: "8px", padding_right: "8px" } }, "wide"),
    mod("gauge", { entity: "sensor.humidity", gauge_size: 90, show_name: false, value_font_size: 16 }, "g2"),
    mod("text", { text: "Cell 3", font_size: 15 }, "g3"),
    mod("text", { text: "Cell 4", font_size: 15 }, "g4"),
  ] })),
  one("Scroll row", mod("scroll_row", { item_width: "140px", gap: 10, modules: [
    mod("gauge", { entity: "sensor.temperature", gauge_size: 120, max_value: 40 }, "sr1"), mod("gauge", { entity: "sensor.humidity", gauge_size: 120 }, "sr2"), mod("gauge", { entity: "sensor.phone_battery", gauge_size: 120 }, "sr3"),
  ] })),
  one("State switcher", mod("state_switcher", { fallback_mode: "last", modules: [
    mod("text", { text: "Coffee machine is on", display_mode: "every", display_conditions: [{ id: "c", type: "template", template: "{{ is_state('switch.coffee', 'on') }}" }] }, "ss1"),
    mod("text", { text: "It's warm inside", display_mode: "every", display_conditions: [{ id: "c", type: "template", template: "{{ states('sensor.temperature') | float > 20 }}" }] }, "ss2"),
    mod("text", { text: "Nothing to report" }, "ss3"),
  ] })),
  one("Flip card", mod("flip_card", { flip_trigger: "tap", modules: [mod("text", { text: "Front: tap to flip" }, "f1"), mod("pagebreak", {}, "fb"), mod("text", { text: "Back side" }, "f2")] }), { play: pressFirst }),
  s("Accordion", card([
    mod("accordion", { title_text: "Details (closed)", title_icon: "mdi:information", modules: [mod("text", { text: "Hidden" }, "a1")] }, "acc1"),
    mod("accordion", { title_mode: "entity", title_entity: "sensor.temperature", default_open: true, modules: [mod("bar", { entity: "sensor.humidity", name: "Humidity" }, "a2")] }, "acc2"),
    mod("accordion", { title_text: "Opens while the light is on", open_mode: "every", open_conditions: [{ id: "c", type: "entity_state", entity: "light.living_room", operator: "=", value: "on" }], modules: [mod("text", { text: "Opened by a condition", font_size: 15 }, "a3")] }, "acc3"),
  ])),
  one("Tabs", mod("tabs", { alignment: "stretch", sections: [
    { id: "t1", title: "Climate", icon: "mdi:thermometer", modules: [mod("text", { text: "Living room", font_size: 15 }, "tm1"), mod("native_card", { card_type: "hui-entities-card", card_config: { type: "entities", entities: ["sensor.temperature"] } }, "tm2"), mod("info", { info_entities: [{ id: "h", entity: "sensor.humidity", icon: "mdi:water-percent" }] }, "tm4")] },
    { id: "t2", title: "Energy", icon: "mdi:flash", modules: [mod("clock", { show_date: false, time_size: 28 }, "tm3")] },
  ] }), { childCards: { "layout.rows[0].columns[0].modules[0].sections[0].modules[1].card_config": "Entities card: Temperature 21.6 °C" } }),
  one("Popup", mod("popup", { title_text: "Details", trigger_type: "button", trigger_button_text: "Open details", trigger_button_icon: "mdi:dots-horizontal-circle", modules: [mod("boolean_input", { entity: "switch.coffee" }, "p1"), mod("bar", { entity: "sensor.phone_battery", name: "Phone battery" }, "p2")] }), { play: pressFirst }),
  one("Carousel", mod("slider", { show_arrows: true, show_pagination: true, modules: [mod("text", { text: "Page one" }, "c1"), mod("pagebreak", {}, "cb"), mod("text", { text: "Page two" }, "c2")] })),

  // Design, responsive layout, logic, actions
  s("Design options", card([
    mod("text", { text: "Background, border, radius, padding", font_size: 15, design: { background_color: "#1e88e5", color: "#ffffff", border_radius: "16px", padding_top: "12px", padding_bottom: "12px", padding_left: "16px", padding_right: "16px" } }, "d1"),
    mod("text", { text: "Dashed border, margins", font_size: 15, design: { border_style: "dashed", border_width: "2px", border_color: "#ff9800", border_radius: "8px", margin_top: "12px", margin_left: "24px", margin_right: "24px", padding_top: "8px", padding_bottom: "8px" } }, "d2"),
    mod("text", { text: "Bold uppercase, right", design: { font_weight: "700", text_transform: "uppercase", text_align: "right", font_size: "13px", color: "var(--secondary-text-color)" } }, "d3"),
    mod("text", { text: "Legacy module fields", background_color: "rgba(76,175,80,0.25)", border_radius: 10, padding: { top: 8, bottom: 8, left: 8, right: 8 } }, "d4"),
  ])),
  s("Columns: custom sizing and mobile layout", { type, _config_version: 3, layout: { rows: [
    { id: "r1", column_layout: "custom", custom_column_sizing: "1fr 2fr", design: { background_color: "rgba(158,158,158,0.12)", border_radius: "12px", padding_top: "8px", padding_bottom: "8px", padding_left: "8px", padding_right: "8px" }, columns: [
      { id: "a", modules: [mod("text", { text: "1fr" }, "c1")] }, { id: "b", modules: [mod("text", { text: "2fr" }, "c2")] },
    ] },
    { id: "r2", column_layout: "1-3-1-3-1-3", responsive_column_layouts: { mobile: { layout: "1-2-1-2" } }, columns: [
      { id: "a", modules: [mod("text", { text: "A" }, "m1")] }, { id: "b", modules: [mod("text", { text: "B" }, "m2")] }, { id: "c", modules: [mod("text", { text: "C (wraps on mobile)" }, "m3")] },
    ] },
  ] } }),
  s("Logic: conditions", card([
    mod("text", { text: "Shown: light is on", display_mode: "every", display_conditions: [{ id: "1", type: "entity_state", entity: "light.living_room", operator: "=", value: "on" }] }, "l1"),
    mod("text", { text: "Hidden: coffee is on", display_mode: "every", display_conditions: [{ id: "1", type: "entity_state", entity: "switch.coffee", operator: "=", value: "on" }] }, "l2"),
    mod("text", { text: "Shown: brightness > 100 (attribute)", display_mode: "any", display_conditions: [{ id: "1", type: "entity_attribute", entity: "light.living_room", attribute: "brightness", operator: ">", value: 100 }] }, "l3"),
    mod("text", { text: "Shown: template", display_mode: "every", display_conditions: [{ id: "1", type: "template", template: "{{ states('sensor.temperature') | float > 20 }}" }] }, "l4"),
    mod("text", { text: "Never shown", display_mode: "never" }, "l5"),
    mod("text", { text: "Hidden on mobile", hidden_on_devices: ["mobile"] }, "l6"),
    mod("text", { text: "Shown: Anna only", user_visibility: { mode: "show", users: ["Anna"] } }, "l7"),
  ])),
  s("Actions: tap, hold, double tap", card([
    mod("info", { info_entities: [{ id: "a", entity: "light.living_room" }], tap_action: { action: "toggle", entity: "light.living_room" }, hold_action: { action: "more-info", entity: "light.living_room" }, double_tap_action: { action: "navigate", navigation_path: "/lovelace/lights" } }, "a1"),
    mod("button", { label: "Confirm first", confirm_action: true, tap_action: { action: "toggle", entity: "switch.coffee" } }, "a2"),
  ]), { play: pressFirst }),
  s("Action fails", card([mod("button", { label: "Toggle coffee", tap_action: { action: "toggle", entity: "switch.coffee" } })]), { serviceError: "EFAILED", play: pressFirst }),
  s("Unavailable entities", card([
    mod("info", { info_entities: [{ id: "a", entity: "sensor.temperature" }] }, "u1"),
    mod("bar", { entity: "sensor.phone_battery" }, "u2"),
    mod("gauge", { entity: "sensor.power", gauge_size: 140 }, "u3"),
    mod("climate", { entity: "climate.living_room" }, "u4"),
  ]), { entities: { ...entities(), "sensor.temperature": "unavailable", "sensor.phone_battery": "unavailable", "sensor.power": "unavailable", "climate.living_room": "unavailable" } }),
  s("Unknown and unsupported modules", card([mod("text", { text: "Still renders the rest" }, "ok"), mod("navigation", {}, "n"), mod("map", {}, "m"), mod("vacuum", {}, "v"), mod("fancy_widget", {}, "f")])),
  s("Template error", card([mod("text", { unified_template_mode: true, unified_template: "{{ states('sensor.temperature') | bogus }}" })])),
  s("No layout", { type }),
  s("Empty rows", { type, layout: { rows: [] } }),
  s("Top-level rows (docs format)", { type, rows: [{ id: "r", columns: [{ id: "c", modules: [mod("gauge", { entity: "sensor.temperature", gauge_style: "modern", max_value: 40 })] }] }] }),
  s("Narrow card", overview, { layout: { width: 180, viewportWidth: 390, viewportHeight: 844 } }),
]);
