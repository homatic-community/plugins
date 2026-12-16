# Homatic community plugins

Cards for the [Homatic](https://homatic.app) iOS app, written in React with the
[Homatic SDK](https://github.com/homatic-community/homatic-sdk), reviewed, signed and published from this
repository. The app offers a plugin only when its card type is on the user's own dashboard, shows what it may
access, and installs it after the user agrees.

> **Status: experimental.** The plugin API and this process will change before SDK 1.0.

- **Write a plugin:** [CONTRIBUTING.md](CONTRIBUTING.md), then the SDK docs:
  [concepts](https://github.com/homatic-community/homatic-sdk/blob/main/docs/concepts.md),
  [permissions](https://github.com/homatic-community/homatic-sdk/blob/main/docs/permissions.md),
  [primitives](https://github.com/homatic-community/homatic-sdk/blob/main/docs/primitives.md),
  [hooks](https://github.com/homatic-community/homatic-sdk/blob/main/docs/hooks.md).
- **How publishing works:** [publishing](https://github.com/homatic-community/homatic-sdk/blob/main/docs/publishing.md)
  and the [security model](https://github.com/homatic-community/homatic-sdk/blob/main/docs/security-model.md).
- **Catalog:** <https://plugins.homatic.app>

## Layout

| Path | What |
| --- | --- |
| `plugins/<id>/` | One plugin: `manifest.json`, `package.json`, `src/`, `test/`, `README.md`, `CHANGELOG.md` |
| `templates/plugin/` | What `npm run new <id>` copies |
| `registry/` | Pack, sign, index, verify, revoke, catalog and PR tooling (Node, no dependencies beyond the SDK CLI) |
| `registry/revocations.json` | Revoked versions per channel; merged into every signed index |
| `keys/` | Public signing keys (`trusted.json`); private keys never live in a repository |
| `test-vectors/` | Signed fixtures shared with the app's tests (throwaway test keys) |
| `.github/workflows/` | `ci` (PRs), `perm-diff` (PR comment), `release` (staging), `promote` (prod), `revoke` |

## Channels

| Channel | Who installs | Signed by | How a version gets there |
| --- | --- | --- | --- |
| `staging` | Debug builds of the app | staging key | Automatically after merge to `main` |
| `prod` | App Store / TestFlight builds | prod key | `promote` workflow, after maintainer approval |

Files: `https://plugins.homatic.app/registry/<channel>/index.json` and
`…/plugins/<id>/<version>/plugin.tgz`.

## Maintainers

```sh
npm ci
npm test && npm run registry:test
node registry/use-sdk.mjs v0.1.0 && npm install   # move to another SDK release (or --local for ../homatic-sdk)
```

One-time setup and key handling: [MAINTAINING.md](MAINTAINING.md).

Plugins keep their own licenses (see each `plugins/<id>/LICENSE` or `manifest.json`); the tooling is MIT.
