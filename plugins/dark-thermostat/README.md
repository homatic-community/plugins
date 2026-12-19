# Dark Thermostat

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [Thermostat Dark Card](https://github.com/ciotlosm/lovelace-thermostat-dark-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [Thermostat Dark Card](https://github.com/ciotlosm/lovelace-thermostat-dark-card) (Marius Ciotlos):
a round, Nest-style thermostat dial with a tick ring, setpoint chevrons, dual heat/cool setpoints, a power button and
a preset icon. It reads the same Lovelace config (`type: custom:thermostat-dark-card`), so an existing card works as
is for the options marked "yes".

```yaml
type: custom:thermostat-dark-card
entity: climate.living_room
skin: auto
ambient_temperature: sensor.living_room_external_temp
pending: 3
```

The dial is drawn from `Path` primitives (a dashed arc for the ticks, the same arc trimmed for the active part, a
short arc for each pointer) over a filled disc; the card is as wide as the dashboard column allows (160 to 300 pt).

## Interaction

| Gesture | Result |
| --- | --- |
| Tap the dial | Enter edit mode, the chevrons appear |
| Tap the up / down chevron | Raise / lower the setpoint to the next step (snapped to the step grid) |
| Tap the tick ring while editing | Set the temperature to that position (dual mode: moves the nearest handle) |
| Tap the Low / High labels (dual mode) | Choose which handle the chevrons move |
| Long press | Open the entity's more-info |

A change is sent `pending` seconds after the last one (3 by default), so a run of taps makes one
`climate.set_temperature` call; `pending: 0` sends each change at once. The dial leaves edit mode after
`edit_timeout` seconds (at least `pending` and 1). A change that is still waiting when the HVAC mode changes is
dropped. If Home Assistant rejects a change the dial returns to the real setpoint and says so.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:thermostat-dark-card` |
| `entity` | required | yes | A `climate` entity |
| `name`, `hide_name` | entity name | yes | `name: false` hides it. The name is hidden while editing to make room for the chevrons |
| `skin` | `auto` | yes | `auto` (state coloured disc on dark dashboards, neutral disc and coloured number on light ones, from the app's colour scheme), `dark`, `light`, `transparent`, `glassy`. An unknown value falls back to `auto` |
| `theme` | | no | A Home Assistant theme for one card: the app has no HA themes |
| `step` | from the entity | yes | Also sets the display precision (whole degrees for 1 or more, else one decimal) |
| `readonly` | `false` | yes | Disables the dial, chevrons and power button |
| `ambient_temperature` | | yes | Wins when it holds a number, else the climate's own reading |
| `status_entity` | | yes | Its state (with unit) replaces the action text above the temperature |
| `show_power_toggle` | `true` | yes | `climate.turn_on` / `climate.turn_off`; hidden for a device that can't be switched |
| `show_preset_indicator` | `true` | yes | |
| `show_current_as_primary` | `true` | yes | The setpoint takes the middle while editing |
| `pending`, `edit_timeout` | `3`, `pending` | yes | |
| `idle_zone` | `0` | yes | Minimum gap between the low and high targets in dual mode |
| `range_min`, `range_max` | from the entity | yes | |
| `colors` | | partly | `heating`, `cooling`, `idle`, `off`, `text` as `#rgb`, `#rrggbb` or `#rrggbbaa`. Colour names and CSS functions are ignored |
| `preset_icons` | | yes | Preset name to `eco`, `away`, `home`, `sleep`, `boost`, `comfort` or `activity` |
| `diameter`, `num_ticks`, `tick_degrees`, `show_ticks` | `400`, `150`, `300`, `true` | yes | `diameter` only changes the drawing's coordinate system, the card keeps its size |
| Dragging the ring | | yes | In edit mode, dragging over the ring moves the setpoint (`Pressable.onDragLocation`); taps on the ring set it too (the original ignores plain taps) |
| Pointer animation, glassy blur | | no | No animation or blur primitives. SDK gap |
| Languages | | partly | English and Hungarian (follows the app language), not the original's Chinese and Slovak |
| card_mod, theme variables | | no | Plugins don't take CSS |
| Visual editor | | no | The app has no card editor for plugins |

Home Assistant's rules are followed: `heat_cool` edits a range and every other mode a single target, an off device can
still be set, a device with no setpoint gets no chevrons, and with no current temperature the middle shows a warning
sign (the pointer and active arc are left out).

## Permissions

- The entities named in `entity`, `ambient_temperature` and `status_entity`.
- `climate.set_temperature`, `climate.turn_on`, `climate.turn_off`.

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
