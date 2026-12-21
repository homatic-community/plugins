import { mock } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import manifest from "../manifest.json" with { type: "json" };

export { manifest };
export const type = "custom:ultra-card";

type O = Record<string, JSONValue>;

/** A card with one row, one column and these modules. */
export const card = (modules: O[], extra: O = {}): O => ({ type, _config_version: 3, layout: { rows: [{ id: "r1", columns: [{ id: "c1", modules }] }] }, ...extra });
/** A module with an id. */
export const mod = (t: string, o: O = {}, id = `${t}-1`): O => ({ id, type: t, ...o });

export const entities = () => mock.entities(
  mock.light("light.living_room", { on: true, brightness: 180, name: "Living room", attributes: { rgb_color: [255, 180, 90], hs_color: [30, 65], color_temp_kelvin: 3200, min_color_temp_kelvin: 2000, max_color_temp_kelvin: 6500, supported_color_modes: ["color_temp", "hs"] } }),
  mock.light("light.kitchen", { on: false, name: "Kitchen" }),
  mock.switch("switch.coffee", false, { name: "Coffee machine" }),
  mock.sensor("sensor.temperature", 21.6, { unit: "°C", device_class: "temperature", name: "Temperature" }),
  mock.sensor("sensor.humidity", 48, { unit: "%", device_class: "humidity", name: "Humidity" }),
  mock.sensor("sensor.power", 1240, { unit: "W", device_class: "power", name: "Power" }),
  mock.battery("sensor.phone_battery", 76, { name: "Phone battery" }),
  mock.binarySensor("binary_sensor.front_door", false, { device_class: "door", name: "Front door" }),
  mock.climate("climate.living_room", { name: "Thermostat" }),
  mock.cover("cover.living_room_blinds", { name: "Blinds" }),
  mock.mediaPlayer("media_player.living_room", { name: "Living room speaker" }),
  mock.weather("weather.home", { name: "Home" }),
  mock.sensor("input_number.target", 40, { name: "Target", attributes: { min: 0, max: 100, step: 5, unit_of_measurement: "%" } }),
  mock.sensor("input_select.mode", "Home", { name: "Mode", attributes: { options: ["Home", "Away", "Night"] } }),
  mock.switch("input_boolean.guest_mode", true, { name: "Guest mode" }),
  mock.sensor("input_text.note", "Buy milk", { name: "Note", attributes: { max: 100 } }),
  mock.sensor("input_datetime.alarm", "07:30:00", { name: "Alarm", attributes: { has_date: false, has_time: true } }),
  mock.sensor("counter.coffees", 3, { name: "Coffees" }),
  mock.sensor("input_button.doorbell", "2026-12-20T08:00:00+00:00", { name: "Doorbell" }),
  mock.sensor("fan.bedroom", "on", { name: "Bedroom fan", attributes: { percentage: 66, percentage_step: 33.33, preset_modes: ["auto", "sleep"], preset_mode: "auto", oscillating: true, direction: "forward", icon: "mdi:fan" } }),
  mock.sensor("lock.front_door", "locked", { name: "Front door lock" }),
  mock.sensor("humidifier.bedroom", "on", { name: "Humidifier", attributes: { humidity: 45, current_humidity: 38, min_humidity: 30, max_humidity: 70, available_modes: ["normal", "eco"], mode: "normal" } }),
  mock.sensor("camera.driveway", "idle", { name: "Driveway", attributes: { entity_picture: "/api/camera_proxy/camera.driveway" } }),
  mock.sensor("todo.shopping", "2", { name: "Shopping list" }),
  mock.sensor("timer.laundry", "idle", { name: "Laundry", attributes: { duration: "0:45:00" } }),
  mock.sensor("person.anna", "home", { name: "Anna" }),
);

/** A realistic dashboard card: two columns with a header, climate info, icons, a bar and a graph. */
export const overview: O = {
  type, _config_version: 3,
  layout: {
    rows: [
      {
        id: "header", column_layout: "1-col", columns: [{ id: "h", modules: [
          mod("text", { text: "Living room", font_size: 22, alignment: "left", bold: true, icon: "mdi:sofa", icon_color: "var(--primary-color)", design: { margin_bottom: "4px" } }),
        ] }],
      },
      {
        id: "stats", column_layout: "1-2-1-2", gap: 12, columns: [
          { id: "left", modules: [mod("info", { info_entities: [{ id: "t", entity: "sensor.temperature", name: "Temperature", icon: "mdi:thermometer" }] })] },
          { id: "right", modules: [mod("info", { info_entities: [{ id: "h", entity: "sensor.humidity", name: "Humidity", icon: "mdi:water-percent" }] })] },
        ],
      },
      {
        id: "icons", columns: [{ id: "i", modules: [mod("icon", { columns: 4, icons: [
          { id: "a", entity: "light.living_room", icon_inactive: "mdi:lightbulb-outline", icon_active: "mdi:lightbulb", name: "Ceiling" },
          { id: "b", entity: "light.kitchen", icon_inactive: "mdi:lightbulb-outline", icon_active: "mdi:lightbulb", name: "Kitchen" },
          { id: "c", entity: "switch.coffee", icon_inactive: "mdi:coffee-outline", icon_active: "mdi:coffee", name: "Coffee" },
          { id: "d", entity: "binary_sensor.front_door", icon_inactive: "mdi:door-closed", icon_active: "mdi:door-open", name: "Door" },
        ] })] }],
      },
      {
        id: "bar", columns: [{ id: "b", modules: [
          mod("bar", { entity: "sensor.phone_battery", name: "Phone battery", height: 20, bar_color: "#4caf50", show_percentage: true }),
          mod("graphs", { chart_type: "line", time_period: "24h", chart_height: 120, entities: [{ id: "g", entity: "sensor.temperature", name: "Temperature" }], show_legend: false }),
        ] }],
      },
    ],
  },
};
