import { describe, expect, it } from "vitest";
import { renderStory } from "@homatic/testing";
import Card from "../src/index.tsx";
import stories from "../stories.tsx";
import { manifest } from "./fixtures.ts";

describe("stories", () => {
  for (const story of stories) {
    it(story.name, async () => {
      const r = await renderStory(Card, story, { manifest });
      expect(r.toString().length).toBeGreaterThan(0);
      r.unmount();
      expect(r.subscriptions()).toBe(0);
    });
  }
});
