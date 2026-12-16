// node registry/verify.mjs <dir with index.json(.sig) [+ plugins/<id>/<v>/plugin.tgz]> [--channel staging]
//                          [--min-sequence n] [--trusted keys/trusted.json]
// What the app does, in Node: index signature, channel, expiry, rollback, and every artifact present locally.
import fs from "node:fs";
import path from "node:path";
import { loadTrusted, verifyIndex, verifyArtifact, isRevoked } from "./lib.mjs";

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const dir = args.find((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));
if (!dir) { console.error("usage: verify.mjs <dir>"); process.exit(2); }
try {
  const trusted = loadTrusted(opt("--trusted") ? path.resolve(opt("--trusted")) : undefined);
  const index = verifyIndex(fs.readFileSync(path.join(dir, "index.json")), fs.readFileSync(path.join(dir, "index.json.sig"), "utf8"),
    trusted, { channel: opt("--channel"), minSequence: opt("--min-sequence") ? Number(opt("--min-sequence")) : undefined });
  console.log(`index ok: ${index.channel} sequence ${index.sequence}, expires ${index.expires}`);
  for (const [id, p] of Object.entries(index.plugins)) {
    for (const e of p.versions) {
      const f = path.join(dir, e.path);
      const state = isRevoked(index, id, e.version) ? " (revoked)" : "";
      if (!fs.existsSync(f)) { console.log(`  ${id}@${e.version}${state}: artifact not present locally`); continue; }
      verifyArtifact(fs.readFileSync(f), e, trusted);
      console.log(`  ${id}@${e.version}${state}: ok`);
    }
  }
} catch (e) {
  console.error(`REJECTED: ${e.message}`);
  process.exit(1);
}
