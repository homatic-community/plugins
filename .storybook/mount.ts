// Renders one @homatic/testing story into the Storybook canvas with @homatic/storybook's preview layout.
import { mountStory, type Settings, type StorybookPlugin } from "@homatic/storybook/web";
import type { Story } from "@homatic/testing";
// @ts-expect-error virtual module from homatic.mjs
import icons from "virtual:homatic-icons";

let current: { dispose(): void } | undefined;

export function mountHomatic(plugin: StorybookPlugin, story: Story, ctx: { globals: Record<string, unknown> }) {
  current?.dispose();
  const root = document.createElement("div");
  const g = ctx.globals;
  const settings: Settings = {
    scheme: g.scheme === "dark" ? "dark" : "light",
    locale: g.locale === "en" || g.locale === "hu" ? g.locale : "story",
    width: Number(g.width) === 600 ? 600 : 390,
  };
  current = mountStory(root, plugin, story, settings, icons);
  return root;
}
