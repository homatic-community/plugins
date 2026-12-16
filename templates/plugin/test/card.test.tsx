import { expect, it } from "vitest";
import { render } from "@homatic/testing";
import Card from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };

it("shows the entity", async () => {
  const r = await render(Card, {
    manifest,
    config: { type: "custom:__ID__-card", entity: "sensor.x", title: "Hi" },
    entities: { "sensor.x": { state: "42", attributes: { friendly_name: "X" } } },
  });
  expect(r.text()).toContain("X: 42");
});
