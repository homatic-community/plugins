# Mini Climate Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [mini-climate-card](https://github.com/artem-sedykh/mini-climate-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [mini-climate-card](https://github.com/artem-sedykh/mini-climate-card) (Artem Sedykh): a compact
climate (or fan) card with the current and target temperature, HVAC and fan mode dropdowns, indicators, buttons and a
secondary info line. It reads the same Lovelace config (`type: custom:mini-climate`), so an existing card works as is
for the options marked "yes".

```yaml
type: custom:mini-climate
entity: climate.my_ac
name: Air conditioner
secondary_info: hvac-action
temperature:
  source:
    entity: sensor.living_room_temperature
  tap_action: more-info
indicators:
  humidity:
    icon: mdi:water
    unit: '%'
    round: 1
    source:
      entity: sensor.humidity
buttons:
  power:
    icon: mdi:power-plug
    state:
      entity: switch.ac_power
```

## JavaScript functions are not supported

The original lets many options be written as JavaScript (`hide: "(state) => ..."`, `change_action`, `mapper`,
`style`, `active`, `disabled`, `toggle_action`, `source.__filter`, `icon.template`, `unit` templates, ...). A plugin
can't run code taken from a config, so **every function option is a "no"**. Where the original needs a function to do
anything, the card falls back to what the function almost always was: the standard climate service for the control
(see the table). A string or boolean in place of the function (`hide: true`, `icon: mdi:fan`) works.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:mini-climate` |
| `entity` | required | partly | `climate` fully. A `fan` entity shows name, icon, state colour, secondary info, indicators and buttons; it has no temperatures or modes |
| `name` | friendly name | yes | |
| `group` | `false` | no | The card's frame belongs to the app |
| `icon` (string) | entity icon | yes | Default from `entityIcon`; tinted while the unit is on |
| `icon: { template, style }` | | no | Functions |
| `hide_icon` (boolean) | `false` | yes | The function form is not supported |
| `swap_temperatures` | `false` | yes | |
| `hide_current_temperature` (boolean) | `false` | yes | The function form is not supported |
| `scale` | `1` | partly | Scales icons and temperatures (up to 2); the other text keeps the app's Dynamic Type size |
| `tap_action` | `more-info` | partly | On the icon and name: `more-info`, `toggle`, `call-service` / `perform-action`, `navigate`, `none`. `fire-dom-event` and `url` don't exist in the app and do nothing |
| `toggle.icon`, `toggle.default` | `mdi:dots-horizontal`, `false` | yes | The button that opens the bottom row |
| `toggle.hide` (boolean) | `false` | yes | With a hidden toggle the bottom row is shown only when `toggle.default` is `true`. The function form is not supported |
| `secondary_info` | `fan-mode` | yes | A string, or `{type, icon, hide, source}`. Types `fan-mode`, `hvac-mode`, `hvac-action`, `last-changed`, `last-updated`, `fan-mode-dropdown`, `hvac-mode-dropdown`. `hvac-action` takes `source` names and icons. The `hide` function is not supported |
| `temperature.unit`, `round`, `fixed` | `°C`, round `1` | yes | `fixed` wins over `round` |
| `temperature.source.entity`, `source.attribute` | `current_temperature` | yes | |
| `temperature.tap_action`, `target_temperature.tap_action` | `none` | yes | `more-info` opens the source entity when `source.entity` is set, else the climate entity |
| `target_temperature.icons.up`, `icons.down` | `mdi:chevron-up/down` | yes | |
| `target_temperature.unit`, `min`, `max`, `step` | from the entity | yes | |
| `target_temperature.source` | `temperature` | yes | A `number` or `input_number` source is written with `number.set_value` / `input_number.set_value`; others with `climate.set_temperature` on the climate entity |
| `target_temperature.change_action` | | no | Function. The card calls `climate.set_temperature` |
| `hvac_mode.hide` (boolean), `hvac_mode.state.entity/attribute` | | yes | A menu of `hvac_modes`; selecting calls `climate.set_hvac_mode` |
| `hvac_mode.source.<mode>` | Home Assistant names | yes | A name, or `{name, icon, order, hide}` |
| `hvac_mode.style`, `active`, `change_action`, `state.mapper`, `source.__filter` | | no | Functions |
| `fan_mode.icon` (string), `order`, `location`, `hide` (boolean), `state.entity/attribute` | | yes | `location: main` puts the menu in the top row; selecting calls `climate.set_fan_mode` |
| `fan_mode.source.<mode>` | Home Assistant names | yes | A name, or `{name, icon, order, hide}` |
| `fan_mode.style`, `disabled`, `active`, `change_action`, `state.mapper`, `source.__filter`, `icon.template` | | no | Functions (`disabled: true` as a boolean works) |
| `indicators.<name>.icon` (string), `unit`, `round`, `fixed`, `hide` (boolean) | | yes | |
| `indicators.<name>.source.entity`, `source.attribute` | the climate entity's state | yes | |
| `indicators.<name>.tap_action` | `none` | yes | |
| `indicators.<name>.source.mapper`, `icon.template`, `icon.style`, `value.style`, `unit` template, `hide` function | | no | Functions |
| `buttons.<name>.icon` (string), `order`, `location`, `type`, `state.entity`, `state.attribute`, `hide` / `disabled` (boolean) | | yes | A `button` toggles its `state.entity` (`switch`, `input_boolean`, `light`, `fan`), lit while `on` |
| `buttons.<name>` dropdown (`source`) | | partly | Needs a `change_action` function in the original. Here the menu works when `state.attribute` is `fan_mode`, `swing_mode`, `swing_horizontal_mode` or `preset_mode` (the climate's own service); other attributes show the value but can't be changed |
| `buttons.<name>.toggle_action`, `change_action`, `active`, `style`, `state.mapper`, `source.__filter`, `icon.template` | | no | Functions; custom MQTT or script calls need a function in the original. SDK gap: none, plugins can't evaluate config code |
| Theme variables, `ha-card` variables | | no | Plugins don't take CSS |
| Visual editor | | no | The app has no card editor for plugins |
| Languages | | partly | English and Hungarian (follows the app language). Mode and action names come from the plugin, not Home Assistant's translations |

The `fan_mode` and `hvac_mode` items follow the entity's `fan_modes` / `hvac_modes`; `source` entries for modes the
entity doesn't offer are ignored.

## Permissions

- The entities named in `entity`, `temperature.source.entity`, `target_temperature.source.entity`,
  `hvac_mode.state.entity`, `fan_mode.state.entity`, `indicators.*.source.entity`, `buttons.*.state.entity` and the
  entities of the `tap_action`s.
- `climate.set_temperature`, `set_hvac_mode`, `set_fan_mode`, `set_swing_mode`, `set_swing_horizontal_mode`,
  `set_preset_mode`; `input_number.set_value` and `number.set_value` (a number entity as the target);
  `switch.toggle`, `input_boolean.toggle`, `light.toggle`, `fan.toggle` (button type buttons).
- The services named in a `tap_action` (card, temperatures, indicators).

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
