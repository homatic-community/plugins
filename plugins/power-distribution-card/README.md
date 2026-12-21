# Power Distribution Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [power-distribution-card](https://github.com/JonahKr/power-distribution-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [power-distribution-card](https://github.com/JonahKr/power-distribution-card) (JonahKr), card type
`custom:power-distribution-card`: producers and consumers (grid, solar, battery, home, ...) in two columns around a centre
panel of autarky / ratio bars, any other card, or nothing, with arrows showing the direction of each flow.

```yaml
type: custom:power-distribution-card
title: Power
animation: slide
entities:
  - entity: sensor.home_power
    preset: home
  - entity: sensor.solar_power
    preset: solar
  - entity: sensor.battery_power
    preset: battery
center:
  type: bars
  bars:
    - preset: autarky
    - preset: ratio
```

Items alternate between the left and the right column. Positive values are production, negative values consumption
(`invert_value` flips that).

## Permissions

- The entities named in `entities` (`entity`, `secondary_info_entity`, `battery_percentage_entity`, `grid_buy_entity`, `grid_sell_entity`), the bars' `entity` and action targets.
- `homeassistant.toggle` and the services named in `tap_action` / `double_tap_action`.
- No history: the card only shows current values (the centre `card` has its own permissions).

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `title` | | yes | |
| `animation` | `flash` | partly | `slide`: dashes moving along a short line (natively animated); `none`; `flash`: the arrows dim in turns once a second (a timer, not a smooth fade). SDK gap: no opacity animation |
| `entities` with `preset` (`battery`, `car_charger`, `consumer`, `grid`, `home`, `hydro`, `pool`, `producer`, `solar`, `wind`, `heating`, `placeholder`) | | yes | An empty entry (no entity, no preset) is a placeholder |
| `center` `type: none` | | yes | |
| `center` `type: bars` (`bars[]`: `preset` `autarky` / `ratio` / `""`, `entity`, `name`, `bar_color`, `bar_bg_color`, `invert_value`, `lower_bound`, `upper_bound`, `unit_of_measurement`, `tap_action`, `double_tap_action`) | | yes | Drawn as vertical bars; colours accept hex, `rgb()`, CSS names and theme variables |
| `center` `type: card` (`card`) | | yes | Rendered with `ChildCard`: a card type the app can draw natively or a plugin card; unknown types show nothing |
| Entity: `entity`, `preset`, `name`, `icon`, `attribute`, `unit_of_measurement`, `unit_of_display` (`W`, `kW`, `adaptive`), `decimals`, `display_abs`, `invert_value`, `invert_arrow`, `hide_arrows`, `threshold`, `color_threshold`, `arrow_color`, `icon_color`, `producer`, `consumer`, `calc_excluded` | | yes | Default decimals 2; `display_abs` defaults to true when a preset is used |
| Entity: `secondary_info_entity`, `secondary_info_attribute`, `secondary_info_decimals`, `secondary_info_replace_name` | | yes | |
| Entity: `battery_percentage_entity`, `grid_buy_entity`, `grid_sell_entity` | | yes | The battery icon follows the level; buy / sell are shown as a small `↓ buy ↑ sell` line |
| Entity: `tap_action`, `double_tap_action` | | yes | `more-info` by default; `url` is refused by the app and shows an error line |

Unavailable readings show `–`, a missing entity shows `<id> not found`, no entities show a setup message and a failed
action shows an error line.
