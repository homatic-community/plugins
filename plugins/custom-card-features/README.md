# Custom Card Features

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [custom-card-features](https://github.com/Nerwyn/custom-card-features) (Apache-2.0). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [custom-card-features](https://github.com/Nerwyn/custom-card-features) (Nerwyn): configurable
buttons, dropdowns, inputs, selectors, sliders, spinboxes and toggles under a tile card (`featureTypes`), or in a
`custom:custom-features-card`. It reads the same config, so an existing `type: custom:service-call` feature works
as is for the options marked "yes".

```yaml
type: tile
entity: light.ceiling
features:
  - type: custom:service-call
    entries:
      - type: button
        icon: mdi:lightbulb
        label: "On"
        tap_action:
          action: perform-action
          perform_action: light.turn_on
          target:
            entity_id: light.ceiling
      - type: slider
        entity_id: light.ceiling
        value_attribute: brightness
        label: "{{ value }}%"
        tap_action:
          action: perform-action
          perform_action: light.turn_on
          target:
            entity_id: light.ceiling
          data:
            brightness_pct: "{{ value | float }}"
```

## Types

| Type | Supported | Notes |
| --- | --- | --- |
| `custom:service-call` (tile feature) | yes | A row of `entries`; the legacy `buttons` list works too |
| `custom:custom-features-card` | partly | `features` (rows of entries) and `feature_height`; `styles` and `transparent` are not supported (the card frame belongs to the app) |

## Templates

Templates are filled in two ways. Anything that only needs the feature's own variables is rendered **inside the
plugin** by a small evaluator: `value`, `unit`, `checked`, `option`, `hold_secs`, `stateObj`, the filters `float`,
`int`, `round`, `abs`, `string`, `upper`, `lower`, `title`, `capitalize`, `trim`, `default`, `replace`, `length`,
`join`, `bool`, the functions `iif`, `int`, `float`, `round`, `abs`, `min`, `max`, `string`, `number_translated`,
`is_number`, the operators `+ - * / // % ~ == != < > <= >= and or not in is defined`, `a if c else b` and
`{% if %}`/`{% elif %}`/`{% else %}` blocks. Fields that need Home Assistant (`states()`, `state_attr()`, `now()`,
loops...) are rendered by Home Assistant itself (`useTemplate`, live): `entity_id`, `value_attribute`, `value_template`,
`unit_of_measurement`, `icon`, `label`, `range`, `step`, `option_type`, `options_template`, `option_entity`,
`feature_height`. At most 8 such live templates work per card; more show the unrendered text.

**Action `data`, `target` and `perform_action` are only rendered by the local evaluator**: there is no one-shot
template call in the SDK, and a template that needs `states()` in an action is skipped (SDK gap). The
`perform_action` must be written out: the app only grants services named literally in the config, so
`light.turn_{{ ... }}` is refused.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `entries[].type` | `button` | partly | `button`, `dropdown`, `input`, `selector`, `slider`, `spinbox`, `toggle`; a template in `type` is not rendered |
| `entity_id`, `value_attribute` | state | yes | `brightness` is 0-100; `media_position` and `elapsed` (timers) tick once a second; templates allowed |
| `value_template` | | yes | Only without an `entity_id`, like the original |
| `value_from_hass_delay` | 1000 | yes | |
| `icon`, `label`, `unit_of_measurement` | | yes | Templates allowed; the unit defaults to the entity's |
| `styles` (row, card, entry) | | no | CSS can't be applied; plugins have no CSS. SDK gap: styling beyond the primitives' props |
| `haptics` | `false` | no | No haptic feedback API. SDK gap |
| `tap_action`, `double_tap_action`, `hold_action` | | yes | `more-info`, `toggle`, `perform-action` / `call-service`, `navigate`, `none`. `toggle` works for light, switch, fan, input_boolean, cover, media_player, humidifier (their `toggle` service), and presses scenes and buttons |
| `url`, `assist`, `fire-dom-event`, `eval` actions | | no | Opening links and running scripts are never allowed in the app; no assist or DOM events |
| `hold_action: repeat` | | partly | Fires the tap action once on a long press; there is no press-and-hold repeat. SDK gap: press-down / release events on `Pressable` |
| `hold_time`, `repeat_delay`, `double_tap_window` | 500, 100, 200 | no | The system's gesture timings are used |
| `momentary_start_action`, `momentary_repeat_action`, `momentary_end_action` | | no | Needs press-down and release events. SDK gap |
| `confirmation` | | yes | Shown by the app |
| Button `thumb` | `default` | partly | `default`, `tile-icon`, `md3-elevated`: tinted; `transparent`, `md3-text`: none; `md3-outlined`: border; `md3-filled`, `md3-tonal`, `md3-fab-*`: stronger tints. Real Material shapes and shadows are not drawn |
| Button `toggle_styles` | `false` | yes | Highlights the button while the entity is active |
| Slider `range`, `step` | 0-100, 1 | yes | Default step by range like the original |
| Slider `ticks`, `thumb` | | no | The slider is a knob-less fill bar as thick as `feature_height` (42 pt) with the icon and label on top; no tick marks or thumb styles. SDK gap: slider tick marks and thumb styles |
| Spinbox `range`, `step`, `debounce_time` | -32768..32767, 1, 1000 | yes | `debounceTime` also accepted |
| Spinbox `increment` / `decrement` | | yes | Own icon and tap / hold / double tap actions turn the side into a button (`hold_action: repeat` doesn't repeat) |
| Input `thumb` | `text` | partly | `text`, `number` (keyboard + range + step checks), `date`, `time`, `datetime-local` (native pickers). `password` is shown as plain text; `week`, `month`, `color` are drawn as text. SDK gap: other input kinds |
| Input `range`, `step` | | yes | Number range and step, text length, date / time bounds; an invalid value is flagged and not sent |
| Dropdown / selector `options[]` | | yes | `option`, `label`, `icon`, `tap_action`, `hold_action`, `double_tap_action` (selector); a dropdown runs the tap action. At most 50 options in a dropdown. Labels of options only use the local evaluator |
| `option_type`: `attribute`, `option_entity`, `option_attribute` | `default` | yes | The original's autofilled actions work for `select`, `input_select`, `climate` (hvac / preset / fan modes), `media_player` sources and `fan` presets |
| `option_type: template`, `options_template` | | yes | A comma list or a YAML list of strings or simple maps |
| `option_template` | | yes | Merged into every generated option; `{{ option }}` works |
| Toggle `checked_icon`, `unchecked_icon` | | yes | Shown instead of `icon` |
| Toggle `checked_values`, `check_numeric`, `allow_list` | | yes | As the original |
| Toggle `thumb`, `swipe_only`, `full_swipe` | | no | One native switch; no swipe-to-unlock. SDK gap |
| `transparent` (card) | | no | The card background belongs to the app |

## Entities and services from the config

Entities are readable when named at `entity` (the tile), `entries[].entity_id`, `option_entity`, `options[].entity_id`,
`option_template.entity_id`, and in the `target.entity_id` / `data.entity_id` of any action of an entry, of its
options, `increment`, `decrement` and `option_template` (and the same under `features[]` for the card). Services
named in `perform_action` (or the old `service`) of those actions are allowed, within what the app never grants from a
config. Locks, alarms and garage / gate / door covers are sensitive domains, which the manifest doesn't request.

## Permissions

- Entities named in the config at the keys above.
- Services: the `toggle` service of light, switch, fan, input_boolean, cover, media_player and humidifier,
  `scene.turn_on`, `button.press`, `input_button.press` (for `toggle` actions), and for the original's autofilled
  options `select.select_option`, `input_select.select_option`, `climate.set_hvac_mode` / `set_preset_mode` /
  `set_fan_mode`, `media_player.select_source`, `fan.set_preset_mode`.
- Services named literally in the config at the keys above.
- Templates written in the config (`templates`).

## Original license

The original project is Apache-2.0 licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is
a reimplementation and contains none of its code.
