// node registry/each.mjs validate|build [--prod]: runs the pinned CLI on every plugin.
import fs from "node:fs";
import path from "node:path";
import { build, validate } from "@homatic/cli";

const [cmd, ...rest] = process.argv.slice(2);
const root = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
let failed = false;
for (const id of fs.readdirSync(path.join(root, "plugins")).sort()) {
  const dir = path.join(root, "plugins", id);
  if (!fs.existsSync(path.join(dir, "manifest.json"))) continue;
  if (cmd === "build" || cmd === "validate") await build(dir);
  if (cmd === "validate") {
    const r = validate(dir, { prod: rest.includes("--prod") });
    r.warnings.forEach((w) => console.warn(`${id}: warning: ${w}`));
    r.errors.forEach((e) => console.error(`${id}: error: ${e}`));
    if (r.errors.length) failed = true; else console.log(`${id}: ok`);
  }
}
process.exit(failed ? 1 : 0);
