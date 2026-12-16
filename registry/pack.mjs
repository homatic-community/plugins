// node registry/pack.mjs [--channel staging|prod] [--out out] [id...]
// Builds, validates and packs plugins with the pinned CLI (never a plugin's own scripts) → out/<id>/<version>/
// {plugin.tgz, manifest.json} and out/build.json [{id, version, sha256, size}]. No ids: every plugin.
import fs from "node:fs";
import path from "node:path";
import { build, validate, pack } from "@homatic/cli";

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : d; };
const channel = opt("--channel", "staging");
const out = path.resolve(opt("--out", "out"));
const root = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const ids = args.length ? args : fs.readdirSync(path.join(root, "plugins")).filter((d) => fs.existsSync(path.join(root, "plugins", d, "manifest.json"))).sort();

const results = [];
let failed = false;
for (const id of ids) {
  const dir = path.join(root, "plugins", id);
  await build(dir);
  const v = validate(dir, { prod: channel === "prod" });
  v.warnings.forEach((w) => console.warn(`${id}: warning: ${w}`));
  if (v.errors.length) { v.errors.forEach((e) => console.error(`${id}: error: ${e}`)); failed = true; continue; }
  if (v.manifest.id !== id) { console.error(`${id}: manifest id ${v.manifest.id} ≠ folder`); failed = true; continue; }
  const p = pack(dir);
  const dest = path.join(out, id, p.version);
  fs.mkdirSync(dest, { recursive: true });
  fs.copyFileSync(p.file, path.join(dest, "plugin.tgz"));
  fs.copyFileSync(path.join(dir, "manifest.json"), path.join(dest, "manifest.json"));
  results.push({ id, version: p.version, sha256: p.sha256, size: p.size });
  console.log(`${id}@${p.version} sha256 ${p.sha256} ${p.size} B`);
}
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "build.json"), JSON.stringify(results, null, 2) + "\n");
process.exit(failed ? 1 : 0);
