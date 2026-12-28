import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { canonical, verify, loadTrusted, verifyIndex, verifyArtifact, isRevoked, sha256, artifactPayload, entryFromManifest } from "../lib.mjs";
import { listPage, page } from "../catalog.mjs";
import { planPromote } from "../plan-promote.mjs";

const root = path.resolve(import.meta.dirname, "../..");
const vec = path.join(root, "test-vectors");
const trusted = loadTrusted(path.join(vec, "trusted.json"));
const keys = JSON.parse(fs.readFileSync(path.join(vec, "keys.json"), "utf8"));
const NOW = new Date("2026-12-01T09:00:00Z");
const read = (d, f) => fs.readFileSync(path.join(vec, "registry", d, f));

test("canonical JSON vectors", () => {
  const v = JSON.parse(fs.readFileSync(path.join(vec, "signatures.json"), "utf8"));
  for (const c of v.canonical) assert.equal(canonical(c.value), c.canonical);
  assert.throws(() => canonical({ a: 1.5 }));
});

test("signature vectors", () => {
  const v = JSON.parse(fs.readFileSync(path.join(vec, "signatures.json"), "utf8"));
  for (const s of v.signatures) {
    assert.equal(artifactPayload(s.payload), s.canonical, s.name);
    const key = trusted[s.kid];
    assert.equal(!!key && verify(key.raw, s.canonical, s.signature), s.valid, s.name);
  }
});

test("registry scenarios", () => {
  const { cases } = JSON.parse(read("", "cases.json"));
  for (const c of cases) {
    const run = (opts) => verifyIndex(read(c.dir, "index.json"), read(c.dir, "index.json.sig").toString(), trusted, { channel: "test", now: NOW, ...opts });
    if (c.index !== "ok") { assert.throws(run, undefined, c.dir); continue; }
    const index = run();
    assert.equal(index.sequence, c.sequence);
    if (c.rejectAfter) assert.throws(() => run({ minSequence: c.rejectAfter.sequence }), /rollback/);
    for (const r of c.revoked ?? []) { const [id, v] = r.split("@"); assert.ok(isRevoked(index, id, v)); }
    for (const [id, p] of Object.entries(index.plugins)) {
      for (const e of p.versions) {
        const bytes = fs.readFileSync(path.join(vec, "registry", c.dir, e.path));
        const expect = c.artifact?.[`${id}@${e.version}`];
        if (expect) assert.throws(() => verifyArtifact(bytes, e, trusted), /sha256/);
        else verifyArtifact(bytes, e, trusted);
      }
    }
  }
});

test("revocations persist across index updates", () => {
  const index = JSON.parse(read("revoked", "index.json"));
  assert.equal(index.revoked.length, 2);
});

test("sign refuses when the two builds disagree", () => {
  const tgz = path.join(vec, "registry/v1/plugins/hello/1.0.0/plugin.tgz");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hs-"));
  fs.copyFileSync(tgz, path.join(tmp, "plugin.tgz"));
  const keyFile = path.join(tmp, "k.json");
  fs.writeFileSync(keyFile, JSON.stringify({ channel: "test", seed: keys.seed }));
  const bad = spawnSync(process.execPath, [path.join(root, "registry/sign.mjs"), "--artifact", path.join(tmp, "plugin.tgz"), "--expect-sha", "0".repeat(64), "--channel", "test", "--key-file", keyFile]);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr.toString(), /REFUSING TO SIGN/);
  assert.ok(!fs.existsSync(path.join(tmp, "plugin.tgz.sig")));
  const sha = sha256(fs.readFileSync(tgz));
  execFileSync(process.execPath, [path.join(root, "registry/sign.mjs"), "--artifact", path.join(tmp, "plugin.tgz"), "--expect-sha", sha, "--channel", "test", "--key-file", keyFile]);
  assert.ok(fs.existsSync(path.join(tmp, "plugin.tgz.sig")));
});

test("versions are immutable in the index", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hs-"));
  const keyFile = path.join(tmp, "k.json");
  fs.writeFileSync(keyFile, JSON.stringify({ channel: "test", seed: keys.seed }));
  const stage = path.join(tmp, "hello/1.0.0");
  fs.mkdirSync(stage, { recursive: true });
  // the 1.1.0 bytes, relabelled as an already-published 1.0.0 entry
  fs.copyFileSync(path.join(vec, "registry/update/plugins/hello/1.1.0/plugin.tgz"), path.join(stage, "plugin.tgz"));
  const e = JSON.parse(read("update", "index.json")).plugins.hello.versions.find((v) => v.version === "1.1.0");
  fs.writeFileSync(path.join(stage, "entry.json"), JSON.stringify({ ...e, version: "1.0.0" }));
  const r = spawnSync(process.execPath, [path.join(root, "registry/index.mjs"), "--channel", "test", "--current", path.join(vec, "registry/v1"),
    "--add", path.join(stage, "entry.json"), "--out", path.join(tmp, "pub"), "--key-file", keyFile, "--trusted", path.join(vec, "trusted.json")]);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr.toString(), /bad signature|immutable/);
});

test("index entry carries row and feature types from the manifest, omits them when absent", () => {
  const m = { id: "x", version: "1.0.0", cardTypes: ["custom:x-card"], rowTypes: ["custom:x-row"], featureTypes: ["custom:x-feature"], sdk: "^0.2.0", permissions: {} };
  const meta = { channel: "prod", sha256: "00", size: 1, kid: "k", sig: "s", published: "2026-12-01", catalogBase: "https://c" };
  const e = entryFromManifest(m, meta);
  assert.deepEqual([e.rowTypes, e.featureTypes], [["custom:x-row"], ["custom:x-feature"]]);
  const bare = canonical(entryFromManifest({ ...m, rowTypes: undefined, featureTypes: undefined }, meta));
  assert.doesNotMatch(bare, /rowTypes|featureTypes/);
});

test("catalog list page escapes plugin fields and lists every plugin", () => {
  const entry = (id, name, extra = {}) => ({ id, name, version: "1.0.0", published: "2026-12-01", description: `<b>${id}</b>`, author: { name: "A\"uthor" },
    license: "MIT", cardTypes: [`custom:${id}-card`], permissions: { services: ["light.toggle"] }, ...extra });
  const index = { channel: "prod", issued: "2026-12-01T00:00:00Z", revoked: [{ id: "zeta", version: "*", reason: "<script>" }],
    plugins: { zeta: { versions: [entry("zeta", "Zeta")] }, alpha: { versions: [entry("alpha", "Alpha", { permissions: {} })] } } };
  const html = listPage(index);
  assert.ok(html.indexOf('href="alpha/"') < html.indexOf('href="zeta/"'), "sorted by name");
  assert.match(html, /&lt;b&gt;alpha&lt;\/b&gt;/);
  assert.match(html, /data-search="alpha alpha &lt;b&gt;alpha&lt;\/b&gt; a&quot;uthor custom:alpha-card"/);
  assert.match(html, /Removed by Homatic: &lt;script&gt;/);
  assert.match(html, /<li>None<\/li>/);
  assert.equal((html.match(/<script/g) ?? []).length, 1, "only search.js");
  assert.match(html, /2 plugins/);
  assert.match(html, /<div class="downloads" data-downloads="alpha" hidden><dt>Downloads<\/dt><dd><\/dd><\/div>/);
  assert.match(html, /connect-src 'self'/);
  assert.match(html, /<div class="empty" id="empty" hidden>[\s\S]*<span id="empty-q"><\/span>[\s\S]*href="https:\/\/homatic\.app\/develop\/"/);
});

test("catalog list page lists native cards among the plugins, marked and without permissions", () => {
  const index = { channel: "prod", issued: "2026-12-01T00:00:00Z", revoked: [], plugins: {
    alpha: { versions: [{ id: "alpha", name: "Alpha", version: "1.0.0", published: "2026-12-01", description: "a", author: { name: "A" },
      license: "MIT", cardTypes: ["custom:alpha-card"], permissions: {} }] } } };
  const native = [{ name: "Beta <i>", description: "b", source: "https://github.com/x/beta", cardTypes: ["custom:beta-card"] }];
  const html = listPage(index, native);
  const item = html.slice(html.indexOf('class="plugin native"'));
  assert.ok(html.indexOf('href="alpha/"') < html.indexOf('class="plugin native"'), "sorted by name with the plugins");
  assert.match(item, /Beta &lt;i&gt; <span class="badge">Native support<\/span>/);
  assert.match(item, /data-search="beta &lt;i&gt; b native support custom:beta-card"/);
  assert.doesNotMatch(item.slice(0, item.indexOf("</li>")), /Permissions|class="version"/);
  assert.match(html, /2 plugins/);
  assert.throws(() => listPage(index, [{ ...native[0], cardTypes: ["custom:alpha-card"] }]), /custom:alpha-card/);
});

test("plugin page links the storybook preview only when the plugin has stories", () => {
  const e = { id: "hello", name: "Hello", version: "1.0.0", published: "2026-12-01", description: "d", author: { name: "A" },
    license: "MIT", source: "https://github.com/homatic-community/plugins", cardTypes: ["custom:hello-card"], sha256: "00", permissions: {} };
  assert.match(page(e, "", undefined, "hello"), /<a href="\.\.\/storybook\/#hello">/);
  assert.doesNotMatch(page(e, "", undefined), /storybook/);
  assert.match(page(e, "", undefined), /<script src="\.\.\/search\.js" defer><\/script>[\s\S]*data-downloads="hello" hidden/);
});

test("registry worker counts full prod artifact downloads and serves them as stats.json", async () => {
  const { default: worker } = await import("../worker/src/index.js");
  const rows = new Map();
  const DB = { prepare: (sql) => ({
    bind: (id) => ({ run: async () => { assert.match(sql, /ON CONFLICT/); rows.set(id, (rows.get(id) ?? 0) + 1); } }),
    all: async () => ({ results: [...rows].map(([id, n]) => ({ id, n })) }),
  }) };
  const BUCKET = { get: async (key, o) => (o?.onlyIf?.get?.("if-none-match") ? {} : { body: "x", httpEtag: '"e"' }) };
  const pending = [];
  const ctx = { waitUntil: (p) => pending.push(p) };
  const store = new Map();
  globalThis.caches = { default: { match: async (r) => store.get(r.url)?.clone(), put: async (r, res) => { store.set(r.url, res); } } };
  const env = { BUCKET, DB };
  const req = (path, init) => worker.fetch(new Request(`https://plugins.homatic.app${path}`, init), env, ctx);
  await req("/registry/prod/plugins/hello/1.0.2/plugin.tgz");
  await req("/registry/prod/plugins/hello/1.0.2/plugin.tgz");
  await req("/registry/prod/plugins/hello/1.0.2/plugin.tgz.sig");
  await req("/registry/prod/plugins/hello/1.0.2/plugin.tgz", { method: "HEAD" });
  await req("/registry/prod/plugins/hello/1.0.2/plugin.tgz", { headers: { range: "bytes=0-1" } });
  await req("/registry/prod/plugins/hello/1.0.2/plugin.tgz", { headers: { "if-none-match": '"e"' } });
  await req("/registry/staging/plugins/clock/1.0.0/plugin.tgz");
  await Promise.all(pending);
  const res = await req("/stats.json");
  assert.equal(res.headers.get("content-type"), "application/json");
  assert.deepEqual(await res.json(), { hello: 2 });
  assert.equal((await req("/stats.json", { method: "PUT", body: "{}" })).status, 404);
  delete globalThis.caches;
});

test("promote plan: staging versions on main that prod doesn't have", () => {
  const idx = (plugins, revoked = []) => ({ plugins: Object.fromEntries(Object.entries(plugins).map(([id, vs]) => [id, { versions: vs.map((version) => ({ version })) }])), revoked });
  const staging = idx({ hello: ["1.0.0", "1.0.1", "1.0.2"], clock: ["2.0.0", "10.0.0"], wip: ["0.1.0"] }, [{ id: "hello", version: "1.0.2", reason: "x" }]);
  const prod = idx({ hello: ["1.0.0"] });
  const onMain = (tag) => tag !== "wip@0.1.0";
  const { promote, skipped } = planPromote(staging, prod, onMain);
  assert.deepEqual(promote.map((p) => `${p.id}@${p.version}`), ["clock@10.0.0", "hello@1.0.1"]);
  assert.deepEqual(skipped, ["hello@1.0.2: revoked on staging", "clock@2.0.0: superseded by 10.0.0", "wip@0.1.0: tag not on main yet"]);
  // manual runs may pick any eligible version
  assert.deepEqual(planPromote(staging, null, () => true, { latestOnly: false }).promote.length, 5);
  // no downgrades: prod already has something newer
  const ahead = planPromote(idx({ hello: ["1.0.1"] }), idx({ hello: ["2.0.0"] }), () => true);
  assert.deepEqual(ahead, { promote: [], skipped: ["hello@1.0.1: prod already has 2.0.0"] });
  assert.throws(() => planPromote(idx({ "x;rm": ["1.0.0"] }), null, () => true), /bad id/);
});
