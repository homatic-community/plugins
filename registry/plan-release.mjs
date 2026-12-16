// node registry/plan-release.mjs --build out/build.json --ci-build ci/build.json --current <dir|none>
//                                [--channel staging] [--out out/new.json]
// The release workflow's gate before signing:
//   1. two independent builds agree: every plugin's sha256 in this rebuild equals the one CI recorded for the
//      same commit (otherwise nothing is signed);
//   2. versions already in the current index must have the same bytes (versions are immutable);
//   3. what is left is new: written as [{id, version, sha256, size}] for the sign job.
import fs from "node:fs";
import path from "node:path";
import { loadTrusted, verifyIndex } from "./lib.mjs";

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const read = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const channel = opt("--channel", "staging");
const build = read(opt("--build"));
const ci = read(opt("--ci-build"));
const current = opt("--current", "none");
const out = opt("--out", "out/new.json");

const errors = [];
const ciBy = new Map(ci.map((b) => [`${b.id}@${b.version}`, b]));
for (const b of build) {
  const c = ciBy.get(`${b.id}@${b.version}`);
  if (!c) errors.push(`${b.id}@${b.version}: not in the CI build of this commit`);
  else if (c.sha256 !== b.sha256 || c.size !== b.size) errors.push(`${b.id}@${b.version}: rebuild ${b.sha256} ≠ CI ${c.sha256} (not reproducible)`);
}
if (build.length !== ci.length) errors.push(`rebuild has ${build.length} plugins, CI had ${ci.length}`);

let index = { plugins: {} };
if (current !== "none") {
  index = verifyIndex(fs.readFileSync(path.join(current, "index.json")), fs.readFileSync(path.join(current, "index.json.sig"), "utf8"),
    loadTrusted(), { channel, now: new Date(0) });
}
const fresh = [];
for (const b of build) {
  const published = index.plugins[b.id]?.versions.find((v) => v.version === b.version);
  if (!published) { fresh.push(b); continue; }
  if (published.sha256 !== b.sha256) errors.push(`${b.id}@${b.version} is published with other bytes; bump the version`);
}

if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
fs.writeFileSync(out, JSON.stringify(fresh, null, 2) + "\n");
console.log(fresh.length ? fresh.map((b) => `new: ${b.id}@${b.version} ${b.sha256}`).join("\n") : "nothing new to publish");
