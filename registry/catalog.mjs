// node registry/catalog.mjs --index publish/index.json --out site
// Static catalog pages (plugins.homatic.app/ and /<id>/): the public index of what the prod app can install.
// The only script is the static search.js (same origin, no inline code, Trusted Types enforced); without it every
// plugin is still listed. README markdown goes through `safeMarkdown`: everything is HTML-escaped first, then only
// a fixed set of tags is produced (allow-list by construction). Strict CSP in a meta tag; the Worker sends the same.
import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const root = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const CSP = "default-src 'none'; img-src 'self'; style-src 'self'; script-src 'self'; require-trusted-types-for 'script'; base-uri 'none'; form-action 'none'";

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c])
  // bidi overrides and control characters never reach the page
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f‪-‮⁦-⁩]/g, "");

function inline(s) {
  let t = esc(s);
  t = t.replace(/`([^`]+)`/g, "<code>$1</code>");
  t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  t = t.replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
  // links: https only, text and href already escaped
  t = t.replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, '<a href="$2" rel="nofollow noopener noreferrer">$1</a>');
  return t;
}

export function safeMarkdown(md) {
  const out = [];
  let list = false, code = false, para = [];
  const flush = () => { if (para.length) { out.push(`<p>${inline(para.join(" "))}</p>`); para = []; } };
  const endList = () => { if (list) { out.push("</ul>"); list = false; } };
  for (const line of String(md).split("\n")) {
    if (line.startsWith("```")) {
      flush(); endList();
      out.push(code ? "</code></pre>" : "<pre><code>");
      code = !code;
      continue;
    }
    if (code) { out.push(esc(line)); continue; }
    const h = /^(#{1,3})\s+(.*)$/.exec(line);
    if (h) { flush(); endList(); const n = h[1].length + 1; out.push(`<h${n}>${inline(h[2])}</h${n}>`); continue; }
    const li = /^\s*[-*]\s+(.*)$/.exec(line);
    if (li) { flush(); if (!list) { out.push("<ul>"); list = true; } out.push(`<li>${inline(li[1])}</li>`); continue; }
    if (!line.trim()) { flush(); endList(); continue; }
    para.push(line.trim());
  }
  flush(); endList();
  if (code) out.push("</code></pre>");
  return out.join("\n");
}

const PERMS = {
  services: (s) => `Call ${s.map((x) => `<code>${esc(x)}</code>`).join(", ")}`,
  storage: (n) => `Store up to ${Math.round(n / 1024)} KB of data on the device`,
  integrations: (l) => `Use the integration profile(s) ${l.map((x) => `<code>${esc(x)}</code>`).join(", ")}`,
};

export function permissionLines(e) {
  const p = e.permissions ?? {};
  const perms = [];
  if (p.entities?.fromConfig) perms.push(`Read the entities named in the card's configuration${p.entities.configKeys ? ` (${p.entities.configKeys.map((k) => `<code>${esc(k)}</code>`).join(", ")})` : ""}`);
  if (p.entities?.extra?.length) perms.push(`Always read ${p.entities.extra.map((x) => `<code>${esc(x)}</code>`).join(", ")}`);
  if (p.services?.length) perms.push(PERMS.services(p.services));
  if (p.storage) perms.push(PERMS.storage(p.storage));
  if (p.integrations?.length) perms.push(PERMS.integrations(p.integrations));
  return perms;
}

const revokedFor = (index, id, version) => index.revoked.find((r) => r.id === id && (r.version === version || r.version === "*"));

/// Same as the storybook's (sdk packages/storybook/src/web/app.ts): story links are /storybook/#<id>/<slug>.
export const slug = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/// The story names in a plugin's stories.tsx (bundled and imported, the same module the storybook renders).
export async function storyNames(file) {
  const r = await build({ entryPoints: [file], bundle: true, write: false, format: "esm", platform: "node", jsx: "automatic", logLevel: "silent" });
  const mod = await import(`data:text/javascript;base64,${Buffer.from(r.outputFiles[0].text).toString("base64")}`);
  return mod.default.map((s) => s.name);
}

/// `preview`: `{ id, stories }` when the plugin has stories in the storybook; each one links /storybook/#<id>/<slug>.
export function page(e, readme, revoked, preview = null) {
  const perms = permissionLines(e);
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>${esc(e.name)} · Homatic plugins</title>
<link rel="stylesheet" href="../style.css">
</head><body><main>
<p class="crumb"><a href="../">Homatic plugins</a></p>
<h1>${esc(e.name)}</h1>
${revoked ? `<p class="revoked">Removed by Homatic: ${esc(revoked.reason)}</p>` : ""}
<p class="lead">${esc(e.description)}</p>
<dl>
<dt>Version</dt><dd>${esc(e.version)} (${esc(e.published)})</dd>
<dt>Author</dt><dd>${esc(e.author?.name ?? "")}</dd>
<dt>License</dt><dd>${esc(e.license)}</dd>
<dt>Source</dt><dd><a href="${esc(e.source)}" rel="nofollow noopener noreferrer">${esc(new URL(e.source).host)}${esc(new URL(e.source).pathname)}</a></dd>
<dt>Card types</dt><dd>${e.cardTypes.map((t) => `<code>${esc(t)}</code>`).join(" ")}</dd>
${preview ? `<dt>Preview</dt><dd><a href="../storybook/#${esc(preview.id)}">See the card in the storybook</a>
<ul class="stories">${preview.stories.map((s) => `<li><a href="../storybook/#${esc(preview.id)}/${esc(slug(s))}">${esc(s)}</a></li>`).join("")}</ul></dd>
` : ""}<dt>SHA-256</dt><dd><code>${esc(e.sha256)}</code></dd>
</dl>
<h2>Permissions</h2>
<ul>${perms.map((x) => `<li>${x}</li>`).join("") || "<li>None</li>"}</ul>
<p class="note">The app asks before installing and shows these permissions. Report a problem: <a href="https://github.com/homatic-community/plugins/issues/new?template=report.yml" rel="nofollow noopener noreferrer">open an issue</a>.</p>
<h2>About</h2>
<div class="readme">${safeMarkdown(readme)}</div>
</main></body></html>
`;
}

/// The list page: every plugin with its latest version's details; search.js filters it by `data-search`.
export function listPage(index) {
  const entries = Object.entries(index.plugins)
    .map(([id, p]) => [id, p.versions.at(-1)])
    .sort(([, a], [, b]) => a.name.localeCompare(b.name, "en"));
  const items = entries.map(([id, e]) => {
    const revoked = revokedFor(index, id, e.version);
    const perms = permissionLines(e);
    const haystack = [id, e.name, e.description, e.author?.name, ...e.cardTypes, ...(e.permissions?.services ?? []), ...(e.permissions?.integrations ?? [])].join(" ").toLowerCase();
    return `<li class="plugin" data-search="${esc(haystack)}">
<h2><a href="${esc(id)}/">${esc(e.name)}</a> <span class="version">${esc(e.version)}</span></h2>
${revoked ? `<p class="revoked">Removed by Homatic: ${esc(revoked.reason)}</p>` : ""}
<p>${esc(e.description)}</p>
<dl>
<dt>Author</dt><dd>${esc(e.author?.name ?? "")}</dd>
<dt>Published</dt><dd>${esc(e.published)}</dd>
<dt>Card types</dt><dd>${e.cardTypes.map((t) => `<code>${esc(t)}</code>`).join(" ")}</dd>
<dt>Permissions</dt><dd><ul>${perms.map((x) => `<li>${x}</li>`).join("") || "<li>None</li>"}</ul></dd>
</dl>
<p class="more"><a href="${esc(id)}/">Details, source and checksum</a></p>
</li>`;
  });
  const n = entries.length;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>Homatic plugins</title>
<link rel="stylesheet" href="style.css">
<script src="search.js" defer></script>
</head><body><main>
<h1>Homatic plugins</h1>
<p class="lead">Cards the Homatic app can install when they appear on your Home Assistant dashboard. The app only offers a plugin for card types already on your dashboards, shows its permissions and asks before installing it. Every plugin is reviewed and signed by Homatic.</p>
<div class="search" hidden>
<label for="q">Search plugins</label>
<input id="q" type="search" placeholder="Name, description, author or card type" autocomplete="off" spellcheck="false">
</div>
<p class="note" id="count" aria-live="polite">${n} plugin${n === 1 ? "" : "s"}</p>
<ul class="plugins">${items.join("\n")}</ul>
<p class="note" id="empty" hidden>No plugin matches your search.</p>
<p class="note">Updated ${esc(index.issued.slice(0, 10))}. Report a problem: <a href="https://github.com/homatic-community/plugins/issues/new?template=report.yml" rel="nofollow noopener noreferrer">open an issue</a>.</p>
</main></body></html>
`;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const index = JSON.parse(fs.readFileSync(opt("--index"), "utf8"));
  if (index.channel !== "prod") throw new Error(`catalog is built from the prod index only (got ${index.channel})`);
  const out = path.resolve(opt("--out", "site"));
  fs.mkdirSync(out, { recursive: true });
  fs.copyFileSync(path.join(root, "registry/catalog.css"), path.join(out, "style.css"));
  fs.copyFileSync(path.join(root, "registry/catalog-search.js"), path.join(out, "search.js"));
  for (const [id, p] of Object.entries(index.plugins)) {
    const latest = p.versions.at(-1);
    const readmeFile = path.join(root, "plugins", id, "README.md");
    const readme = fs.existsSync(readmeFile) ? fs.readFileSync(readmeFile, "utf8") : "";
    fs.mkdirSync(path.join(out, id), { recursive: true });
    const storiesFile = path.join(root, "plugins", id, "stories.tsx");
    const preview = fs.existsSync(storiesFile) ? { id, stories: await storyNames(storiesFile) } : null;
    fs.writeFileSync(path.join(out, id, "index.html"), page(latest, readme, revokedFor(index, id, latest.version), preview));
  }
  fs.writeFileSync(path.join(out, "index.html"), listPage(index));
  console.log(`catalog: ${Object.keys(index.plugins).length} plugin page(s) in ${out}`);
}
