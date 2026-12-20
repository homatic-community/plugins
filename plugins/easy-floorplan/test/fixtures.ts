// A made-up two-room flat (1000 × 600 canvas units) and an attic floor.
import { mock } from "@homatic/testing";

const P = (x: number, y: number) => ({ x, y });
export const plan = {
  type: "custom:easy-floorplan-card",
  title: "Flat",
  overlayScale: "plan",
  walls: [
    { id: "w1", x1: 40, y1: 40, x2: 960, y2: 40 }, { id: "w2", x1: 960, y1: 40, x2: 960, y2: 560 },
    { id: "w3", x1: 960, y1: 560, x2: 40, y2: 560 }, { id: "w4", x1: 40, y1: 560, x2: 40, y2: 40 },
    { id: "w5", x1: 560, y1: 40, x2: 560, y2: 560, thickness: 6 }, { id: "w6", x1: 560, y1: 330, x2: 960, y2: 330, thickness: 6 },
  ],
  areas: [
    { id: "living", name: "Living room", points: [P(40, 40), P(560, 40), P(560, 560), P(40, 560)], color: "#26c6da", opacity: 0.12 },
    { id: "kitchen", name: "Kitchen", entity: "binary_sensor.kitchen_occupancy", activeColor: "#4caf50", opacity: 0.12, activeOpacity: 0.35, points: [P(560, 40), P(960, 40), P(960, 330), P(560, 330)], tap_action: { action: "more-info" } },
    { id: "bed", name: "Bedroom", points: [P(560, 330), P(960, 330), P(960, 560), P(560, 560)], labelSize: 18 },
  ],
  openings: [
    { id: "front", type: "door", x: 300, y: 560, length: 90, entity: "binary_sensor.front_door", activeColor: "#2e7d32", inactiveColor: "#c62828", showIcon: true },
    { id: "win", type: "window", x: 760, y: 40, length: 120, entity: "cover.kitchen_blind", motion: "roll" },
    { id: "pass", type: "passage", x: 560, y: 200, length: 80, angle: 90 },
    { id: "bdoor", type: "door", x: 700, y: 330, length: 80, entity: "binary_sensor.bedroom_door", flipV: true },
  ],
  items: [
    { id: "lamp", entity: "light.living_lamp", x: 200, y: 180, glow: true, showName: true },
    { id: "tv", entity: "switch.tv_plug", x: 420, y: 420, labelPosition: "above", showName: true, name: "TV" },
    { id: "temp", entity: "sensor.living_temperature", x: 160, y: 440, badgeContent: "value", readings: [{ entity: "sensor.living_humidity" }], stateColor: [{ above: 25, color: "#ff5722" }, { color: "#03a9f4" }] },
    { id: "fridge", entity: "switch.fridge", x: 880, y: 120, hideWhenInactive: true },
    { id: "ghost", entity: "light.missing_bulb", x: 620, y: 510 },
  ],
  texts: [{ id: "pv", x: 650, y: 250, text: "PV", entity: "sensor.pv_power", size: 22 }],
  furniture: [
    { id: "sofa", type: "sofa", x: 300, y: 300, w: 220, h: 80, color: "#8d6e63" },
    { id: "bedf", type: "bed", x: 820, y: 450, w: 140, h: 180, angle: 90 },
    { id: "stairs", type: "stairs", x: 480, y: 110, w: 60, h: 110, goToFloor: "up" },
  ],
  trackers: [{ id: "radar", x: 600, y: 360, w: 340, h: 180, color: "#ab47bc", xSensor: { entity: "sensor.radar_x", min: 0, max: 400 }, ySensor: { entity: "sensor.radar_y", min: 0, max: 300 } }],
};

export const attic = {
  floors: [
    { id: "ground", name: "Ground floor", short: "GF" },
    { id: "attic", name: "Attic", short: "1st", items: [{ id: "fan", entity: "fan.attic", x: 500, y: 300, showName: true }],
      walls: [{ id: "a1", x1: 100, y1: 100, x2: 900, y2: 100 }, { id: "a2", x1: 900, y1: 100, x2: 900, y2: 500 }, { id: "a3", x1: 900, y1: 500, x2: 100, y2: 500 }, { id: "a4", x1: 100, y1: 500, x2: 100, y2: 100 }],
      furniture: [{ id: "down", type: "stairs", x: 480, y: 160, w: 60, h: 110, goToFloor: "down" }] },
  ],
};

export function entities(o: { lamp?: boolean; door?: boolean; fridge?: boolean; temp?: number } = {}) {
  return {
    ...mock.entities(
      mock.light("light.living_lamp", { name: "Floor lamp", on: o.lamp !== false, brightness: 200 }),
      mock.switch("switch.tv_plug", false, { name: "TV plug" }),
      mock.switch("switch.fridge", o.fridge !== false, { name: "Fridge" }),
      mock.sensor("sensor.living_temperature", o.temp ?? 22.4, { unit: "°C", device_class: "temperature" }),
      mock.sensor("sensor.living_humidity", 48, { unit: "%", device_class: "humidity" }),
      mock.sensor("sensor.pv_power", 2.3, { unit: "kW", device_class: "power" }),
      mock.binarySensor("binary_sensor.front_door", o.door !== false, { device_class: "door" }),
      mock.binarySensor("binary_sensor.bedroom_door", false, { device_class: "door" }),
      mock.binarySensor("binary_sensor.kitchen_occupancy", true, { device_class: "occupancy" }),
      mock.cover("cover.kitchen_blind", { position: 40 }),
      mock.sensor("sensor.radar_x", 330, {}),
      mock.sensor("sensor.radar_y", 50, {}),
    ),
    "fan.attic": { state: "on", attributes: { friendly_name: "Attic fan", percentage: 50 } },
  };
}
