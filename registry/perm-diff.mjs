// Permission diff for a PR, in two steps that never share trust:
//   collect (ci.yml, pull_request, no secrets):  node registry/perm-diff.mjs collect --base <sha> > perm-diff.json
//   comment (workflow_run, only pull-requests: write, never checks out PR code):
//            node registry/perm-diff.mjs comment perm-diff.json > comment.md
// `comment` treats the JSON as hostile: strict shape check, every string escaped, nothing from the PR is
// rendered as markdown or HTML.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const [mode, ...args] = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const root = path.join(path.dirname(new URL(import.meta.url).pathname), "..");

/** Flattens permissions into comparable strings: "service light.toggle", "storage 4096", … */
export function flatten(p = {}) {
  const out = [];
  const e = p.entities ?? {};
  if (e.fromConfig) out.push("entities from card config");
  for (const k of e.configKeys ?? []) out.push(`config key ${k}`);
  for (const x of e.extra ?? []) out.push(`entity ${x}`);
  for (const x of e.related ?? []) out.push(`related ${x}`);
  for (const s of p.services ?? []) out.push(`service ${s}`);
  for (const k of p.servicesFromConfig?.keys ?? []) out.push(`services from config key ${k}`);
  if (p.storage) out.push(`storage ${p.storage} bytes`);
  for (const i of p.integrations ?? []) out.push(`integration ${i}`);
  for (const d of p.network?.domains ?? []) out.push(`network ${d.host}`);
  return out;
}

function collect() {
  const base = opt("--base");
  if (!/^[0-9a-f]{7,40}$/.test(base ?? "")) throw new Error("--base <sha>");
  const changed = execFileSync("git", ["diff", "--name-only", `${base}...HEAD`, "--", "plugins"], { cwd: root }).toString()
    .split("\n").map((f) => f.split("/")[1]).filter(Boolean);
  const result = [];
  for (const id of [...new Set(changed)].sort()) {
    const headFile = path.join(root, "plugins", id, "manifest.json");
    const head = fs.existsSync(headFile) ? JSON.parse(fs.readFileSync(headFile, "utf8")) : null;
    let prev = null;
    try { prev = JSON.parse(execFileSync("git", ["show", `${base}:plugins/${id}/manifest.json`], { cwd: root, stdio: ["ignore", "pipe", "ignore"] }).toString()); } catch {}
    const a = new Set(flatten(prev?.permissions)), b = new Set(flatten(head?.permissions));
    result.push({
      id, baseVersion: prev?.version ?? null, headVersion: head?.version ?? null,
      added: [...b].filter((x) => !a.has(x)), removed: [...a].filter((x) => !b.has(x)),
    });
  }
  process.stdout.write(JSON.stringify({ format: 1, plugins: result }, null, 2) + "\n");
}

// --- comment: hostile input -------------------------------------------------------------------------------
const SAFE = /^[\w .:@/\-\[\]*]{1,120}$/;
function esc(s) {
  // Inside inline code: no backticks, no newlines; outside, nothing from the PR is placed.
  return String(s).replace(/[^\w .:@/\-\[\]*]/g, "?");
}
function check(j) {
  if (!j || j.format !== 1 || !Array.isArray(j.plugins) || j.plugins.length > 50) throw new Error("bad perm-diff.json");
  for (const p of j.plugins) {
    if (typeof p !== "object" || Object.keys(p).sort().join() !== "added,baseVersion,headVersion,id,removed") throw new Error("bad entry keys");
    if (!/^[a-z][a-z0-9-]{1,39}$/.test(p.id)) throw new Error("bad id");
    for (const v of [p.baseVersion, p.headVersion]) if (v !== null && !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(v)) throw new Error("bad version");
    for (const list of [p.added, p.removed]) {
      if (!Array.isArray(list) || list.length > 200) throw new Error("bad list");
      for (const s of list) if (typeof s !== "string" || !SAFE.test(s)) throw new Error("bad permission string");
    }
  }
  return j;
}
export function comment(j) {
  check(j);
  const lines = ["### Permission changes", ""];
  if (!j.plugins.length) lines.push("No plugin changed.");
  for (const p of j.plugins) {
    lines.push(`**\`${esc(p.id)}\`** \`${esc(p.baseVersion ?? "new")}\` → \`${esc(p.headVersion ?? "removed")}\``);
    if (!p.added.length && !p.removed.length) lines.push("- no permission changes");
    for (const s of p.added) lines.push(`- ➕ \`${esc(s)}\``);
    for (const s of p.removed) lines.push(`- ➖ \`${esc(s)}\``);
    if (p.added.length && p.baseVersion) lines.push("- ⚠️ expanded permissions: users are asked to consent again");
    lines.push("");
  }
  lines.push("<sub>Generated from the PR's manifests by a job without access to PR code.</sub>");
  return lines.join("\n") + "\n";
}

if (mode === "collect") collect();
else if (mode === "comment") {
  const file = args.find((a) => !a.startsWith("--"));
  try { process.stdout.write(comment(JSON.parse(fs.readFileSync(file, "utf8")))); }
  catch (e) { process.stdout.write(`### Permission changes\n\nThe permission report was malformed and was not rendered (${esc(e.message)}).\n`); }
} else if (mode) { console.error("usage: perm-diff.mjs collect --base <sha> | comment <file>"); process.exit(2); }
