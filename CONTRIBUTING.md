# Contributing a plugin

Thanks for building a card. This guide takes you from nothing to a published plugin. For what a plugin can do,
read the SDK docs: [concepts](https://github.com/homatic-community/sdk/blob/main/docs/concepts.md),
[permissions](https://github.com/homatic-community/sdk/blob/main/docs/permissions.md),
[primitives](https://github.com/homatic-community/sdk/blob/main/docs/primitives.md),
[hooks](https://github.com/homatic-community/sdk/blob/main/docs/hooks.md),
[testing](https://github.com/homatic-community/sdk/blob/main/docs/testing.md).

## 1. Set up

Node 24 (see `.nvmrc`). Fork this repository, then:

```sh
git clone https://github.com/<you>/plugins && cd plugins
npm ci
```

## 2. Create your plugin

```sh
npm run new my-card -- --name "My Card" --author "Your Name"
```

- **id** (`my-card`): lowercase letters, digits and dashes; it can never change.
- **Card type:** porting an existing Lovelace card? Use its type exactly (e.g. `custom:mushroom-light-card`) so
  users' YAML keeps working, and keep the original license notice in your plugin folder. New card:
  `custom:<id>`.

## 3. Declare permissions

Edit `plugins/my-card/manifest.json`. Ask for the least you need:

| You need to | Manifest |
| --- | --- |
| Read entities the user puts in the card config | `"entities": { "fromConfig": true, "configKeys": ["entity"] }`. List **every** config path you read entity ids from |
| Read a lock, alarm, camera, person, tracker, garage/gate/door or siren | add `"sensitiveDomains": ["lock"]` (needs a strong reason) |
| Call a service | `"services": ["light.toggle"]`, with exact names |
| Call services the user configures (custom buttons) | `"servicesFromConfig": { "keys": ["buttons[].service"] }` |
| Remember small things | `"storage": 1024` (bytes) |
| Talk to an integration (WS / events / REST) | `"integrations": ["<profile>"]`. Only [existing profiles](https://github.com/homatic-community/sdk/blob/main/docs/permissions.md#available-profiles); ask for a new one in an SDK issue |
| Fetch from the internet | not available yet (`network` is planned) |

## 4. Build the card and test it

```sh
npx vitest run plugins/my-card
npx homatic build plugins/my-card
npx homatic validate plugins/my-card --prod
```

- Test every option your README documents, missing config, `unavailable` entities and failed service calls.
- Add a story to `plugins/my-card/stories.tsx` for every documented config option and every error state, and look
  at them with `npm run storybook` (http://localhost:6006, light/dark, English/Hungarian). CI renders every
  story, and the public catalog links to them as the plugin's preview. See
  [storybook](https://github.com/homatic-community/sdk/blob/main/docs/storybook.md).
- `validate` is what CI runs. You can't add npm scripts other than `test`, and dependencies must have exact
  versions.
- Keep the bundle small (256 KB limit). React and the SDK are provided by the app and don't count.

## 5. Write the README

`plugins/my-card/README.md` becomes your public catalog page. Include what the card does, an example YAML
config with every option, and what each permission is used for. Plain markdown only (headings, lists, code,
links).

## 6. Open a pull request

Open it against the **`dev`** branch (`main` only receives `dev` when a maintainer prepares a prod release).

- `version` in `manifest.json` and `package.json` must match and be higher than on `dev`.
- Add a `CHANGELOG.md` entry.
- Change only files inside `plugins/my-card/`.
- Fill in the PR template, especially **why** each permission is needed.

CI runs tests, validation, a reproducibility check and a secret scan, then comments a **permission diff**.
A maintainer reviews code, permissions and README
([review checklist](https://github.com/homatic-community/sdk/blob/main/docs/publishing.md#3-review)).

## 7. After merge into `dev`

- Your plugin is signed and published to the **staging** channel automatically. Try it in a Debug build of the
  app (Profile → Community extensions → Debug → Registry: staging, the default), with your card type on a dashboard.
- A maintainer merges `dev` into `main`; your version then goes to prod automatically. Users then see the install offer when their dashboard has your card.

## Updating

Same flow with a higher version. If the update needs more permissions, users are asked again and keep the old
version until they agree, so explain the new permissions in your CHANGELOG.

## Rules

- No obfuscated or minified source. No code that probes or tries to escape the sandbox.
- No fake system UI, no requests for passwords, codes or personal data.
- No unbounded memory or CPU use. A JS task over 250 ms disables your plugin.
- Plugins that break these rules are revoked, which removes them from every device.

Security issue in a plugin or the tooling? Use **Security → Report a vulnerability**, not a public issue.
