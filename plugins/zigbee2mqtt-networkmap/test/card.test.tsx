import { describe, expect, it } from "vitest";
import { render, renderStory } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { colorOf, cssColors, options, transform, linePaths, DEFAULT_COLORS } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import stories from "../stories.tsx";
import { bigNetworkmap, config, entities, networkmap, z2m, type Fake } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof render>>;
const setup = async (o: { config?: Record<string, JSONValue>; ents?: Record<string, unknown>; fake?: Fake | null; language?: string; width?: number } = {}) => {
  const r = await render(Card, {
    manifest, config: o.config ?? config, entities: (o.ents ?? entities()) as never,
    integrations: o.fake === null ? undefined : { z2m_networkmap: o.fake ?? z2m() },
    locale: { language: o.language ?? "en", uses24h: true }, layout: { width: o.width ?? 358 } as never,
  });
  await r.settle();
  return r;
};
const map = (r: R) => r.find("Pressable", (n) => n.props.accessibilityLabel === "Zigbee network map");
const circles = (r: R) => r.findAll("VStack").filter((n) => n.props.borderWidth !== undefined && n.props.width === n.props.height && typeof n.props.offsetX === "number");
const btn = (r: R, label: string) => r.find("Button", (b) => r.text(b) === label);

describe("model", () => {
  it("drops links to unknown devices and merges both directions", () => {
    const raw = networkmap();
    (raw.links as JSONValue[]).push({ source: { ieeeAddr: "0xdead" }, target: { ieeeAddr: "0x00124b0000000001" }, linkquality: 9 });
    const m = transform(raw)!;
    expect(m.nodes).toHaveLength(11);
    expect(m.nodes[0]!.name).toBe("Coordinator");
    expect(m.links.find((l) => l.lqi === "9")).toBeUndefined();
    expect(m.links.find((l) => [l.a, l.b].sort().join() === ["0x00158d0000000002", "0x00124b0000000001"].sort().join())!.lqi).toBe("182/170");
    expect(transform({})).toBeUndefined();
    expect(transform({ nodes: "x" })).toBeUndefined();
  });
  it("options: defaults, topic, payload and css colours", () => {
    const d = options({});
    expect(d).toMatchObject({ base: "zigbee2mqtt", routes: true, height: 400, nodeSize: 16, fontSize: 12, linkWidth: 2 });
    expect(options({ mqtt_base_topic: "z2m_house" }).base).toBe("z2m_house");
    expect(options({ mqtt_topic: "zb/bridge/request/networkmap" }).base).toBe("zb");
    expect(options({ mqtt_topic: "zb/other" }).topicError).toBe("topic");
    expect(options({ mqtt_base_topic: "a/b" }).topicError).toBe("base");
    expect(options({ mqtt_payload: { type: "raw", routes: false } }).routes).toBe(false);
    expect(options({ mqtt_payload: "{\"type\":\"raw\",\"routes\":true}" }).routes).toBe(true);
    expect(options({ mqtt_payload: { type: "graphviz" } }).topicError).toBe("payload");
    expect(options({ height: "250px", node_size: 99, font_size: 2, link_width: 3 })).toMatchObject({ height: 250, nodeSize: 40, fontSize: 8, linkWidth: 3 });
    expect(colorOf("rgba(18, 120, 98, .5)")).toBe("#12786280");
    expect(colorOf("#abc")).toBe("#aabbcc");
    expect(colorOf("red")).toBeUndefined();
    const c = cssColors(":host { --zigbee2mqtt-networkmap-node-color: #ff0000; --zigbee2mqtt-networkmap-link-color: rgb(0, 0, 255); --zigbee2mqtt-networkmap-label-color: blue; }");
    expect(c).toMatchObject({ node: "#ff0000", link: "#0000ff", label: DEFAULT_COLORS.label });
  });
  it("splits long line paths under 8 KB", () => {
    const segs = Array.from({ length: 800 }, (_, i) => [i, i, i + 100.25, i + 50.5] as const);
    const d = linePaths(segs);
    expect(d.length).toBeGreaterThan(1);
    for (const x of d) expect(x.length).toBeLessThanOrEqual(8000);
  });
});

describe("zigbee2mqtt-networkmap", () => {
  it("draws the map from the sensor's attributes without asking Zigbee2MQTT", async () => {
    const fake = z2m();
    const r = await setup({ fake });
    expect(fake.requests).toHaveLength(0);
    expect(circles(r)).toHaveLength(11);
    expect(r.text()).toContain("Kitchen plug");
    expect(r.text()).toContain("182/170");
    expect(r.text()).toContain("2026-12-19 21:04:13");
    expect(r.text()).toContain("11 devices");
    const paths = r.findAll("Path");
    expect(paths[0]!.props.stroke).toBe("#12786280");
    // Every node sits inside the map.
    for (const c of circles(r)) {
      expect(Math.abs(c.props.offsetX as number)).toBeLessThanOrEqual(175);
      expect(Math.abs(c.props.offsetY as number)).toBeLessThanOrEqual(200);
    }
    // The coordinator is pinned in the middle.
    const coord = circles(r).find((c) => c.props.borderColor === "#e04e5db3")!;
    expect(Math.abs(coord.props.offsetX as number)).toBeLessThanOrEqual(8);
    expect(Math.abs(coord.props.offsetY as number)).toBeLessThanOrEqual(8);
  });

  it("refresh asks Zigbee2MQTT through the profile with the base topic and routes, then shows that map", async () => {
    const fake = z2m({ map: networkmap({ routers: false }) });
    const r = await setup({ fake, config: { ...config, mqtt_base_topic: "zb_house", mqtt_payload: { type: "raw", routes: false } } });
    await r.press(btn(r, "Refresh"));
    await r.settle();
    expect(fake.requests).toEqual([{ type: "z2m_networkmap/get", base_topic: "zb_house", routes: false }]);
    expect(circles(r)).toHaveLength(7);
    expect(r.text()).toContain("Updated");
    await r.press(btn(r, "Refresh"));
    await r.settle();
    expect(fake.requests).toHaveLength(2);
  });

  it("asks automatically when the sensor has no map yet, and works without an entity", async () => {
    const fake = z2m();
    const r = await setup({ fake, ents: entities({}, "unknown") });
    expect(fake.requests).toEqual([{ type: "z2m_networkmap/get", base_topic: "zigbee2mqtt", routes: true }]);
    expect(circles(r)).toHaveLength(11);
    const none = await setup({ fake: z2m(), config: { type: "custom:zigbee2mqtt-networkmap" }, ents: {} });
    expect(circles(none)).toHaveLength(11);
  });

  it("tapping a device selects it: its links are highlighted, others dimmed, details shown; tapping again clears", async () => {
    const r = await setup();
    const kitchen = circles(r)[2]!;
    const W = 350, H = 400;
    const x = ((kitchen.props.offsetX as number) + W / 2) / W, y = ((kitchen.props.offsetY as number) + H / 2) / H;
    await r.tapAt(map(r), x, y);
    expect(r.text()).toContain("IKEA · E1603");
    expect(r.text()).toContain("Links (LQI)");
    expect(r.findAll("Path").some((p) => p.props.stroke === "#caa45599")).toBe(true);
    expect(circles(r).filter((c) => c.props.opacity === 0.15).length).toBeGreaterThan(0);
    await r.press(btn(r, "Clear selection"));
    expect(r.text()).not.toContain("Links (LQI)");
    await r.tapAt(map(r), x, y);
    await r.tapAt(map(r), x, y);
    expect(r.text()).not.toContain("Links (LQI)");
  });

  it("node size, font size, link width, height and css colours", async () => {
    const r = await setup({ config: { ...config, node_size: 24, font_size: 14, link_width: 4, height: 300, css: ":host { --zigbee2mqtt-networkmap-node-fill-color: #ffeecc; --zigbee2mqtt-networkmap-node-router-color: rgba(255, 0, 0, 1); }" } });
    expect(circles(r)[0]!.props.width).toBe(24);
    expect(circles(r)[0]!.props.background).toBe("#ffeecc");
    expect(circles(r).some((c) => c.props.borderColor === "#ff0000")).toBe(true);
    expect(r.findAll("Path")[0]!.props.strokeWidth).toBe(4);
    expect(map(r).props.height).toBe(300);
    expect(r.findAll("Text").some((t) => t.props.size === 14)).toBe(true);
  });

  it("keeps big maps under the node limit", async () => {
    const r = await setup({ ents: entities(bigNetworkmap(200)) });
    expect(circles(r)).toHaveLength(200);
    expect(r.findAll("Text").length * 2 + circles(r).length).toBeLessThan(480);
    // Leaves sit around their routers rather than piled on the frame.
    const onFrame = circles(r).filter((c) => Math.abs(c.props.offsetX as number) >= 175 - 49 || Math.abs(c.props.offsetY as number) >= 200 - 25);
    expect(onFrame.length).toBeLessThan(60);
  });

  it("errors: failed request, missing profile, bad topic or payload, entity not found", async () => {
    const failed = await setup({ fake: z2m({ fail: true }), ents: entities({}) });
    expect(failed.text()).toContain("didn't answer");
    const denied = await setup({ fake: null, ents: entities({}) });
    expect(denied.text()).toContain("isn't available to this card");
    const topic = await setup({ config: { ...config, mqtt_topic: "zigbee2mqtt/bridge/request/other" } });
    expect(topic.text()).toContain("must end in");
    expect(btn(topic, "Refresh").props.disabled).toBe(true);
    const payload = await setup({ config: { ...config, mqtt_payload: { type: "graphviz" } } });
    expect(payload.text()).toContain("graphviz");
    const missing = await setup({ ents: {}, config: { ...config, entity: "sensor.none" } });
    expect(missing.text()).toContain("sensor.none");
    expect(circles(missing)).toHaveLength(11);
    const loading = await setup({ fake: z2m({ never: true }), ents: entities({}) });
    expect(loading.text()).toContain("Refreshing");
  });

  it("Hungarian", async () => {
    const r = await setup({ language: "hu" });
    expect(r.text()).toContain("Frissítés");
    expect(r.text()).toContain("11 eszköz");
  });

  it("cleans up", async () => {
    const r = await setup();
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
  });

  for (const s of stories) it(`story: ${s.name}`, async () => { await renderStory(Card, s, { manifest }); });
});
