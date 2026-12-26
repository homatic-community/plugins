# Config Template Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [config-template-card](https://github.com/iantrich/config-template-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [config-template-card](https://github.com/iantrich/config-template-card) (Ian Richardson): write
JavaScript templates `${…}` into any string of a card's (or an entities row's) config; the plugin fills them from
entity states and your variables, and the app draws the resulting card natively. It reads the same Lovelace config
(`type: custom:config-template-card`).

```yaml
type: custom:config-template-card
variables:
  LIGHT_STATE: states['light.bed_light'].state
  GARAGE_STATE: states['cover.garage_door'].state
entities:              # what the templates read (only these are visible to them)
  - light.bed_light
  - cover.garage_door
card:
  type: "${LIGHT_STATE === 'on' ? 'glance' : 'entities'}"
  entities:
    - entity: cover.garage_door
      name: "${GARAGE_STATE === 'open' ? 'Close the garage!' : 'Garage'}"
```

- `card` (a card) or `row` (inside an `entities` card). `element` (picture-elements, badges) isn't supported yet.
- `variables`: a list (`vars[0]`, `vars[1]`…) or a map (`vars.NAME` or just `NAME`), evaluated in order, so later
  ones can use earlier ones. Values can be functions (`temp => …`).
- `staticVariables`: like `variables`, evaluated once per config (`svars`, or by name; a variable with the same
  name wins).
- Templates: a value that is a single `${…}` keeps its type (number, list, object); text with templates joins them;
  several statements return the last value (`${ const l = []; l.push(…); l; }`). In templates: `states`, `hass`
  (`hass.states`, `hass.formatEntityState`, `hass.formatEntityAttributeValue`, `hass.formatEntityAttributeName`),
  `vars`, `svars`, `config` (this card's config), `output` (the child config so far), `window.innerWidth/Height`,
  `user`, and `Math`, `Number`, `String`, `Object`, `Array`, `JSON`, `Date`, `Intl`.
- A value starting with `$! ` is passed on as text without the prefix. A failing single template becomes `null`, a
  failing part of a text `<error>`.

How it differs from the original, on purpose:

- Templates run in the plugin's sandboxed interpreter, not `eval`: arrow functions, `const`/`let`, `if`, `for…of`,
  spread, optional chaining and template strings work; `function`, `class`, loops other than `for…of`, regular
  expressions, `this`, `hass.callWS`/`callService` and browser APIs don't. `await` is accepted and does nothing.
- `states` holds only the entities the card may read: those listed in `entities` and the ones written literally as
  `entity`/`entities` of the child card. Wildcards and `Object.keys(states)` see only those.
- The app refuses templates inside actions (`tap_action`, `perform_action`, `service`, `data`, `target`…) and
  results that name an entity the card can't read; those values stay as written or are dropped.
- Dashboard- and view-wide `config_template_card_vars` aren't read (plugins only see their own card config).
- The card re-renders on every change of a readable entity and once a minute (for `new Date()`), not only for the
  `entities` list.

## Permissions

- Entities listed in `entities` and the entity ids written in the child card (`entity`, `entities`, nested `cards`).
  Sensitive entities (locks, alarm panels, cameras, people, trackers, garage/gate/door covers, sirens, calendars)
  are readable too, but only the ones you name, so templates can use any card's entities; the app lists them by
  name before install. The child card itself is drawn by the app either way: this only decides what `states`
  holds for the templates.
- No services: the child card is the app's own card and acts with its usual rules.
