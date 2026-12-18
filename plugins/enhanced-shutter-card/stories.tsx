// Storybook scenarios (`npm run storybook`): one per option, preset and error state.
import { defineStories } from "@homatic/testing";
import { entities } from "./test/fixtures.ts";

const card = (c: Record<string, unknown>) => ({ type: "custom:enhanced-shutter-card", ...c });
const locale = { language: "en", uses24h: true };
const base = { entities, locale };
const e = (o: Record<string, unknown>) => ({ entity: "cover.living", ...o });

export default defineStories([
  { name: "Roller shutter", config: card({ entities: [e({})] }), ...base },
  { name: "Several covers", config: card({ title: "Shutters", entities: ["cover.living", e({ entity: "cover.bedroom" }), e({ entity: "cover.curtain", shutter_preset: "curtain" })] }), ...base },
  { name: "Tilt cover", config: card({ entities: [e({ entity: "cover.bedroom", shutter_preset: "blind" })] }), ...base },
  { name: "Awning", config: card({ entities: [e({ entity: "cover.awning", shutter_preset: "awning" })] }), ...base },
  { name: "Curtain: closing to the right", config: card({ entities: [e({ entity: "cover.living", shutter_preset: "curtain", closing_direction: "right" })] }), ...base },
  { name: "Closing to the left", config: card({ entities: [e({ closing_direction: "left" })] }), ...base },
  { name: "Shade preset", config: card({ entities: [e({ shutter_preset: "shade" })] }), ...base },
  { name: "Compact preset", config: card({ shutter_preset: "compact", entities: ["cover.living", "cover.bedroom"] }), ...base },
  { name: "Open/close slider dragged", config: card({ entities: [e({ show_open_close_slider: true })] }), ...base, play: async (r) => { await r.slide(r.find("Slider"), 20); } },
  { name: "Window hidden, slider shown", config: card({ entities: [e({ show_window: false, show_open_close_slider: true })] }), ...base },
  { name: "Partial open button", config: card({ entities: [e({ partial_close_percentage: 85 })] }), ...base },
  { name: "Hidden buttons by state", config: card({ entities: [e({ entity: "cover.curtain", button_up_hide_states: ["open"], button_stop_hide_states: ["open", "closed"], disable_end_buttons: true })] }), ...base },
  { name: "Buttons: right, top, bottom", config: card({ entities: [e({ buttons_position: "right" }), e({ buttons_position: "top", name: "Top" }), e({ buttons_position: "bottom", name: "Bottom" })] }), ...base },
  { name: "Name and position at the bottom, inline", config: card({ entities: [e({ name_position: "bottom", inline_header: true })] }), ...base },
  { name: "always_percentage", config: card({ entities: [e({ entity: "cover.curtain", always_percentage: true })] }), ...base },
  { name: "Inversions", config: card({ entities: [e({ invert_percentage_ui: true, invert_open_close_ui: true, show_open_close_slider: true })] }), ...base },
  { name: "offset_closed_percentage", config: card({ entities: [e({ offset_closed_percentage: 80 })] }), ...base },
  { name: "Sizes and offsets", config: card({ entities: [e({ base_height_px: 100, base_width_px: 220, resize_width_pct: 80, top_offset_pct: 15, bottom_offset_pct: 10 })] }), ...base },
  { name: "Own images and colours", config: card({ image_map: "/local/mine", entities: [e({ view_image: "#AAFFEE", shutter_slat_image: "rgba(255,255,0,0.7)", window_image: "my-window.png" })] }), ...base },
  { name: "Battery and signal, icons at the bottom", config: card({ entities: [e({ battery_entity: "sensor.living_battery", signal_entity: "sensor.living_signal", icons_position: "bottom" })] }), ...base },
  { name: "Stacked horizontally", config: card({ stacked: "horizontal", entities: ["cover.living", "cover.bedroom", "cover.curtain"] }), ...base },
  { name: "Passive mode", config: card({ entities: [e({ passive_mode: true })] }), ...base },
  { name: "Texts hidden", config: card({ entities: [e({ show_name: false, show_opening: false })] }), ...base },
  { name: "Deprecated settings", config: card({ entities: [e({ name_disabled: true, disable_standard_buttons: true, opening_disabled: true })] }), ...base },
  { name: "Narrow card", config: card({ entities: [e({ base_width_px: 300 })] }), ...base, layout: { width: 220 } },
  { name: "Hungarian", config: card({ entities: [e({ entity: "cover.curtain" })] }), ...base, locale: { language: "hu", uses24h: true } },
  { name: "Moving", config: card({ entities: [e({ entity: "cover.moving" })] }), ...base },
  { name: "Unavailable", config: card({ entities: [e({ entity: "cover.gone" })] }), ...base },
  { name: "Service error", config: card({ entities: [e({})] }), ...base, serviceError: "EFAILED", play: async (r) => { await r.press(r.find("Pressable", (n) => n.props.accessibilityLabel === "Close")); } },
  { name: "Garage covers are not available", config: card({ entities: [e({ entity: "cover.garage" })] }), ...base },
  { name: "Entity not found", config: card({ entities: [e({ entity: "cover.nope" })] }), ...base },
  { name: "No entities", config: card({}), ...base },
]);
