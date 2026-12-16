// node registry/sign.mjs --artifact out/<id>/<version>/plugin.tgz --expect-sha <sha256 from the CI check run>
//                        [--key-file f] [--channel staging]
// Refuses unless the artifact's sha256 equals --expect-sha (two independent builds agree). Prints the exact
// canonical payload being signed, writes plugin.tgz.sig and entry.json (the index entry) next to the artifact.
import fs from "node:fs";
import path from "node:path";
import { untgz, validateSchema, manifestSchema } from "@homatic/cli";
import { artifactPayload, canonical, entryFromManifest, loadSigningKey, sha256, sign, CATALOG_BASE } from "./lib.mjs";

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const artifact = opt("--artifact");
const expect = opt("--expect-sha");
const channel = opt("--channel", "staging");
if (!artifact || !expect) { console.error("usage: sign.mjs --artifact <tgz> --expect-sha <hex>"); process.exit(2); }

const bytes = fs.readFileSync(artifact);
const sha = sha256(bytes);
if (sha !== expect) {
  console.error(`REFUSING TO SIGN: sha256 ${sha} ≠ expected ${expect} (the two builds disagree)`);
  process.exit(1);
}
const files = await untgz(bytes);
const names = files.map((f) => f.name);
if (!names.includes("manifest.json") || !names.includes("plugin.bundle.js")) { console.error("artifact lacks manifest.json or plugin.bundle.js"); process.exit(1); }
const manifest = JSON.parse(files.find((f) => f.name === "manifest.json").data.toString("utf8"));
const errs = validateSchema(manifestSchema(), manifest);
if (errs.length) { console.error(errs.join("\n")); process.exit(1); }

const key = loadSigningKey({ file: opt("--key-file") });
if (key.channel !== channel) { console.error(`key is for ${key.channel}, not ${channel}`); process.exit(1); }
const payload = artifactPayload({ id: manifest.id, version: manifest.version, sha256: sha, size: bytes.length, kid: key.kid });
console.log(`signing (${key.kid}): ${payload}`);
const sig = sign(key, payload);
fs.writeFileSync(`${artifact}.sig`, canonical({ kid: key.kid, sig }));
const entry = entryFromManifest(manifest, { channel, sha256: sha, size: bytes.length, kid: key.kid, sig, published: (opt("--now") ? new Date(opt("--now")) : new Date()).toISOString().slice(0, 10), catalogBase: CATALOG_BASE });
fs.writeFileSync(path.join(path.dirname(artifact), "entry.json"), JSON.stringify(entry, null, 2) + "\n");
console.log(`signed ${manifest.id}@${manifest.version}`);
