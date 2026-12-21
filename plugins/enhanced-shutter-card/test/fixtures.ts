import { mock } from "@homatic/testing";

export const entities = {
  ...mock.entities(
    mock.cover("cover.living", { position: 70, device_class: "shutter" }),
    mock.cover("cover.bedroom", { position: 20, tilt: 40, device_class: "blind" }),
    mock.cover("cover.awning", { position: 0, device_class: "awning" }),
    mock.cover("cover.curtain", { position: 100, device_class: "curtain" }),
    mock.cover("cover.simple", {}),
    mock.cover("cover.moving", { position: 50, moving: "closing" }),
    mock.cover("cover.gone", { unavailable: true }),
    mock.cover("cover.garage", { position: 100, device_class: "garage" }),
    mock.battery("sensor.living_battery", 83.6),
    mock.sensor("sensor.living_signal", -61, { unit: "dBm", device_class: "signal_strength" }),
  ),
};
