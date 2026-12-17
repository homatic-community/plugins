// Every story of every plugin renders without a schema error (and its `play` runs), like the storybook shows it.
import { describe, expect, it } from "vitest";
import type { ComponentType } from "react";
import { renderStory, type Story } from "@homatic/testing";

const cards = import.meta.glob<ComponentType>("../../plugins/*/src/index.tsx", { eager: true, import: "default" });
const stories = import.meta.glob<Story[]>("../../plugins/*/stories.tsx", { eager: true, import: "default" });
const manifests = import.meta.glob<Record<string, never>>("../../plugins/*/manifest.json", { eager: true, import: "default" });
const id = (p: string) => p.split("/")[3]!;

describe("stories", () => {
  it("every plugin has stories", () => {
    expect(Object.keys(stories).map(id).sort()).toEqual(Object.keys(cards).map(id).sort());
  });

  for (const [file, list] of Object.entries(stories)) {
    const plugin = id(file);
    describe(plugin, () => {
      it("has uniquely named stories", () => {
        expect(list.length).toBeGreaterThan(0);
        expect(new Set(list.map((s) => s.name)).size).toBe(list.length);
      });
      for (const story of list) {
        it(story.name, async () => {
          const r = await renderStory(cards[`../../plugins/${plugin}/src/index.tsx`]!, story, { manifest: manifests[`../../plugins/${plugin}/manifest.json`] });
          expect(r.tree.root.children.length).toBeGreaterThan(0);
          r.unmount();
        });
      }
    });
  }
});
