// node registry/index.mjs --channel staging --current <dir with index.json + index.json.sig | none>
//                         [--add out/<id>/<v>/entry.json ...] [--revoke id@version:reason ...] [--out publish]
//                         [--key-file f] [--ttl-days 7]
// Verifies the current index with keys/trusted.json, adds entries (versions are immutable: re-adding with other
// bytes fails), merges registry/revocations.json and --revoke (revocations are never dropped), bumps `sequence`,
// sets `expires`, writes canonical index.json + index.json.sig. Prints the canonical bytes being signed.
import fs from "node:fs";
import path from "node:path";
import { canonical, loadSigningKey, loadTrusted, sign, verifyIndex, verifyArtifact, INDEX_TTL_DAYS } from "./lib.mjs";

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const all = (k) => args.flatMap((a, i) => (a === k ? [args[i + 1]] : []));
const channel = opt("--channel", "staging");
const current = opt("--current");
const out = path.resolve(opt("--out", "publish"));
const ttl = Number(opt("--ttl-days", INDEX_TTL_DAYS));
const now = opt("--now") ? new Date(opt("--now")) : new Date();
if (!current) { console.error("--current <dir|none> required"); process.exit(2); }

const trusted = loadTrusted(opt("--trusted") ? path.resolve(opt("--trusted")) : undefined);
let index = { format: 1, channel, sequence: 0, issued: "", expires: "", plugins: {}, revoked: [] };
if (current !== "none") {
  const bytes = fs.readFileSync(path.join(current, "index.json"));
  const sig = fs.readFileSync(path.join(current, "index.json.sig"), "utf8");
  // An expired current index is still a valid base (it is only being replaced).
  index = verifyIndex(bytes, sig, trusted, { channel, now: new Date(0) });
}

for (const f of all("--add")) {
  const e = JSON.parse(fs.readFileSync(f, "utf8"));
  if (e.channel !== channel) throw new Error(`${f}: entry is for ${e.channel}`);
  const tgz = fs.readFileSync(path.join(path.dirname(f), "plugin.tgz"));
  verifyArtifact(tgz, e, trusted);
  const p = (index.plugins[e.id] ??= { versions: [] });
  const existing = p.versions.find((v) => v.version === e.version);
  if (existing) {
    if (existing.sha256 !== e.sha256) throw new Error(`${e.id}@${e.version} already published with other bytes (versions are immutable)`);
    continue;
  }
  p.versions.push(e);
  p.versions.sort((a, b) => cmp(a.version, b.version));
  console.log(`added ${e.id}@${e.version}`);
}

const revocations = JSON.parse(fs.readFileSync(new URL("./revocations.json", import.meta.url), "utf8"));
const extra = all("--revoke").map((s) => {
  const m = /^([a-z][a-z0-9-]+)@([0-9.]+|\*):(.{1,200})$/s.exec(s);
  if (!m) throw new Error(`--revoke id@version:reason (${s})`);
  return { id: m[1], version: m[2], reason: m[3], date: now.toISOString().slice(0, 10) };
});
const seen = new Set(index.revoked.map((r) => `${r.id}@${r.version}`));
for (const r of [...(revocations[channel] ?? []), ...extra]) {
  if (seen.has(`${r.id}@${r.version}`)) continue;
  seen.add(`${r.id}@${r.version}`);
  index.revoked.push({ id: r.id, version: r.version, reason: r.reason, date: r.date });
  console.log(`revoked ${r.id}@${r.version}: ${r.reason}`);
}

index.sequence += 1;
index.issued = now.toISOString().replace(/\.\d+Z$/, "Z");
index.expires = new Date(now.getTime() + ttl * 86400_000).toISOString().replace(/\.\d+Z$/, "Z");
const bytes = canonical(index);
const key = loadSigningKey({ file: opt("--key-file") });
if (key.channel !== channel) throw new Error(`key is for ${key.channel}, not ${channel}`);
console.log(`signing index (${key.kid}) sequence ${index.sequence}, ${bytes.length} B, sha256 of bytes follows in index.json`);
console.log(bytes);
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "index.json"), bytes);
fs.writeFileSync(path.join(out, "index.json.sig"), canonical({ kid: key.kid, sig: sign(key, bytes) }));

function cmp(a, b) {
  const x = a.split(".").map(Number), y = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}
