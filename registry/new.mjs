// npm run new <id> [-- --name "Display name" --author "You"]: copies templates/plugin to plugins/<id>.
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const id = args.find((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));
if (!id || !/^[a-z][a-z0-9-]{1,39}$/.test(id)) { console.error("usage: npm run new <id>   (lowercase letters, digits, dashes)"); process.exit(2); }
const root = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const dest = path.join(root, "plugins", id);
if (fs.existsSync(dest)) { console.error(`plugins/${id} exists`); process.exit(1); }
const name = opt("--name", id.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" "));
const author = opt("--author", "Your Name");
fs.cpSync(path.join(root, "templates/plugin"), dest, { recursive: true });
for (const f of ["manifest.json", "package.json", "src/index.tsx", "test/card.test.tsx", "stories.tsx", "README.md"]) {
  const p = path.join(dest, f);
  fs.writeFileSync(p, fs.readFileSync(p, "utf8").replaceAll("__ID__", id).replaceAll("__NAME__", name).replaceAll("__AUTHOR__", author));
}
console.log(`plugins/${id} created. Next:\n  npm install\n  npx vitest run plugins/${id}\n  npm run storybook   (http://localhost:6006)\n  npx homatic build plugins/${id} && npx homatic validate plugins/${id}`);
