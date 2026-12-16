// node registry/keygen.mjs <staging|prod|test> [--force]
// Writes the private key to ~/.homatic-keys/<channel>.json (umask 077, outside any repo) and the public key to
// keys/<channel>.json + keys/trusted.json. Put the private key into the GitHub environment secret with
//   gh secret set HOMATIC_SIGNING_KEY --env plugin-signing[-staging] < ~/.homatic-keys/<channel>.json
// and keep an offline backup of the prod key.
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { keyFromSeed, kidFor } from "./lib.mjs";

const channel = process.argv[2];
if (!["staging", "prod"].includes(channel)) { console.error("usage: keygen.mjs staging|prod [--force]"); process.exit(2); }
process.umask(0o077);
const dir = path.join(os.homedir(), ".homatic-keys");
fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
const file = path.join(dir, `${channel}.json`);
if (fs.existsSync(file) && !process.argv.includes("--force")) { console.error(`${file} exists (rotate with --force)`); process.exit(1); }

const seed = crypto.randomBytes(32);
const { publicRaw } = keyFromSeed(seed);
const kid = kidFor(channel, publicRaw);
fs.writeFileSync(file, JSON.stringify({ channel, kid, seed: seed.toString("base64") }) + "\n", { mode: 0o600 });

const root = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const pub = { channel, kid, publicKey: publicRaw.toString("base64"), created: new Date().toISOString().slice(0, 10) };
fs.writeFileSync(path.join(root, "keys", `${channel}.json`), JSON.stringify(pub, null, 2) + "\n");
const trustedFile = path.join(root, "keys", "trusted.json");
const trusted = fs.existsSync(trustedFile) ? JSON.parse(fs.readFileSync(trustedFile, "utf8")) : { keys: [] };
for (const k of trusted.keys) if (k.channel === channel && k.status === "active") k.status = "retired";
trusted.keys.push({ ...pub, status: "active" });
fs.writeFileSync(trustedFile, JSON.stringify(trusted, null, 2) + "\n");
console.log(`private: ${file}\nkid: ${kid}\npublic: ${pub.publicKey}\n→ pin it in ios-app HANative/Plugins/Registry/TrustedKeys.swift`);
