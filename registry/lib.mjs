// Signing format (single source of truth; mirrored by ios-app PluginSignature.swift, documented in the SDK's
// docs/security-model.md, pinned by test-vectors/):
//
//   canonical JSON = keys sorted by UTF-16 code units, no whitespace, strings as JSON.stringify writes them,
//                    integers only (no floats), no undefined.
//   artifact signature = Ed25519(canonical({id, kid, sha256, size, version}))   sha256: lowercase hex of the .tgz
//   index signature    = Ed25519(bytes of index.json), and index.json is itself written canonically
//   .sig files         = canonical({kid, sig})   sig: base64 of the 64-byte signature
//   kid                = "<channel>-" + first 12 hex of sha256(raw 32-byte public key)
import crypto from "node:crypto";
import fs from "node:fs";

export function canonical(v) {
  if (v === null || typeof v === "boolean") return JSON.stringify(v);
  if (typeof v === "number") {
    if (!Number.isSafeInteger(v)) throw new Error(`canonical JSON: only safe integers (${v})`);
    return String(v);
  }
  if (typeof v === "string") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (typeof v === "object") {
    const keys = Object.keys(v).filter((k) => v[k] !== undefined).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(",")}}`;
  }
  throw new Error(`canonical JSON: unsupported ${typeof v}`);
}

const PKCS8_ED25519 = Buffer.from("302e020100300506032b657004220420", "hex");

export function keyFromSeed(seed) {
  const s = Buffer.isBuffer(seed) ? seed : Buffer.from(seed, "base64");
  if (s.length !== 32) throw new Error("Ed25519 seed must be 32 bytes");
  const privateKey = crypto.createPrivateKey({ key: Buffer.concat([PKCS8_ED25519, s]), format: "der", type: "pkcs8" });
  const publicRaw = crypto.createPublicKey(privateKey).export({ format: "der", type: "spki" }).subarray(-32);
  return { privateKey, publicRaw: Buffer.from(publicRaw) };
}

export function kidFor(channel, publicRaw) {
  return `${channel}-${crypto.createHash("sha256").update(publicRaw).digest("hex").slice(0, 12)}`;
}

export function publicKeyObject(raw) {
  const b = Buffer.isBuffer(raw) ? raw : Buffer.from(raw, "base64");
  return crypto.createPublicKey({ key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), b]), format: "der", type: "spki" });
}

/** The private key JSON {channel, kid, seed} from a file or the HOMATIC_SIGNING_KEY env (CI secret). */
export function loadSigningKey({ file, env = "HOMATIC_SIGNING_KEY" } = {}) {
  const text = file ? fs.readFileSync(file, "utf8") : process.env[env];
  if (!text) throw new Error(`no signing key (${file ?? "$" + env})`);
  const j = JSON.parse(text);
  const k = keyFromSeed(j.seed);
  const kid = kidFor(j.channel, k.publicRaw);
  if (j.kid && j.kid !== kid) throw new Error("signing key kid mismatch");
  return { ...k, kid, channel: j.channel };
}

export function sign(key, bytes) {
  return crypto.sign(null, Buffer.from(bytes), key.privateKey).toString("base64");
}

export function verify(publicRaw, bytes, sigB64) {
  try { return crypto.verify(null, Buffer.from(bytes), publicKeyObject(publicRaw), Buffer.from(sigB64, "base64")); }
  catch { return false; }
}

export const sha256 = (b) => crypto.createHash("sha256").update(b).digest("hex");

export function artifactPayload({ id, version, sha256, size, kid }) {
  return canonical({ id, kid, sha256, size, version });
}

/** Trusted public keys: keys/trusted.json {keys: [{kid, channel, publicKey, status}]}. */
export function loadTrusted(file = new URL("../keys/trusted.json", import.meta.url)) {
  const j = JSON.parse(fs.readFileSync(file, "utf8"));
  return Object.fromEntries(j.keys.filter((k) => k.status !== "revoked").map((k) => [k.kid, { ...k, raw: Buffer.from(k.publicKey, "base64") }]));
}

export const INDEX_TTL_DAYS = 7;

/**
 * Verifies index bytes + .sig against `trusted` (kid → {raw, channel}). Checks channel, expiry and, with
 * `minSequence`, rollback. Returns the parsed index; throws with a reason otherwise.
 */
export function verifyIndex(indexBytes, sigText, trusted, { channel, now = new Date(), minSequence } = {}) {
  const s = JSON.parse(sigText);
  const key = trusted[s.kid];
  if (!key) throw new Error(`index: unknown kid ${s.kid}`);
  if (!verify(key.raw, indexBytes, s.sig)) throw new Error("index: bad signature");
  const index = JSON.parse(Buffer.from(indexBytes).toString("utf8"));
  if (canonical(index) !== Buffer.from(indexBytes).toString("utf8")) throw new Error("index: not canonical");
  if (channel && (index.channel !== channel || key.channel !== channel)) throw new Error(`index: wrong channel ${index.channel}`);
  if (new Date(index.expires) <= now) throw new Error(`index: expired ${index.expires}`);
  if (minSequence !== undefined && index.sequence < minSequence) throw new Error(`index: sequence ${index.sequence} < ${minSequence} (rollback)`);
  return index;
}

/** Verifies an artifact against its index entry: size, sha256, signature. */
export function verifyArtifact(bytes, entry, trusted) {
  if (bytes.length !== entry.size) throw new Error(`artifact: size ${bytes.length} ≠ ${entry.size}`);
  const sha = sha256(bytes);
  if (sha !== entry.sha256) throw new Error(`artifact: sha256 ${sha} ≠ ${entry.sha256}`);
  const key = trusted[entry.kid];
  if (!key) throw new Error(`artifact: unknown kid ${entry.kid}`);
  if (!verify(key.raw, artifactPayload(entry), entry.sig)) throw new Error("artifact: bad signature");
}

export function isRevoked(index, id, version) {
  return (index.revoked ?? []).some((r) => r.id === id && (r.version === version || r.version === "*"));
}

/** Index entry fields taken from the manifest (what the consent sheet shows). */
export function entryFromManifest(m, { channel, sha256: sha, size, kid, sig, published, catalogBase }) {
  return {
    id: m.id, version: m.version, name: m.name, description: m.description, author: m.author, license: m.license,
    source: m.source, cardTypes: m.cardTypes, rowTypes: m.rowTypes, featureTypes: m.featureTypes, sdk: m.sdk, permissions: m.permissions,
    catalog: `${catalogBase}/${m.id}/`,
    path: `plugins/${m.id}/${m.version}/plugin.tgz`,
    channel, sha256: sha, size, kid, sig, published,
  };
}

export const CATALOG_BASE = "https://plugins.homatic.app";
