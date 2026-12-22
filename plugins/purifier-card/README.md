# Purifier Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [purifier-card](https://github.com/denysdovhan/purifier-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [purifier-card](https://github.com/denysdovhan/purifier-card) (Denys Dovhan): an air purifier `fan`
with its state and preset mode, air quality, a speed slider, stats and a toolbar of shortcuts. It reads the same
Lovelace config, so an existing `custom:purifier-card` works as is for the options marked "yes".

```yaml
type: custom:purifier-card
entity: fan.purifier
aqi:
  entity_id: sensor.purifier_aqi
  unit: µg/m³
stats:
  - attribute: filter_life_remaining
    unit: '%'
    subtitle: Filter Remaining
shortcuts:
  - name: Silent
    icon: mdi:weather-night
    preset_mode: Silent
  - name: 50%
    icon: mdi:circle-slice-4
    percentage: 50
```

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:purifier-card` |
| `entity` | required | yes | A `fan` entity |
| `show_name`, `show_state`, `show_preset_mode`, `show_toolbar` | `true` | yes | State and preset mode share the line under the name |
| `compact_view` | `false` | yes | No icon; the air quality becomes a text line |
| `aqi.entity_id`, `aqi.attribute`, `aqi.unit` | the fan's `aqi` attribute | yes | |
| `stats` | | yes | `entity_id`, `attribute`, `unit`, `subtitle` and `value_template` (rendered by Home Assistant with `value`; one live subscription per template) |
| `shortcuts` | | yes | `name`, `icon`, `percentage` (`fan.set_percentage`), `preset_mode` (`fan.set_preset_mode`), or `service` with `service_data` / `target`. The one matching the fan's current percentage / preset mode is highlighted. A service shortcut without a target runs on the fan (the app only allows service calls with a readable target) |
| Round speed slider | | partly | A linear slider with the fan's `percentage_step`; the original draws a round slider around the fan icon. SDK gap: no circular slider |
| Fan animation | | no | The spinning icon needs an animation primitive. SDK gap |
| Power button | | yes | `fan.turn_on` / `fan.turn_off` |
| Languages | | partly | English and Hungarian (follows the app language), not the original's translations |
| Theming CSS variables, card-mod | | no | Plugins don't take CSS |
| Visual editor | | no | The app has no card editor for plugins |

## Permissions

- The entities named in `entity`, `aqi.entity_id`, `stats[].entity_id` and the `entity_id` of shortcuts
  (`service_data` / `target`).
- `fan.turn_on`, `fan.turn_off`, `fan.set_percentage`, `fan.set_preset_mode`.
- The services named in `shortcuts[].service` (never `homeassistant.*`, `notify.*`, `script.turn_on` and the other
  services the app always denies).
- Templates written in `stats[].value_template`.

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
