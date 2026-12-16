// node registry/catalog.mjs --index publish/index.json --out site
// Static catalog pages (plugins.homatic.app/<id>/): the public index of what the app can install. No scripts.
// README markdown goes through `safeMarkdown`: everything is HTML-escaped first, then only a fixed set of tags
// is produced (allow-list by construction). Strict CSP in a meta tag; the Cloudflare rule adds the same header.
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const root = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const CSP = "default-src 'none'; img-src 'self'; style-src 'self'; base-uri 'none'; form-action 'none'";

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

export function page(e, readme, revoked) {
  const p = e.permissions ?? {};
  const perms = [];
  if (p.entities?.fromConfig) perms.push(`Read the entities named in the card's configuration${p.entities.configKeys ? ` (${p.entities.configKeys.map((k) => `<code>${esc(k)}</code>`).join(", ")})` : ""}`);
  if (p.entities?.extra?.length) perms.push(`Always read ${p.entities.extra.map((x) => `<code>${esc(x)}</code>`).join(", ")}`);
  if (p.services?.length) perms.push(PERMS.services(p.services));
  if (p.storage) perms.push(PERMS.storage(p.storage));
  if (p.integrations?.length) perms.push(PERMS.integrations(p.integrations));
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
<dt>SHA-256</dt><dd><code>${esc(e.sha256)}</code></dd>
</dl>
<h2>Permissions</h2>
<ul>${perms.map((x) => `<li>${x}</li>`).join("")}</ul>
<p class="note">The app asks before installing and shows these permissions. Report a problem: <a href="https://github.com/homatic-community/plugins/issues/new?template=report.yml" rel="nofollow noopener noreferrer">open an issue</a>.</p>
<h2>About</h2>
<div class="readme">${safeMarkdown(readme)}</div>
</main></body></html>
`;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const index = JSON.parse(fs.readFileSync(opt("--index"), "utf8"));
  const out = path.resolve(opt("--out", "site"));
  fs.mkdirSync(out, { recursive: true });
  fs.copyFileSync(path.join(root, "registry/catalog.css"), path.join(out, "style.css"));
  const items = [];
  for (const [id, p] of Object.entries(index.plugins).sort()) {
    const latest = p.versions.at(-1);
    const revoked = index.revoked.find((r) => r.id === id && (r.version === latest.version || r.version === "*"));
    const readmeFile = path.join(root, "plugins", id, "README.md");
    const readme = fs.existsSync(readmeFile) ? fs.readFileSync(readmeFile, "utf8") : "";
    fs.mkdirSync(path.join(out, id), { recursive: true });
    fs.writeFileSync(path.join(out, id, "index.html"), page(latest, readme, revoked));
    items.push(`<li><a href="${esc(id)}/">${esc(latest.name)}</a> — ${esc(latest.description)}</li>`);
  }
  fs.writeFileSync(path.join(out, "index.html"), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Homatic plugins</title><link rel="stylesheet" href="style.css">
</head><body><main><h1>Homatic plugins</h1>
<p class="lead">Cards the Homatic app can install when they appear on your Home Assistant dashboard. The app only offers a plugin for card types already on your dashboards and asks before installing it.</p>
<ul>${items.join("\n")}</ul></main></body></html>
`);
  console.log(`catalog: ${items.length} plugin page(s) in ${out}`);
}
