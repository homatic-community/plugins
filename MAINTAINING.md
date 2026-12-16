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
3. **Environments** (Settings → Environments), each limited to the `main` branch:

   | Environment | Secrets / variables | Protection |
   | --- | --- | --- |
   | `plugin-signing-staging` | secret `HOMATIC_SIGNING_KEY` = `~/.homatic-keys/staging.json` | branch `main` |
   | `plugin-signing` | secret `HOMATIC_SIGNING_KEY` = `~/.homatic-keys/prod.json` | branch `main`, required reviewer, no self-approval once there are two maintainers |
   | `r2-publish` | secrets `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` (token scoped to the bucket, object read/write only); variables `R2_ACCOUNT_ID`, `R2_BUCKET` | branch `main` |

   ```sh
   gh secret set HOMATIC_SIGNING_KEY --env plugin-signing-staging < ~/.homatic-keys/staging.json
   gh secret set HOMATIC_SIGNING_KEY --env plugin-signing < ~/.homatic-keys/prod.json
   ```

4. **Cloudflare R2**: a bucket (no public listing), custom domain `plugins.homatic.app`, a response-header
   rule for HTML: `Content-Security-Policy: default-src 'none'; style-src 'self'; img-src 'self'`,
   `X-Content-Type-Options: nosniff`, no cookies.
5. **Enable releases**: `gh variable set REGISTRY_ENABLED --body true` (until then `release` skips itself).
6. **SDK**: tag `v0.1.0` in the sdk repo, then `node registry/use-sdk.mjs v0.1.0 && npm install` here and commit
   the lockfile.

## Rotating a key

`node registry/keygen.mjs <channel> --force` adds a new key to `keys/trusted.json` (keep the old one as
`retired` until every installed app version trusts the new one), update the environment secret, and ship the
new public key in an app release **before** signing with it.

## Revoking

Run the `revoke` workflow, then add the same entry to `registry/revocations.json` in a PR.

## Reviewing a plugin PR

Use the checklist in the SDK's [publishing.md](https://github.com/homatic-community/sdk/blob/main/docs/publishing.md#3-review).
The perm-diff comment is computed by the PR's own code, so treat it as a summary and read the real diff of
`manifest.json` too.
