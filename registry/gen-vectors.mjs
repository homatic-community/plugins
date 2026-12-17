// node registry/gen-vectors.mjs → test-vectors/ (committed; the ios-app tests and mock registry use them).
// Everything is deterministic: a fixed TEST-ONLY key (channel "test", trusted by DEBUG app builds only), fixed
// dates, Ed25519 (deterministic signatures). Re-running must not change any file.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { canonical, keyFromSeed, kidFor, sign, artifactPayload, sha256 } from "./lib.mjs";
import { tgz } from "@homatic/cli";

const root = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const out = path.join(root, "test-vectors");
const tmp = fs.mkdtempSync(path.join(root, "out", ".vectors-").replace("/.vectors-", "-vectors-"));
fs.mkdirSync(path.dirname(tmp), { recursive: true });
fs.rmSync(path.join(out, "registry"), { recursive: true, force: true });
fs.rmSync(path.join(out, "archives"), { recursive: true, force: true });
fs.mkdirSync(path.join(out, "archives"), { recursive: true });

const NOW = "2026-12-01T09:00:00Z";
const FAR = "2099-01-01T00:00:00Z";
const seed = crypto.createHash("sha256").update("homatic test-vector key — never trusted by release builds").digest();
const key = keyFromSeed(seed);
const kid = kidFor("test", key.publicRaw);
const keyFile = path.join(tmp, "test.key.json");
fs.writeFileSync(keyFile, JSON.stringify({ channel: "test", kid, seed: seed.toString("base64") }));
const other = keyFromSeed(crypto.createHash("sha256").update("homatic untrusted key").digest());
const otherKid = kidFor("test", other.publicRaw);
const otherKeyFile = path.join(tmp, "other.key.json");
fs.writeFileSync(otherKeyFile, JSON.stringify({ channel: "test", kid: otherKid, seed: crypto.createHash("sha256").update("homatic untrusted key").digest().toString("base64") }));
const trustedFile = path.join(out, "trusted.json");
const write = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
write(trustedFile, JSON.stringify({ keys: [{ channel: "test", kid, publicKey: key.publicRaw.toString("base64"), status: "active" }] }, null, 2) + "\n");
write(path.join(out, "keys.json"), JSON.stringify({
  $comment: "TEST ONLY. This seed is public; only DEBUG app builds trust this kid.",
  channel: "test", kid, seed: seed.toString("base64"), publicKey: key.publicRaw.toString("base64"),
  untrusted: { kid: otherKid, publicKey: other.publicRaw.toString("base64") },
}, null, 2) + "\n");

// --- canonical JSON + signatures -------------------------------------------------------------------------
const canon = [
  { value: { b: 1, a: [true, null, "x"], c: { z: "", y: -3 } } },
  { value: { "é": "ünïcödé ✓", "\u0001": "tab\tnew\nline \"q\" back\\slash /" } },
  { value: { B: 1, a: 2, _: 3, "10": 4, "9": 5 } },
  { value: [] }, { value: {} }, { value: "  " },
].map((c) => ({ ...c, canonical: canonical(c.value) }));
const payload = { id: "hello", version: "1.0.0", sha256: "a".repeat(64), size: 2070, kid };
const p = artifactPayload(payload);
const sig = sign(key, p);
write(path.join(out, "signatures.json"), JSON.stringify({
  canonical: canon,
  signatures: [
    { name: "artifact payload", payload, canonical: p, kid, signature: sig, valid: true },
    { name: "tampered payload (size+1)", payload: { ...payload, size: 2071 }, canonical: artifactPayload({ ...payload, size: 2071 }), kid, signature: sig, valid: false },
    { name: "signed by an untrusted key", payload: { ...payload, kid: otherKid }, canonical: artifactPayload({ ...payload, kid: otherKid }), kid: otherKid, signature: sign(other, artifactPayload({ ...payload, kid: otherKid })), valid: false },
    { name: "flipped signature bit", payload, canonical: p, kid, signature: flip(sig), valid: false },
  ],
}, null, 2) + "\n");

function flip(b64) { const b = Buffer.from(b64, "base64"); b[5] ^= 1; return b.toString("base64"); }

// --- hello 1.0.0 and 1.1.0, scheduler artifacts -----------------------------------------------------------
const node = process.execPath;
const run = (script, args) => execFileSync(node, [path.join(root, "registry", script), ...args], { cwd: root, stdio: ["ignore", "pipe", "inherit"] }).toString();

function variant(version, id = "hello") {
  const dir = path.join(tmp, `${id}-${version}`);
  fs.cpSync(path.join(root, "plugins", id), dir, { recursive: true, filter: (s) => !s.includes("/dist") && !s.includes("node_modules") });
  if (id === "hello") {
    // The vectors pin hello's versions, whatever plugins/hello is at now.
    const m = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
    m.version = version;
    // 1.1.0 = 1.0.0 + an "Off" button (light.turn_off): the permission expansion that needs re-consent.
    if (version !== "1.0.0") m.permissions.services = ["light.toggle", "light.turn_off"];
    fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(m, null, 2) + "\n");
    const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
    pkg.version = version;
    fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify(pkg, null, 2) + "\n");
  }
  if (id === "hello" && version !== "1.0.0") {
    const src = path.join(dir, "src/index.tsx");
    const s = fs.readFileSync(src, "utf8");
    const anchor = "        <Toggle\n";
    if (!s.includes(anchor)) throw new Error("hello source changed: update gen-vectors' 1.1.0 patch");
    fs.writeFileSync(src, s.replace(anchor, `        <Button variant="bordered" disabled={!light || l.state !== "on"} onPress={() => { if (light) call("light", "turn_off", { entity_id: light }).catch(() => {}); }}>Off</Button>\n${anchor}`));
  }
  execFileSync(node, [path.join(root, "node_modules/@homatic/cli/bin/homatic.mjs"), "build", dir], { stdio: "ignore" });
  const r = execFileSync(node, [path.join(root, "node_modules/@homatic/cli/bin/homatic.mjs"), "pack", dir]).toString();
  const file = r.split("\n")[0];
  const staged = path.join(tmp, "stage", id, version);
  fs.mkdirSync(staged, { recursive: true });
  fs.copyFileSync(file, path.join(staged, "plugin.tgz"));
  run("sign.mjs", ["--artifact", path.join(staged, "plugin.tgz"), "--expect-sha", sha256(fs.readFileSync(file)), "--channel", "test", "--key-file", keyFile, "--now", NOW]);
  return path.join(staged, "entry.json");
}
const e100 = variant("1.0.0");
const e110 = variant("1.1.0");
const scheduler = JSON.parse(fs.readFileSync(path.join(root, "plugins/scheduler/manifest.json"), "utf8")).version;
const eSched = variant(scheduler, "scheduler");

// --- registry scenarios -------------------------------------------------------------------------------------
const reg = (name) => path.join(out, "registry", name);
function index(name, { from = "none", add = [], revoke = [], keyF = keyFile, expires = FAR, now = NOW } = {}) {
  const args = ["--channel", "test", "--current", from, "--out", reg(name), "--key-file", keyF, "--trusted", trustedFile, "--now", now];
  add.forEach((a) => args.push("--add", a));
  revoke.forEach((r) => args.push("--revoke", r));
  const ttl = (new Date(expires) - new Date(now)) / 86400_000;
  args.push("--ttl-days", String(ttl));
  run("index.mjs", args);
  for (const e of add) {
    const entry = JSON.parse(fs.readFileSync(e, "utf8"));
    const dest = path.join(reg(name), entry.path);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(path.join(path.dirname(e), "plugin.tgz"), dest);
    fs.copyFileSync(path.join(path.dirname(e), "plugin.tgz.sig"), dest + ".sig");
  }
}
const copyArtifacts = (from, to) => fs.cpSync(path.join(reg(from), "plugins"), path.join(reg(to), "plugins"), { recursive: true });

// sequence 1: rollback base; then v1 (2), update (3), revoked (4)
index("rollback", { add: [e100] });
index("v1", { from: reg("rollback"), add: [e100, eSched] });
index("update", { from: reg("v1"), add: [e100, e110, eSched] });
index("revoked", { from: reg("update"), revoke: ["hello@1.0.0:Test revocation: unsafe behaviour", "hello@1.1.0:Test revocation: unsafe behaviour"] });
copyArtifacts("update", "revoked");
index("expired", { add: [e100], expires: "2026-11-30T00:00:00Z", now: "2026-11-23T00:00:00Z" });
index("unknown-kid", { add: [e100], keyF: otherKeyFile });
// bad signature: same as v1 with one byte of index.json changed after signing
fs.cpSync(reg("v1"), reg("bad-signature"), { recursive: true });
const ib = fs.readFileSync(path.join(reg("bad-signature"), "index.json"), "utf8");
fs.writeFileSync(path.join(reg("bad-signature"), "index.json"), ib.replace('"sequence":2', '"sequence":9'));
// tampered artifact: valid v1 index, one byte of the tgz flipped
fs.cpSync(reg("v1"), reg("tampered-artifact"), { recursive: true });
const tp = path.join(reg("tampered-artifact"), "plugins/hello/1.0.0/plugin.tgz");
const tb = fs.readFileSync(tp); tb[tb.length - 20] ^= 0xff; fs.writeFileSync(tp, tb);

write(path.join(out, "registry", "cases.json"), JSON.stringify({
  $comment: "now = 2026-12-01T09:00:00Z, channel test, trusted = ../trusted.json",
  now: NOW,
  cases: [
    { dir: "v1", index: "ok", sequence: 2 },
    { dir: "update", index: "ok", sequence: 3 },
    { dir: "revoked", index: "ok", sequence: 4, revoked: ["hello@1.0.0", "hello@1.1.0"] },
    { dir: "rollback", index: "ok", sequence: 1, rejectAfter: { sequence: 2, reason: "rollback" } },
    { dir: "expired", index: "expired" },
    { dir: "unknown-kid", index: "unknownKid" },
    { dir: "bad-signature", index: "badSignature" },
    { dir: "tampered-artifact", index: "ok", sequence: 2, artifact: { "hello@1.0.0": "shaMismatch" } },
  ],
}, null, 2) + "\n");

// --- hostile archives ---------------------------------------------------------------------------------------
function rawTar(entries) {
  const parts = [];
  for (const e of entries) {
    const h = Buffer.alloc(512, 0);
    Buffer.from(e.name, "utf8").copy(h, 0, 0, 100);
    h.write("0000644\0", 100); h.write("0000000\0", 108); h.write("0000000\0", 116);
    h.write((e.size ?? e.data.length).toString(8).padStart(11, "0") + "\0", 124);
    h.write("00000000000\0", 136); h.write("        ", 148);
    h.write(e.type ?? "0", 156);
    if (e.link) h.write(e.link, 157);
    h.write("ustar\0", 257); h.write("00", 263);
    let sum = 0; for (const b of h) sum += b;
    h.write(sum.toString(8).padStart(6, "0") + "\0 ", 148);
    parts.push(h, e.data);
    const pad = (512 - (e.data.length % 512)) % 512;
    if (pad) parts.push(Buffer.alloc(pad));
  }
  parts.push(Buffer.alloc(1024));
  const { gzipSync } = awaitZlib;
  const gz = gzipSync(Buffer.concat(parts), { level: 9 });
  gz[4] = gz[5] = gz[6] = gz[7] = 0; gz[9] = 255;
  return gz;
}
const awaitZlib = await import("node:zlib");
const manifest = fs.readFileSync(path.join(root, "plugins/hello/manifest.json"));
const js = Buffer.from("globalThis.__homatic.define(function(){return null});\n");
const ok = [{ name: "manifest.json", data: manifest }, { name: "plugin.bundle.js", data: js }];
const archives = [
  ["ok", tgz(ok.map((f) => ({ name: f.name, data: f.data }))), "ok"],
  ["ok-with-asset", tgz([...ok, { name: "assets/icon.png", data: Buffer.from([0x89, 0x50, 0x4e, 0x47]) }]), "ok"],
  ["traversal", rawTar([...ok, { name: "../evil.js", data: js }]), "badPath"],
  ["traversal-nested", rawTar([...ok, { name: "assets/../../evil.js", data: js }]), "badPath"],
  ["absolute", rawTar([...ok, { name: "/etc/evil", data: js }]), "badPath"],
  ["symlink", rawTar([...ok, { name: "assets/link", data: Buffer.alloc(0), type: "2", link: "/etc/passwd" }]), "badEntryType"],
  ["hardlink", rawTar([...ok, { name: "assets/hard", data: Buffer.alloc(0), type: "1", link: "manifest.json" }]), "badEntryType"],
  ["device", rawTar([...ok, { name: "assets/dev", data: Buffer.alloc(0), type: "3" }]), "badEntryType"],
  ["pax-header", rawTar([{ name: "PaxHeader", data: Buffer.from("30 path=plugin.bundle.js\n"), type: "x" }, ...ok]), "badEntryType"],
  ["gnu-longname", rawTar([{ name: "././@LongLink", data: Buffer.from("x".repeat(120)), type: "L" }, ...ok]), "badEntryType"],
  ["duplicate", rawTar([...ok, { name: "plugin.bundle.js", data: js }]), "duplicate"],
  ["not-allowed-file", rawTar([...ok, { name: "install.sh", data: js }]), "badPath"],
  ["bidi-name", rawTar([...ok, { name: "assets/a‮gnp.js", data: js }]), "badPath"],
  ["control-name", rawTar([...ok, { name: "assets/a\u0007.png", data: js }]), "badPath"],
  ["non-nfc-name", rawTar([...ok, { name: "assets/é.png", data: js }]), "badPath"],
  ["zip-bomb", rawTar([...ok, { name: "assets/zero.bin", data: Buffer.alloc(40 * 1024 * 1024) }]), "tooLarge"],
  ["oversize-header", rawTar([...ok, { name: "assets/big.png", data: Buffer.alloc(10), size: 8 * 1024 * 1024 }]), "tooLarge"],
  ["too-many-files", rawTar([...ok, ...Array.from({ length: 40 }, (_, i) => ({ name: `assets/f${i}.png`, data: Buffer.from([i]) }))]), "tooManyFiles"],
  ["missing-bundle", rawTar([ok[0]]), "missingFile"],
  ["truncated", rawTar(ok).subarray(0, 60), "corrupt"],
];
const cases = [];
for (const [name, data, expect] of archives) {
  fs.writeFileSync(path.join(out, "archives", `${name}.tgz`), data);
  cases.push({ file: `${name}.tgz`, expect });
}
write(path.join(out, "archives", "cases.json"), JSON.stringify({
  $comment: "Limits: 1 MiB download, 4 MiB unpacked, 32 files, 512 KiB per file. expect: ok or the rejection reason.",
  cases,
}, null, 2) + "\n");

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`test vectors written (kid ${kid})`);
