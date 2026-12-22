# Vacuum Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [vacuum-card](https://github.com/denysdovhan/vacuum-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [vacuum-card](https://github.com/denysdovhan/vacuum-card) (Denys Dovhan): a robot vacuum with its
status, battery, per-state stats, a toolbar and shortcuts. It reads the same Lovelace config, so an existing
`custom:vacuum-card` works as is for the options marked "yes".

```yaml
type: custom:vacuum-card
entity: vacuum.vacuum_cleaner
battery_entity: sensor.vacuum_battery
stats:
  default:
    - attribute: filter_left
      unit: hours
      subtitle: Filter
  cleaning:
    - entity_id: sensor.vacuum_main_brush_left
      value_template: '{{ (value | float(0) / 3600) | round(1) }}'
      subtitle: Main brush
      unit: hours
shortcuts:
  - name: Clean kitchen
    service: script.clean_kitchen
    icon: mdi:silverware-fork-knife
```

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:vacuum-card` |
| `entity` | required | yes | A `vacuum` entity |
| `battery_entity` | vacuum `battery_level` | yes | Battery level and icon (charging while docked) |
| `map` | | no | A camera is a sensitive domain; the card is not about cameras, so the manifest does not request it |
| `map_refresh` | `5` | no | Needs `map` |
| `image` | built-in robot icon | partly | Only files under `/local/` (host-loaded `Image`); other URLs and `/hacsfiles/` paths are ignored. The cleaning and docking animations are not drawn (SDK gap: no animation primitive) |
| `show_name`, `show_status`, `show_toolbar` | `true` | yes | The status is the vacuum's `status` attribute when it has one, else the translated state |
| `compact_view` | `false` | yes | No image |
| `stats` | cleaned area and time while cleaning | yes | Per vacuum state (`cleaning`, `docked`, `paused`, `idle`, `returning`, `error`) with a `default` fallback, up to four per state. `entity_id`, `attribute`, `unit`, `subtitle` and `value_template` (rendered by Home Assistant with `value`; one live subscription per template) |
| `actions` | | yes | `start`, `pause`, `resume`, `stop`, `locate`, `return_to_base`: a `service` with `service_data` / `target`. An `entity_id` in `service_data` becomes the call's target |
| `shortcuts` | | yes | `name`, `icon`, `service`, `service_data`, `target`. A shortcut without an entity target runs on the vacuum itself (the app only allows service calls with a readable target; scripts ignore it) |
| Fan speed menu | | yes | A menu of `fan_speed_list` (`vacuum.set_fan_speed`) when the vacuum has one |
| Languages | | partly | English and Hungarian (follows the app language), not the original's 30 |
| Theming CSS variables, card-mod | | no | Plugins don't take CSS |
| Visual editor | | no | The app has no card editor for plugins |

## Permissions

- The entities named in `entity`, `battery_entity`, `stats.<state>[].entity_id` and the `entity_id` of `actions` and
  `shortcuts` (`service_data` / `target`).
- `vacuum.start`, `vacuum.pause`, `vacuum.stop`, `vacuum.locate`, `vacuum.return_to_base`, `vacuum.set_fan_speed`.
- The services named in `actions.*.service` and `shortcuts[].service` (never `homeassistant.*`, `notify.*`,
  `script.turn_on` and the other services the app always denies).
- Templates written in `stats` (`value_template`).

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
