# Template Entity Row

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [template-entity-row](https://github.com/thomasloven/lovelace-template-entity-row) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [template-entity-row](https://github.com/thomasloven/lovelace-template-entity-row) by Thomas
Lovén: an `entities` card row whose icon, name, state, secondary text, colour and actions come from Home Assistant
templates. It reads the same config, so existing rows work as they are.

```yaml
type: entities
entities:
  - type: custom:template-entity-row
    icon: mdi:lamp
    name: "The light is {{ states('light.bed_light') }} but nobody's"
    state: "{% if is_state('input_boolean.car_home', 'on') %} home {% else %} away {% endif %}"
    secondary: "It's {{ states('sensor.time') }}"
    active: "{{ is_state('light.bed_light', 'off') }}"
  - type: custom:template-entity-row
    icon: mdi:car
    name: Hi there
    condition: "{{ is_state('input_boolean.car_home', 'on') }}"
```

Home Assistant renders the templates (live, like the original). The plugin never sees or writes template text:
it asks the app to render the template **at a key of this row's config**, so a template can only show what you
wrote into it.

## Options

Every option accepts a template. Each templated option is one live subscription; the app allows 8 per row, so a
row with more than 8 templated options shows the extra ones as "Template error".

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `entity` | – | yes | Name, icon, state and picture default to the entity's; enables actions and `toggle`. A **templated** entity id renders, but the row can only read entities written literally in the config (the app grants access from the config, not from template results). |
| `name` | entity name | yes | |
| `icon` | entity icon | yes | |
| `state` | entity state (with unit) | yes | |
| `secondary` | – | yes | |
| `image` | entity picture | partly | `/local/…` paths and the entity's own picture. Other URLs: no (plugins can't load arbitrary URLs). |
| `active` | entity is on | yes | `true` / `false` force the icon's active look. |
| `color` | active colour | partly | Hex, `rgb()`/`rgba()` and common CSS colour names. `var(--…)` CSS variables: no (no browser CSS in the app). |
| `condition` | – | yes | Set but not `true`: the row is hidden. |
| `toggle` | `false` | yes | A switch on the entity (`homeassistant.toggle`). |
| `tap_action` | `more-info` with an entity, else none | yes | YAML, or a template that renders an action dict (JSON or Python format). |
| `hold_action` | none | yes | Same. |
| `double_tap_action` | none | yes | Same. |
| `action.confirmation` | – | yes | The app's confirmation dialog. |
| `url` action | – | no | Plugins can't open URLs. |
| Template variable `config` | – | yes | The row's config. |
| Template variable `user` | – | no | The app doesn't share the user's name with plugins. |
| Template variables `browser`, `hash` | – | no | browser_mod device id and URL hash don't exist in the app. |
| `_(key)` localisation in templates | – | no | The original expands it in the browser from the frontend's translations; the SDK has no localisation lookup yet (`useLocalization` is planned). |

A `perform-action` (or `call-service`) in a **templated** action is only allowed when the same service is also
written literally at `tap_action.perform_action` (or `hold_action…`/`double_tap_action…`): the app grants services
from the config, never from template results.

## Permissions

- **Entities:** the `entity` of the row and the `entity` of its actions (read).
- **Services:** `homeassistant.toggle` for `toggle` and toggle actions; services named at
  `tap_action`/`hold_action`/`double_tap_action` `.perform_action`/`.service` (never `homeassistant.*`,
  `notify.*`, scripts, locks or alarms from the config).
- **Templates:** renders the templates in this row's config.

## Credits

Based on the design and config format of
[template-entity-row](https://github.com/thomasloven/lovelace-template-entity-row) (MIT, © 2019 Thomas Lovén; see
`LICENSE-ORIGINAL`). The code is a reimplementation.
