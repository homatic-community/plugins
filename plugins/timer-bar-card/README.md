# Timer Bar Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [timer-bar-card](https://github.com/rianadon/timer-bar-card) (Apache-2.0). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [timer-bar-card](https://github.com/rianadon/timer-bar-card) (rianadon): progress bars with a live
countdown for Home Assistant timers and for anything else with a start, end or duration (switches, sprinklers,
washing machines, the sun...). It reads the same Lovelace config, so an existing `custom:timer-bar-card` works as is
for the options marked "yes". The card also works as a row in an `entities` card (`custom:timer-bar-card` or
`custom:timer-bar-entity-row`).

```yaml
type: custom:timer-bar-card
name: Timers
entities:
  - timer.alarm
  - entity: timer.alarm_two
    name: Alarm Two
    translations:
      idle: Gas, gas, gas!
modifications:
  - elapsed: 70%
    bar_foreground: red
```

The countdown ticks every second from the app's clock (`useNow`); the bar is a native `Progress`.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:timer-bar-card` |
| `entity`, `entities` | | yes | Entities are ids or objects whose keys override the card options for that row. At most 16 rows. `entity` is optional with `state: {fixed: ...}` |
| `active_state`, `pause_state`, `waiting_state` | `active`, `on`, `manual`, `program`, `once-program` / `paused` / `waiting` | yes | String or list; a configured list replaces the default |
| `state`, `state_attribute` | | yes | `state: {fixed: active\|paused\|waiting}` needs no entity |
| `guess_mode` | `false` | yes | Active while now is between start and end |
| `start_time`, `end_time`, `duration`, `remain_time` | attributes of that name (a `timer`: `finishes_at`, `duration`, `remaining`) | yes | `{attribute, units}`, `{entity, attribute?}`, `{fixed, units}`, `{state}`, `{script}` with `units` `duration`, `hours`, `minutes` or `seconds`; times are ISO timestamps or Unix seconds. `{script}` reads the length from the script's `last_action` attribute (the delay action's name ends with its duration) |
| `debug` | `false` | yes | A line with the computed state and times |
| `name` | entity name | partly | Text, or name parts (`text` and `entity`); other parts are dropped. With `entities` the card `name` is the title |
| `icon`, `active_icon`, `pause_icon`, `waiting_icon`, `idle_icon` | entity icon | yes | |
| `image` | | partly | Only files under `/local/` (host-loaded) |
| `state_color` | `false` | yes | |
| `text_width` | `auto` | partly | `0` hides the time; other widths set the time column in points (`em` = 14 pt) |
| `text_min_width` | `3.5em` | no | The column has a fixed width |
| `invert` | `false` | yes | |
| `bar_width` | `calc(70% - 7em)` | partly | Percentages of the card width; `calc()` and other values leave the bar the remaining space |
| `bar_height`, `bar_radius` | `8px` | yes | px or em, up to 32 pt (radius 24 pt) |
| `bar_foreground`, `bar_background` | primary colour | partly | `#rgb`, `#rrggbb`, `#rrggbbaa`, basic CSS colour names; gradients and `var()` are ignored. SDK gap: no gradient bar |
| `bar_direction` | | yes | `rtl` is drawn with the background colour over a foreground track, which looks the same |
| `bar_icon` | | no | No way to place an icon on the bar's moving end. SDK gap |
| `layout` | `normal` | yes | `hide_name`, `full_row` |
| `resolution` | `seconds` | partly | `minutes` is `hm`; `automatic` shows `hm` from one hour |
| `format` | `hms` | yes | Presets and `%` tokens (`%hms`, `%hm`, `%d` `%h` `%m` `%s`, `%D` `%H` `%M` `%S`, `%HH` `%MM` `%SS`, `%dur:`, `%ela:`, `%perc`) |
| `modifications` | | yes | `elapsed` / `remaining` as percentage or duration; all matches apply, the last wins |
| `translations` | | yes | Status text by status (`idle`, `paused`, `waiting`) or the entity's state |
| `compressed`, `filter`, `show_empty` | `false` | yes | `filter` shows non-idle timers, active first |
| `header_entity`, `header_secondary` | | partly | `last-changed`, `last-updated`, `entity-id`, `state` |
| `tap_action`, `hold_action`, `double_tap_action` | `more-info`, `none`, `none` | partly | `more-info`, `toggle`, `call-service` / `perform-action`, `navigate`, `none`; `url` and `fire-dom-event` do nothing. A failed call shows the app's error toast |
| `mushroom` | | partly | `color`, `primary_info`, `secondary_info` (`name`, `state`, `last-changed`, `last-updated`, `none`), `icon_type`, `icon_background`, `icon_color`, `layout: vertical`; no `fill_container` |
| `extend_paper_buttons_row` | | partly | `position` and buttons with `icon`, `name`, `entity`, `tap_action`; other Paper Buttons Row options are dropped |
| `sync_issues` | `warn` | no | The card uses the app's clock, which has no separate Home Assistant time. SDK gap |
| Visual editor | | no | The app has no card editor for plugins |
| Languages | | partly | English and Hungarian (follows the app language) |

## Permissions

- The entities named in `entity`, `entities`, `header_entity`, the `entity` of the time properties, the `script` of
  `duration` and the `entity_id` of actions.
- `switch.toggle`, `input_boolean.toggle`, `light.toggle` for the `toggle` action.
- The services named in `tap_action`, `hold_action`, `double_tap_action` (also per entity and for the extra buttons).

## Original license

The original project is Apache-2.0 licensed; its license is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
