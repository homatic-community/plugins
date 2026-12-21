// Storybook for the plugins: every plugins/*/stories.tsx (a @homatic/testing story list, not CSF) becomes a
// Storybook component with one story per entry, rendered by @homatic/storybook's mountStory.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import { findPlugins, iconPaths } from "@homatic/storybook";

const here = path.dirname(fileURLToPath(import.meta.url));
export const pluginsDir = path.resolve(here, "../plugins");
const cache = path.resolve(here, "../node_modules/.cache/homatic-storybook");
const ORIGINAL = "?homatic-original";

export const STORIES = /[\\/]plugins[\\/][^\\/]+[\\/]stories\.tsx$/;

export const slug = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** The plugin's id and title from the manifest next to `file`. */
function pluginOf(file) {
  const root = path.dirname(file);
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
  return { root, id: manifest.id ?? path.basename(root), title: manifest.name ?? manifest.id ?? path.basename(root) };
}

/** The story names in a stories.tsx, by running it in Node (the list may be built with helpers and spreads). */
export async function storyNames(file) {
  const { id } = pluginOf(file);
  fs.mkdirSync(cache, { recursive: true });
  const out = path.join(cache, `${id}.mjs`);
  await build({
    entryPoints: [file], outfile: out, bundle: true, format: "esm", platform: "node", target: "node24",
    jsx: "automatic", packages: "external", logLevel: "silent",
  });
  const mod = await import(`${pathToFileURL(out).href}?t=${Date.now()}`);
  return (mod.default ?? []).map((s) => s.name);
}

/** Unique, URL-friendly ids for the names (a repeated name gets -2, -3, …). */
function storyIds(id, names) {
  const seen = new Map();
  return names.map((n) => {
    const base = slug(n) || "story";
    const k = (seen.get(base) ?? 0) + 1;
    seen.set(base, k);
    return `${slug(id)}--${k > 1 ? `${base}-${k}` : base}`;
  });
}

export const indexer = {
  test: STORIES,
  async createIndex(fileName) {
    const { id, title } = pluginOf(fileName);
    const names = await storyNames(fileName);
    const ids = storyIds(id, names);
    return names.map((name, i) => ({ type: "story", importPath: fileName, exportName: `s${i}`, name, title, __id: ids[i] }));
  },
};

/** Vite: the stories.tsx import becomes a CSF module; `virtual:homatic-icons` is the mdi paths the plugins name. */
export function vitePlugin() {
  return {
    name: "homatic-storybook",
    enforce: "pre",
    resolveId(id) {
      if (id === "virtual:homatic-icons") return "\0virtual:homatic-icons";
    },
    load(id) {
      if (id === "\0virtual:homatic-icons") return `export default ${JSON.stringify(iconPaths(findPlugins(pluginsDir)))};`;
    },
    async transform(code, id) {
      // The CSF module imports the original with a query, which this test doesn't match.
      if (!STORIES.test(id)) return;
      const file = id;
      const { root, id: pluginId, title } = pluginOf(file);
      const names = await storyNames(file);
      const ids = storyIds(pluginId, names);
      const entry = ["src/index.tsx", "src/index.ts", "src/index.jsx"].map((f) => path.join(root, f)).find((f) => fs.existsSync(f));
      const j = JSON.stringify;
      return [
        `import stories from ${j(file + ORIGINAL)};`,
        `import Component from ${j(entry)};`,
        `import manifest from ${j(path.join(root, "manifest.json"))};`,
        `import { mountHomatic } from ${j(path.join(here, "mount.ts"))};`,
        `const plugin = { id: ${j(pluginId)}, manifest, Component, stories };`,
        `export default { title: ${j(title)} };`,
        ...names.map((n, i) => `export const s${i} = { name: ${j(n)}, parameters: { __id: ${j(ids[i])} }, render: (_args, ctx) => mountHomatic(plugin, stories[${i}], ctx) };`),
      ].join("\n");
    },
  };
}

export const prebundled = ["react", "react/jsx-runtime", "react/jsx-dev-runtime", "react-reconciler", "react-reconciler/constants.js", "scheduler"];
export const shared = ["react", "react-dom", "react-reconciler", "scheduler", "@homatic/sdk", "@homatic/testing", "@homatic/renderer", "@homatic/storybook"];
/** The SDK checkout the @homatic packages link to (Vite must be allowed to serve it). */
export const sdkRoot = path.resolve(fs.realpathSync(path.resolve(here, "../node_modules/@homatic/storybook")), "../..");
