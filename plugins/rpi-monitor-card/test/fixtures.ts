import { mock } from "@homatic/testing";

export const NOW = Date.parse("2026-12-20T12:00:00Z");
export const config = { type: "custom:rpi-monitor-card", entity: "sensor.rpi_monitor_pip2iotgw" };

export const attributes = {
  rpi_model: "RPi 4 Model B r1.5", ifaces: "e,w,b", host_name: "pip2iotgw", fqdn: "pip2iotgw.home", ux_release: "bullseye", ux_version: "5.15.84-v8+",
  up_time: " 9:41", last_update: "2026-12-18T01:18:02-07:00", fs_total_gb: 32, fs_used_prcnt: 18, mem_used_prcnt: 18, temperature_c: 27.2,
  reporter: "ISP-RPi-mqtt-daemon v1.8.3", reporter_releases: "v1.8.3,v1.6.1", ux_updates: 12,
};

export const entities = (o: { state?: string; attributes?: Record<string, never | string | number> } = {}) =>
  mock.entities(
    mock.sensor("sensor.rpi_monitor_pip2iotgw", o.state ?? "2026-12-20T11:58:00+00:00", { name: "RPi monitor pip2iotgw", attributes: { ...attributes, ...(o.attributes ?? {}) } as never }),
  );
export const unavailable = () => mock.entities(mock.sensor("sensor.rpi_monitor_pip2iotgw", "x", { unavailable: true, name: "RPi" }));
