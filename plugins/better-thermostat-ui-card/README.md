# Better Thermostat UI Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [better-thermostat-ui-card](https://github.com/KartoffelToby/better-thermostat-ui-card) (AGPL-3.0). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).
>
> Like the original, this plugin is licensed under **AGPL-3.0** (the full text is in `LICENSE-ORIGINAL`), unlike
> the rest of this repository (MIT).

A native port of [better-thermostat-ui-card](https://github.com/KartoffelToby/better-thermostat-ui-card)
(KartoffelToby): the large climate card with a round setpoint dial and the mini card, both with the extra status of the
[Better Thermostat](https://github.com/KartoffelToby/better_thermostat) integration (window / door open, summer mode,
low battery, lost connection, degraded mode). They also work with any other `climate` entity. It reads the same
Lovelace config, so existing cards work as is for the options marked "yes".

| Card | Type |
| --- | --- |
| Large card with the dial | `custom:better-thermostat-normal-climate-card` (the older `custom:better-thermostat-ui-card` is accepted too) |
| Mini card | `custom:better-thermostat-mini-climate-card` |

```yaml
type: custom:better-thermostat-normal-climate-card
entity: climate.living_room
disable_buttons: false
colors:
  heat: deep-orange
  eco: light-green
```

The dial is drawn from `Path` primitives (a 270 degree track, the filled part, the current-temperature marker and the
handle). Dragging over or tapping the ring sets the temperature; the +/- buttons
(`disable_buttons: false`) step on the grid.

## Options

Shared by both cards:

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | See above |
| `entity` | required | yes | A `climate` entity |
| `name` | entity name | yes | |
| `colors` | | partly | Per mode or preset: `auto`, `cool`, `dry`, `fan_only`, `heat`, `heat_cool`, `eco`, `away`, `boost`, `sleep`, `comfort`, `activity`, `home` (also `off`). Home Assistant colour names (`deep-orange`) and `#rgb` / `#rrggbb` / `#rrggbbaa`; other CSS colours are ignored. Theme variables `--bt-color-*` don't exist in the app |
| `features` | | no | Home Assistant card features are not available to plugins; the mode and preset buttons are built in |
| `collapsible_controls` | `false` | yes | Mini card: hide the controls while the thermostat is off |
| `show_current_as_primary` | `false` | yes | Normal card: the current temperature is the big number |
| `show_secondary` | `true` | yes | Normal card: the small second temperature |
| `disable_buttons` | `true` | yes | Normal card: the +/- buttons (hidden by default, like the original) |
| `disable_slider` | `false` | yes | Normal card: the ring ignores taps |
| `disable_all_buttons` | `false` | yes | Hides the mode buttons; presets stay unless `disable_presets` |
| `disable_menu` | `false` | yes | Normal card: the more-info button |
| `prevent_interaction_on_scroll` | `false` | yes | Not needed: the app tells a ring drag from a page scroll natively |
| `disable_eco` | `false` | yes | Mini card: the eco button (`climate.set_preset_mode` with `eco`, else `better_thermostat.set_eco_mode`) |
| `disable_humidity` | `false` | yes | The humidity comes from `current_humidity`, or from `humidity_sensor` on a plain entity |
| `disable_presets` | `false` | yes | |
| `disable_battery_warning`, `disable_connection_lost_warning`, `disable_degraded_warning` | `false` | yes | |
| `low_battery_threshold` | `10` | yes | |
| `debug_battery`, `debug_connection`, `debug_degraded` | `false` | yes | Show the warning icons for testing |
| `window_sensor`, `humidity_sensor` | | yes | For entities that aren't Better Thermostat (no `call_for_heat` attribute) |
| `show_temperature_control` | `false` | yes | Mini card: a temperature control next to the mode buttons |
| `icon`, `icon_type` (`icon`, `none`) | | partly | `entity-picture` is not drawn |
| `layout`, `fill_container` | | no | Mushroom layout options; the card keeps one layout |
| `primary_info`, `secondary_info` | `name`, `state` | partly | `name`, `state`, `none`; `last-changed` / `last-updated` show the raw timestamp |
| `tap_action`, `hold_action`, `double_tap_action` | `toggle`, `more-info`, `none` | partly | Mini card: `more-info`, `toggle`, `call-service` / `perform-action`, `navigate`, `none`. `url` and `fire-dom-event` do nothing |
| Dragging the ring | | yes | Dragging over the ring moves the setpoint (`Pressable.onDragLocation`); taps set it too |
| Long press on a preset | | partly | A tap on the presets button opens the preset row (with one preset it applies it) |
| Languages | | partly | English and Hungarian (follows the app language) |
| Theme variables, card_mod | | no | Plugins don't take CSS |
| Visual editor | | no | The app has no card editor for plugins |

The temperature unit is guessed from the entity (a maximum of 50 or more reads as `°F`); Home Assistant's unit system
isn't readable (SDK gap). The warning icons open the climate entity's more-info, not the battery or error entity they
name (those are not readable for the card).

## Permissions

- The entities named in `entity`, `window_sensor`, `humidity_sensor` and the `entity` of the mini card's actions.
- `climate.set_temperature`, `climate.set_hvac_mode`, `climate.set_preset_mode`, `climate.toggle` (the mini card's
  default tap) and `better_thermostat.set_eco_mode`, all on the climate entity.
- The services named in the mini card's `tap_action`, `hold_action` and `double_tap_action`.

## Original license

The original project is licensed under the GNU AGPL v3 and so is this plugin; the license is in
[LICENSE-ORIGINAL](LICENSE-ORIGINAL). The code is an independent reimplementation based on the documented behaviour and
configuration only.
