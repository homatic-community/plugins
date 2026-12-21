import { mock } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";

export const NOW = mock.NOW;
export const at = (seconds: number) => new Date(NOW + seconds * 1000).toISOString();
const base = { last_changed: at(-600), last_updated: at(-600) };
type E = { state: string; attributes: Record<string, JSONValue>; last_changed?: string; last_updated?: string };
const e = (state: string, attributes: Record<string, JSONValue> = {}): E => ({ state, attributes, ...base });

/** A Home Assistant timer: 3 minutes long, `left` seconds to go. */
export const timer = (name: string, state: "active" | "paused" | "idle", left = 90): E =>
  e(state, state === "active"
    ? { friendly_name: name, duration: "0:03:00", finishes_at: at(left), remaining: "0:01:30" }
    : { friendly_name: name, duration: "0:03:00", remaining: state === "paused" ? "0:01:00" : "0:03:00" });

export const entities = () => ({
  "timer.alarm": timer("Alarm", "active"),
  "timer.alarm_two": timer("Alarm two", "paused"),
  "timer.alarm_three": timer("Alarm three", "idle"),
  "switch.cat_toy": e("on", { friendly_name: "Cat toy", timespan: "0:00:10" }),
  "sensor.station": e("manual", { friendly_name: "Station 14", duration: 600, start_time: at(-120), end_time: at(480) }),
  "sensor.washer": e("running", { friendly_name: "Washer", end: at(1800), minutes_left: 30 }),
  "sensor.washer_end": e(at(1800), { friendly_name: "Washer end" }),
  "input_number.slider": e("20", { friendly_name: "Slider" }),
  "script.on_10s": e("on", { friendly_name: "Switch on 10 s", last_action: "delay action 0:00:40" }),
  "sun.sun": e("above_horizon", { friendly_name: "Sun", next_rising: at(5 * 3600), next_setting: at(3 * 3600) }),
  "binary_sensor.sprinklers": e("on", { friendly_name: "Sprinklers", icon: "mdi:sprinkler-variant" }),
});

export const config = { type: "custom:timer-bar-card", entities: ["timer.alarm", "timer.alarm_two", "timer.alarm_three"] };
export const single = { type: "custom:timer-bar-card", entity: "timer.alarm" };
