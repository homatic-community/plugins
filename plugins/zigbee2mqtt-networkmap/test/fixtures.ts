// A made-up but realistic raw networkmap (Zigbee2MQTT `bridge/response/networkmap`, `data.value`).
import { HomaticError, type JSONValue } from "@homatic/sdk";

type Dev = [ieee: string, name: string, type: "Coordinator" | "Router" | "EndDevice", vendor?: string, model?: string];
const devices: Dev[] = [
  ["0x00124b0000000001", "Coordinator", "Coordinator"],
  ["0x00158d0000000002", "Hallway plug", "Router", "IKEA", "E1603"],
  ["0x00158d0000000003", "Kitchen plug", "Router", "IKEA", "E1603"],
  ["0x00158d0000000004", "Living room bulb", "Router", "Philips", "LCT015"],
  ["0x00158d0000000005", "Front door", "EndDevice", "Aqara", "MCCGQ11LM"],
  ["0x00158d0000000006", "Kitchen motion", "EndDevice", "Aqara", "RTCGQ11LM"],
  ["0x00158d0000000007", "Bedroom climate", "EndDevice", "Aqara", "WSDCGQ11LM"],
  ["0x00158d0000000008", "Bathroom leak", "EndDevice", "Aqara", "SJCGQ11LM"],
  ["0x00158d0000000009", "Desk button", "EndDevice", "IKEA", "E1743"],
  ["0x00158d000000000a", "Garage plug", "Router", "Innr", "SP 120"],
  ["0x00158d000000000b", "Garage door", "EndDevice", "Aqara", "MCCGQ11LM"],
];
// [source, target, lqi]; most links are reported in both directions.
const pairs: [number, number, number][] = [
  [1, 0, 182], [0, 1, 170], [2, 0, 140], [0, 2, 151], [3, 0, 96], [3, 1, 210], [1, 3, 204],
  [4, 1, 87], [5, 2, 120], [6, 3, 66], [7, 2, 54], [8, 0, 199], [9, 1, 77], [1, 9, 72], [10, 9, 45],
];

export function networkmap(o: { routers?: boolean } = {}): Record<string, JSONValue> {
  const list = o.routers === false ? devices.filter((d) => d[2] !== "Router") : devices;
  return {
    nodes: list.map(([ieeeAddr, friendlyName, type, manufacturerName, modelID], i) => ({
      ieeeAddr, friendlyName, type, networkAddress: i === 0 ? 0 : 1000 + i * 37,
      ...(manufacturerName ? { manufacturerName, modelID: modelID! } : {}),
      failed: [], lastSeen: 1765000000000 - i * 60000,
    })),
    links: pairs.map(([s, t, lqi]) => ({
      source: { ieeeAddr: devices[s]![0], networkAddress: s === 0 ? 0 : 1000 + s * 37 },
      target: { ieeeAddr: devices[t]![0], networkAddress: t === 0 ? 0 : 1000 + t * 37 },
      linkquality: lqi, lqi, depth: t === 0 ? 1 : 2, relationship: t === 0 ? 1 : 2, routes: [],
    })),
  };
}

/** A large map (n devices in a tree), for the node budget. */
export function bigNetworkmap(n: number): Record<string, JSONValue> {
  const id = (i: number) => `0x00158d${String(i).padStart(10, "0")}`;
  return {
    nodes: Array.from({ length: n }, (_, i) => ({ ieeeAddr: id(i), friendlyName: i ? `Device ${i}` : "Coordinator", type: i === 0 ? "Coordinator" : i < n / 5 ? "Router" : "EndDevice" })),
    links: Array.from({ length: n - 1 }, (_, k) => { const i = k + 1; const parent = i < n / 5 ? 0 : 1 + (i % Math.max(1, Math.floor(n / 5) - 1)); return { source: { ieeeAddr: id(i) }, target: { ieeeAddr: id(parent) }, linkquality: 40 + (i * 13) % 200 }; }),
  };
}

export const config = { type: "custom:zigbee2mqtt-networkmap", entity: "sensor.zigbee2mqtt_networkmap" };

export const entities = (attrs: Record<string, JSONValue> = networkmap(), state = "2026-12-19 21:04:13") => ({
  "sensor.zigbee2mqtt_networkmap": { state, attributes: { friendly_name: "Zigbee2mqtt Networkmap", ...attrs } },
});

export interface Fake { requests: Record<string, JSONValue>[]; ws: (m: Record<string, JSONValue>) => JSONValue | Promise<JSONValue> }
/** The `z2m_networkmap` profile as the app answers it. */
export function z2m(o: { map?: Record<string, JSONValue>; fail?: boolean; never?: boolean } = {}): Fake {
  const requests: Record<string, JSONValue>[] = [];
  return {
    requests,
    ws: (m) => {
      requests.push(m);
      if (o.fail) throw new HomaticError("EFAILED");
      if (o.never) return new Promise(() => {});
      return o.map ?? networkmap();
    },
  };
}
