import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import Hello from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };

const entities = {
  "sensor.temp": { state: "21.5", attributes: { friendly_name: "Living room", unit_of_measurement: "°C" } },
  "light.desk": { state: "off", attributes: { friendly_name: "Desk lamp" } },
};
const config = { type: "custom:homatic-hello-card", name: "Homatic", sensor: "sensor.temp", light: "light.desk" };

function helloIntegration() {
  let count = 0;
  return {
    get count() { return count; },
    ws: (m: Record<string, unknown>) => {
      if (m.type !== "homatic_hello/greeting") throw new Error("unknown");
      return { text: "Hello from Homatic", count };
    },
    rest: (_method: string, path: string) => { if (path === "homatic_hello/wave") count++; return { count }; },
  };
}

describe("hello card", () => {
  it("renders the greeting, sensor and light", async () => {
    const r = await render(Hello, { manifest, config, entities, integrations: { homatic_hello: helloIntegration() } });
    expect(r.text()).toContain("Hello, Homatic!");
    expect(r.text()).toContain("Living room: 21.5 °C");
    expect(r.text()).toContain("Desk lamp");
    expect(r.text()).toContain("Hello from Homatic · 0 waves");
    expect(r.find("Toggle").props.value).toBe(false);
  });

  it("toggles the light with light.toggle", async () => {
    const r = await render(Hello, { manifest, config, entities, integrations: { homatic_hello: helloIntegration() } });
    await r.toggle(r.find("Toggle"), true);
    expect(r.calls).toEqual([{ domain: "light", service: "toggle", data: { entity_id: "light.desk" }, target: undefined }]);
    await r.setEntity("light.desk", { state: "on", attributes: { friendly_name: "Desk lamp" } });
    expect(r.find("Toggle").props.value).toBe(true);
  });

  it("waves through the integration and refreshes on the event", async () => {
    const hello = helloIntegration();
    const r = await render(Hello, { manifest, config, entities, integrations: { homatic_hello: hello } });
    await r.press(r.getByText("Wave"));
    expect(hello.count).toBe(1);
    await r.emit("homatic_hello", "homatic_hello_updated", { count: 1 });
    expect(r.text()).toContain("1 waves");
  });

  it("counts taps in storage", async () => {
    const r = await render(Hello, { manifest, config, entities, storage: { taps: 41 } });
    await r.press(r.getByText("Tap"));
    expect(r.text()).toContain("Taps: 42");
    expect(r.storage.data.taps).toBe(42);
  });

  it("defaults the name and shows a missing integration", async () => {
    const r = await render(Hello, { manifest, config: { ...config, name: undefined as never }, entities });
    expect(r.text()).toContain("Hello, World!");
    expect(r.text()).toContain("Greeting unavailable (EDENIED)");
  });
});
