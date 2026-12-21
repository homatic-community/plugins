// Storybook for the plugins' stories.tsx files; see homatic.mjs.
import { indexer, pluginsDir, prebundled, sdkRoot, shared, vitePlugin } from "./homatic.mjs";

export default {
  framework: { name: "@storybook/html-vite", options: {} },
  stories: [{ directory: pluginsDir, files: "*/stories.tsx", titlePrefix: "" }],
  core: { disableTelemetry: true },
  experimental_indexers: (existing) => [indexer, ...(existing ?? [])],
  viteFinal(config) {
    config.plugins = [vitePlugin(), ...(config.plugins ?? [])];
    // One React and one SDK for the plugins and the mock host.
    config.resolve = { ...config.resolve, dedupe: [...(config.resolve?.dedupe ?? []), ...shared] };
    // Pre-bundled up front: a re-optimisation mid-load would mix two React copies ("Expected host context").
    config.optimizeDeps = { ...config.optimizeDeps, include: [...(config.optimizeDeps?.include ?? []), ...prebundled] };
    config.server = { ...config.server, fs: { ...config.server?.fs, allow: [...(config.server?.fs?.allow ?? []), pluginsDir, sdkRoot, ".."] } };
    return config;
  },
};
