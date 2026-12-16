// node registry/plan-promote.mjs --staging <dir> --prod <dir|none> [--only id@version] [--out promote.json]
// The promote workflow's gate: which staging versions go to prod. A version is promoted when
//   1. it is in the (verified) staging index and not revoked there,
//   2. it isn't in the prod index yet (versions are immutable),
//   3. its tag `<id>@<version>` exists and the tagged commit is on main (merging dev → main is the approval),
//   4. automatic runs: it is the newest such version of its plugin and newer than prod's newest (no downgrades;
//      versions in between are skipped).
// Writes [{id, version}] (sorted). With --only (manual run) the one version must pass 1–3, otherwise it fails.
// Runs in a checkout of main with tags; the promote jobs then rebuild each tag and compare bytes before signing.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { isRevoked, loadTrusted, verifyIndex } from "./lib.mjs";

const cmp = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; };

/// Pure planning step: `onMain(tag)` says whether the tag exists and its commit is on main.
export function planPromote(staging, prod, onMain, { latestOnly = true } = {}) {
  const out = [];
  const skipped = [];
  for (const [id, p] of Object.entries(staging.plugins)) {
    const prodNewest = (prod?.plugins[id]?.versions ?? []).map((v) => v.version).sort(cmp).at(-1);
    const eligible = [];
    for (const { version } of p.versions) {
      const key = `${id}@${version}`;
      if (!/^[a-z][a-z0-9-]{1,39}$/.test(id) || !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(version)) throw new Error(`bad id or version: ${key}`);
      if (prod?.plugins[id]?.versions.some((v) => v.version === version)) continue;
      if (isRevoked(staging, id, version)) { skipped.push(`${key}: revoked on staging`); continue; }
      if (!onMain(key)) { skipped.push(`${key}: tag not on main yet`); continue; }
      eligible.push(version);
    }
    eligible.sort(cmp);
    if (!latestOnly) { out.push(...eligible.map((version) => ({ id, version }))); continue; }
    const newest = eligible.at(-1);
    for (const v of eligible.slice(0, -1)) skipped.push(`${id}@${v}: superseded by ${newest}`);
    if (newest && prodNewest && cmp(newest, prodNewest) <= 0) { skipped.push(`${id}@${newest}: prod already has ${prodNewest}`); continue; }
    if (newest) out.push({ id, version: newest });
  }
  out.sort((a, b) => `${a.id}@${a.version}`.localeCompare(`${b.id}@${b.version}`, "en", { numeric: true }));
  return { promote: out, skipped };
}

function onMainFromGit(tag) {
  try {
    const commit = execFileSync("git", ["rev-parse", "--verify", "--quiet", `refs/tags/${tag}^{commit}`], { encoding: "utf8" }).trim();
    execFileSync("git", ["merge-base", "--is-ancestor", commit, "HEAD"]);
    return true;
  } catch { return false; }
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const args = process.argv.slice(2);
  const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
  const trusted = loadTrusted();
  const load = (dir, channel) => dir === "none" ? null
    : verifyIndex(fs.readFileSync(path.join(dir, "index.json")), fs.readFileSync(path.join(dir, "index.json.sig"), "utf8"), trusted, { channel, now: new Date(0) });
  const staging = load(opt("--staging"), "staging");
  if (!staging) { console.error("no staging index"); process.exit(1); }
  const prod = load(opt("--prod", "none"), "prod");
  const only = opt("--only");
  let { promote, skipped } = planPromote(staging, prod, onMainFromGit, { latestOnly: !only });
  for (const s of skipped) console.log(`skip ${s}`);
  if (only) {
    promote = promote.filter((p) => `${p.id}@${p.version}` === only);
    if (!promote.length) { console.error(`${only} can't be promoted (not on staging, already on prod, revoked, or its tag isn't on main)`); process.exit(1); }
  }
  for (const p of promote) console.log(`promote ${p.id}@${p.version}`);
  fs.writeFileSync(opt("--out", "promote.json"), JSON.stringify(promote));
}
