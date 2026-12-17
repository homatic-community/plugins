// node registry/use-sdk.mjs v0.1.0   → @homatic/* from that SDK GitHub Release (what CI and contributors use)
// node registry/use-sdk.mjs --local  → @homatic/* from ../homatic-sdk (SDK development)
// Then run `npm install` to update package-lock.json (it records each tarball's integrity hash).
// The packages depend on each other (`@homatic/sdk` → `@homatic/renderer`) and aren't on npm, so `overrides`
// points every internal dependency at the same tarball.
import fs from "node:fs";
import path from "node:path";

const arg = process.argv[2];
if (!arg || !(arg === "--local" || /^v\d+\.\d+\.\d+$/.test(arg))) {
  console.error("usage: node registry/use-sdk.mjs vX.Y.Z | --local");
  process.exit(2);
}
const root = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const file = path.join(root, "package.json");
const pkg = JSON.parse(fs.readFileSync(file, "utf8"));
const names = ["cli", "renderer", "sdk", "testing", "storybook", "runtime"];

const spec = (n) => arg === "--local"
  ? `file:../homatic-sdk/packages/${n}`
  : `https://github.com/homatic-community/sdk/releases/download/${arg}/homatic-${n}-${arg.slice(1)}.tgz`;

for (const n of names) {
  const name = `@homatic/${n}`;
  if (n === "runtime") continue; // only needed as a transitive override
  pkg.devDependencies[name] = spec(n);
}
pkg.overrides = { ...(pkg.overrides ?? {}) };
for (const n of names) pkg.overrides[`@homatic/${n}`] = spec(n);
fs.writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n");
console.log(`@homatic/* → ${arg === "--local" ? "../homatic-sdk" : `SDK release ${arg}`}. Now run: npm install`);
