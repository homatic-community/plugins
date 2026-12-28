# Bar Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [bar-card](https://github.com/custom-cards/bar-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [bar-card](https://github.com/custom-cards/bar-card) (custom-cards): one or more bars showing a sensor value
between a minimum and maximum, with severity colours, a target marker and flexible element positions. It reads the same
Lovelace config (`type: custom:bar-card`).

```yaml
type: custom:bar-card
title: Battery
entity: sensor.phone_battery
severity:
  - { from: 0, to: 25, color: red }
  - { from: 26, to: 50, color: orange }
  - { from: 51, to: 100, color: green }
target: 80
positions:
  icon: inside
  name: inside
  value: inside
  indicator: outside
```

```yaml
type: custom:bar-card
entities:
  - sensor.a
  - entity: sensor.b
    max: sensor.b_limit
columns: 2
direction: up
height: 160px
```

## Permissions

- Entities named in the config: `entity`, the `entities` items, and entities used as `min` / `max`.
- Services named in `tap_action` (`perform_action` / `service`), if you configure one.
- No history, no storage.

## Options

| Option | Supported | Notes |
| --- | --- | --- |
| `entity`, `entities` (strings or objects with their own options) | yes | Per-entity options override the card's; arrays (`severity`) are concatenated like the original |
| `title`, `name`, `icon`, `attribute`, `unit_of_measurement`, `decimal` | yes | |
| `min`, `max` (number or entity) | yes | A degenerate range is widened like the original |
| `limit_value`, `complementary`, `target` | yes | The target is a marker and a lighter band between the value and the target |
| `color` | yes | Hex, `rgb()`, a few CSS names and the theme variables (`var(--primary-color)` and similar) |
| `severity` (`from`, `to`, `color`, `icon`, `hide`, `text`) | yes | `text` matches non-numeric states |
| `direction` (`right`, `up`), `height`, `width` | yes | `px`, `%` and `rem` lengths. Vertical bars are as wide as their column |
| `columns`, `stack: horizontal` | yes | |
| `positions` (`icon`, `indicator`, `name`, `minmax`, `value`: `inside`, `outside`, `off`) | yes | The indicator shows an up or down arrow for two seconds after the value changes |
| `tap_action` | yes | Default is none, like the original. `more-info`, `navigate`, `perform-action`/`call-service` work; `url` and `toggle` are not available |
| `animation` | no | Bar animation isn't available |
| `entity_config`, `entity_row`, `style` (card-mod), theme variables | no | `entity_row` has no meaning in the app |

A missing entity shows a warning in place of its bar.
