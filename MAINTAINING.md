# Maintaining the registry

## One-time setup

Do each step deliberately; most are outward-facing.

1. **Repository settings**
   - Rulesets on `main`: block force-pushes and deletion; require the `ci` checks for PRs (maintainers may
     bypass for direct pushes).
   - Tag ruleset: only maintainers create/update/delete `*@*` and `v*` tags.
   - Enable **immutable releases**, **private vulnerability reporting**, **secret scanning + push protection**.
   - Actions → General: workflow permissions **read-only** by default; don't allow Actions to approve PRs;
     require approval for workflows from all outside contributors.
2. **Keys** (on a trusted machine):

   ```sh
   node registry/keygen.mjs staging
   node registry/keygen.mjs prod
   ```

   Private keys go to `~/.homatic-keys/<channel>.json` (mode 600). Public keys and kids go to `keys/` and
   `keys/trusted.json`; commit those. Copy the prod and staging public keys into the app
   (`ios-app/HANative/Plugins/Registry/TrustedKeys.swift`). Back up the prod private key offline (two
   places), then delete it from the machine after step 3.
3. **Branches**: PRs target `dev`; every push to `dev` that passes CI is released to **staging**. Merging `dev` →
   `main` is the prod approval: `promote` then runs by itself and publishes, per plugin, the newest staging version
   whose tag is on `main` (if it is newer than prod's; versions in between are skipped). It still rebuilds each tag
   under prod rules and only signs the exact staging bytes. Run `promote` by hand to retry or to pick a version.
4. **Environments** (Settings → Environments):

   | Environment | Secret | Branches | Protection |
   | --- | --- | --- | --- |
   | `plugin-signing-staging` | `HOMATIC_SIGNING_KEY` = `~/.homatic-keys/staging.json` | `dev`, `main` | |
   | `registry-staging` | `REGISTRY_UPLOAD_TOKEN` = the Worker's `UPLOAD_TOKEN_STAGING` | `dev`, `main` | |
   | `plugin-signing` | `HOMATIC_SIGNING_KEY` = `~/.homatic-keys/prod.json` | `main` | none: the reviewed `dev` → `main` merge is the approval |
   | `registry-prod` | `REGISTRY_UPLOAD_TOKEN` = the Worker's `UPLOAD_TOKEN_PROD` | `main` | |

   `release` and `promote` start from `workflow_run`, which GitHub always runs on the default branch (`main`), so
   the staging environments allow `main` as well; `release.yml` only fires for `dev` pushes.

   ```sh
   gh secret set HOMATIC_SIGNING_KEY --env plugin-signing-staging < ~/.homatic-keys/staging.json
   gh secret set HOMATIC_SIGNING_KEY --env plugin-signing < ~/.homatic-keys/prod.json
   ```

5. **Cloudflare**: R2 bucket `homatic-plugins` (no public access of its own) behind the registry Worker
   (`registry/worker`, `npx wrangler deploy` there) on `plugins.homatic.app`. The Worker serves the registry and
   catalog with security headers (CSP on HTML, nosniff, HSTS) and is the only write path: `PUT` with a per-channel
   bearer token. The staging token writes only `registry/staging/*`; the prod token writes `registry/prod/*` and the
   catalog. Published artifacts can't be overwritten. New tokens (rotation):

   ```sh
   t=$(openssl rand -base64 48 | tr -d '\n/+=' | cut -c1-48)
   printf '%s' "$t" | npx wrangler secret put UPLOAD_TOKEN_STAGING          # in registry/worker
   printf '%s' "$t" | gh secret set REGISTRY_UPLOAD_TOKEN --env registry-staging
   ```
6. **Enable releases**: `gh variable set REGISTRY_ENABLED --body true` (until then `release` skips itself).
7. **SDK**: tag `v0.1.0` in the sdk repo, then `node registry/use-sdk.mjs v0.1.0 && npm install` here and commit
   the lockfile.

## Rotating a key

`node registry/keygen.mjs <channel> --force` adds a new key to `keys/trusted.json` (keep the old one as
`retired` until every installed app version trusts the new one), update the environment secret, and ship the
new public key in an app release **before** signing with it.

## Revoking

Run the `revoke` workflow, then add the same entry to `registry/revocations.json` in a PR. For prod, run
`catalog` afterwards so the plugin's page shows the removal.

## Rebuilding the catalog

`promote` rebuilds the catalog pages and storybook with every promotion. For changes that promote nothing
(catalog or storybook code, a new story, a revocation), run the `catalog` workflow: it rebuilds both from `main`
and the current prod index and uploads only the site files, through the `registry-prod` environment.

## Reviewing a plugin PR

Use the checklist in the SDK's [publishing.md](https://github.com/homatic-community/sdk/blob/main/docs/publishing.md#3-review).
The perm-diff comment is computed by the PR's own code, so treat it as a summary and read the real diff of
`manifest.json` too.
