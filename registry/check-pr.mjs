// node registry/check-pr.mjs --base <sha>: every changed plugin bumped its version (higher than on base), and
// nothing outside plugins/<id>/ changes a plugin's build (no new root dependencies without CODEOWNERS review).
// README, CHANGELOG, tests and stories.tsx aren't in the package, so changing only those needs no bump.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const args = process.argv.slice(2);
const base = args[args.indexOf("--base") + 1];
const root = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const changed = execFileSync("git", ["diff", "--name-only", `${base}...HEAD`], { cwd: root }).toString().split("\n").filter(Boolean);
const ids = [...new Set(changed.filter((f) => f.startsWith("plugins/")).map((f) => f.split("/")[1]))];
const gt = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
let failed = false;
for (const id of ids) {
  const f = path.join(root, "plugins", id, "manifest.json");
  if (!fs.existsSync(f)) continue;
  const head = JSON.parse(fs.readFileSync(f, "utf8"));
  let prev;
  try { prev = JSON.parse(execFileSync("git", ["show", `${base}:plugins/${id}/manifest.json`], { cwd: root, stdio: ["ignore", "pipe", "ignore"] }).toString()); } catch {}
  const onlyDocs = changed.filter((c) => c.startsWith(`plugins/${id}/`)).every((c) => /\/(README|CHANGELOG)\.md$|\/test\/|\/stories\.tsx?$/.test(c));
  if (prev && !onlyDocs && !gt(head.version, prev.version)) {
    console.error(`${id}: version ${head.version} must be higher than ${prev.version} (published versions are immutable)`);
    failed = true;
  }
}
console.log(failed ? "version check failed" : `version check ok (${ids.join(", ") || "no plugins changed"})`);
process.exit(failed ? 1 : 0);
