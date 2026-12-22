# Fold Entity Row

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [fold-entity-row](https://github.com/thomasloven/lovelace-fold-entity-row) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [fold-entity-row](https://github.com/thomasloven/lovelace-fold-entity-row) (Thomas Lovén): a row
for an `entities` card that folds away other rows under a head row. It reads the same Lovelace config, so an
existing `custom:fold-entity-row` works as is (see the limits below). The fold's header, arrow, indent and open state are drawn by the plugin; the rows are real rows drawn by the app.

```yaml
type: entities
entities:
  - type: custom:fold-entity-row
    head: light.bed_light
    open: false
    padding: 24
    group_config:
      icon: mdi:desk-lamp
    entities:
      - light.bed_light
      - entity: sensor.temp
        name: Temperature
```

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:fold-entity-row` (declared as a row type) |
| `head` / `entity` | required | yes | An entity id, or a row config; drawn by the app as a real entities-card row (any row type) |
| `entities` (`items`, legacy) | required unless the head is a group | yes | Entity ids or row configs, each drawn by the app as a real row (`ChildCard as="row"`: entity rows, `section`, `divider`, `button`, `call-service`, `weblink`, `custom:...`); at most 40 rows |
| `open` | `false` | yes | Start unfolded |
| `padding` | `24` | yes | Left indent of the rows (points) |
| `group_config` | `{}` | partly | Options applied to every row. The app draws rows from the config as written and can't merge options into them, so with a `group_config` the plugin draws the rows itself as basic entity rows (name, icon, state, switch, `secondary_info` `entity-id` / `last-changed` / `last-updated`, `tap_action`); other row types still go to the app. SDK gap: `ChildCard` has no override options |
| `state_color` | row default | partly | Same: handled in the plugin-drawn rows (accent icon when active) |
| `clickable` | automatic | yes | The head folds when tapped: automatic for a head with neither `entity` nor `tap_action` (e.g. a section) |
| `tap_action: { action: fire-dom-event, fold_row: true }` on the head or a row | | yes | Folds the fold. The app can't run it, so rows (and a head) with such an action are drawn by the plugin as basic rows |
| `mute` | `false` | yes | Accepted; only silenced a console warning in the original |
| Head is a group, no `entities`: fold filled with the group's members | | no | The members aren't named in the config, so the app doesn't let the card read them (SDK gap: no group/related entities permission); the card says so |
| Nested `custom:fold-entity-row` rows | | yes | Drawn by the app (which runs this plugin again for them); up to three levels when the plugin draws the rows itself |
| Fold/unfold animation | | no | Plugins can't animate; the rows appear and disappear |
| Rows from `custom:auto-entities` wrapping the fold (`card:` option) | | no | auto-entities isn't a plugin here; an `entities` list works |
| `card-mod` `style` | | no | The app has no CSS |

## Permissions

- The entities named at `head`, `entity`, `entities[]` and `items[]` (with their `entity`) and in nested folds, read.
- `light.toggle`, `switch.toggle`, `input_boolean.toggle`, `fan.toggle` for the switches in the rows.
- Services named in the `tap_action` of the head and the top-level rows (`servicesFromConfig`).

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
