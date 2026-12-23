// plugins.homatic.app: the plugin registry and catalog, served from R2, written only by CI.
//
// GET  /registry/<channel>/index.json(.sig)                       signed index (no-cache)
// GET  /registry/<channel>/plugins/<id>/<version>/plugin.tgz(.sig) artifacts (immutable)
// GET  /, /style.css, /search.js, /<id>/                          catalog pages (strict CSP, only search.js)
// GET  /storybook/ (+ storybook.js, storybook.css)                 plugin previews (same CSP)
// GET  /stats.json                                                 prod downloads per plugin, { "<id>": n } (D1)
// PUT  same paths, `Authorization: Bearer <token>`                CI uploads (release / promote / revoke)
//
// Upload tokens are per channel (Worker secrets UPLOAD_TOKEN_STAGING / UPLOAD_TOKEN_PROD): the staging token can
// only write registry/staging/*, the prod token registry/prod/* and the catalog. Artifacts are write-once: a second
// PUT with the same bytes is accepted (retries), different bytes are refused. Signatures are checked by the app,
// not here; this Worker only keeps writes narrow.
//
// Download counts: every full GET of a prod plugin.tgz adds one to its plugin's row in D1 (`downloads`, schema in
// schema.sql), so installs, updates and reinstalls all count. Nothing about the client is stored. Counts before
// 2026-12-23 were backfilled from the app's anonymous Plugin.installed telemetry.

const MAX_BYTES = 2 * 1024 * 1024;
// The storybook bundle carries every plugin of the catalog (2.3 MB minified at 79 plugins) and keeps growing.
const MAX_CATALOG_BYTES = 16 * 1024 * 1024;
const ARTIFACT = /^registry\/(staging|prod)\/plugins\/[a-z][a-z0-9-]{1,39}\/\d{1,4}\.\d{1,4}\.\d{1,4}\/plugin\.tgz(\.sig)?$/;
const INDEX = /^registry\/(staging|prod)\/index\.json(\.sig)?$/;
const PROD_ARTIFACT = /^registry\/prod\/plugins\/([a-z][a-z0-9-]{1,39})\/[^/]+\/plugin\.tgz$/;
const CATALOG = /^(index\.html|style\.css|search\.js|[a-z][a-z0-9-]{1,39}\/index\.html|storybook\/(index\.html|storybook\.js|storybook\.css))$/;

const SECURITY_HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "strict-transport-security": "max-age=31536000",
  "cross-origin-resource-policy": "same-origin",
};
const CSP = "default-src 'none'; style-src 'self'; img-src 'self'; connect-src 'self'; script-src 'self'; require-trusted-types-for 'script'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

function contentType(key) {
  if (key.endsWith(".tgz")) return "application/gzip";
  if (key.endsWith(".json") || key.endsWith(".sig")) return "application/json";
  if (key.endsWith(".html")) return "text/html; charset=utf-8";
  if (key.endsWith(".css")) return "text/css; charset=utf-8";
  if (key.endsWith(".js")) return "text/javascript; charset=utf-8";
  return null;
}

function cacheControl(key) {
  if (ARTIFACT.test(key)) return "public, max-age=31536000, immutable";
  if (INDEX.test(key)) return "no-cache";
  return "public, max-age=300";
}

function respond(status, body, extra = {}) {
  return new Response(body, { status, headers: { ...SECURITY_HEADERS, "content-type": "text/plain; charset=utf-8", ...extra } });
}

/// Constant-time comparison of the bearer token with the expected secret.
async function tokenMatches(given, expected) {
  if (!given || !expected) return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(given)), crypto.subtle.digest("SHA-256", enc.encode(expected))]);
  return crypto.subtle.timingSafeEqual(a, b);
}

async function sha256(buf) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", buf))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function keyFor(url) {
  let path = decodeURIComponent(url.pathname).replace(/^\/+/, "");
  if (path === "") path = "index.html";
  else if (path.endsWith("/")) path += "index.html";
  if (path.includes("..") || path.includes("//")) return null;
  return path;
}

async function get(request, env, key, ctx) {
  if (key === "stats.json") return stats(env, ctx);
  if (!(ARTIFACT.test(key) || INDEX.test(key) || CATALOG.test(key))) return respond(404, "Not found");
  const obj = await env.BUCKET.get(key, { onlyIf: request.headers, range: request.headers });
  if (!obj) return respond(404, "Not found");
  const headers = { ...SECURITY_HEADERS, "content-type": contentType(key), "cache-control": cacheControl(key), etag: obj.httpEtag };
  if (key.endsWith(".html")) headers["content-security-policy"] = CSP;
  if (!("body" in obj)) return new Response(null, { status: 304, headers });
  const counted = request.method === "GET" && !request.headers.has("range") && PROD_ARTIFACT.exec(key)?.[1];
  if (counted && env.DB) ctx.waitUntil(env.DB.prepare("INSERT INTO downloads (id, n) VALUES (?1, 1) ON CONFLICT (id) DO UPDATE SET n = n + 1").bind(counted).run());
  return new Response(request.method === "HEAD" ? null : obj.body, { headers });
}

/// Download counts for the catalog pages (search.js), cached at the edge for 10 minutes.
async function stats(env, ctx) {
  const cacheKey = new Request("https://plugins.homatic.app/stats.json");
  const cached = await caches.default.match(cacheKey);
  if (cached) return cached;
  const { results } = await env.DB.prepare("SELECT id, n FROM downloads ORDER BY id").all();
  const res = new Response(JSON.stringify(Object.fromEntries(results.map((r) => [r.id, r.n]))), {
    headers: { ...SECURITY_HEADERS, "content-type": "application/json", "cache-control": "public, max-age=600" },
  });
  ctx.waitUntil(caches.default.put(cacheKey, res.clone()));
  return res;
}

async function put(request, env, key) {
  const auth = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const channel = (ARTIFACT.exec(key) ?? INDEX.exec(key))?.[1];
  const allowed = channel === "staging" ? await tokenMatches(auth, env.UPLOAD_TOKEN_STAGING)
    : channel === "prod" ? await tokenMatches(auth, env.UPLOAD_TOKEN_PROD)
    : CATALOG.test(key) ? await tokenMatches(auth, env.UPLOAD_TOKEN_PROD)
    : false;
  if (!allowed) return respond(channel || CATALOG.test(key) ? 403 : 404, channel || CATALOG.test(key) ? "Forbidden" : "Not found");

  const max = CATALOG.test(key) ? MAX_CATALOG_BYTES : MAX_BYTES;
  const length = Number(request.headers.get("content-length") ?? "NaN");
  if (!Number.isFinite(length) || length > max) return respond(413, "Too large");
  const body = await request.arrayBuffer();
  if (body.byteLength > max) return respond(413, "Too large");
  const httpMetadata = { contentType: contentType(key), cacheControl: cacheControl(key) };

  if (ARTIFACT.test(key)) {
    // Write-once: refuse to replace published bytes.
    const written = await env.BUCKET.put(key, body, { httpMetadata, onlyIf: { etagDoesNotMatch: "*" } });
    if (written) return respond(201, "created");
    const existing = await env.BUCKET.get(key);
    const same = existing && (await sha256(await existing.arrayBuffer())) === (await sha256(body));
    return same ? respond(200, "unchanged") : respond(409, "Published artifacts are immutable");
  }
  await env.BUCKET.put(key, body, { httpMetadata });
  return respond(200, "stored");
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const key = keyFor(url);
    if (!key) return respond(400, "Bad path");
    switch (request.method) {
      case "GET": case "HEAD": return get(request, env, key, ctx);
      case "PUT": return put(request, env, key);
      default: return respond(405, "Method not allowed", { allow: "GET, HEAD, PUT" });
    }
  },
};
