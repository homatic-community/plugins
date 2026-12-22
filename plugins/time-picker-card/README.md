# Time Picker Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [time-picker-card](https://github.com/GeorgeSG/lovelace-time-picker-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [time-picker-card](https://github.com/GeorgeSG/lovelace-time-picker-card) (Georgi Gardev): set a
`time` or `input_datetime` entity with hour, minute and (optional) second spinners and an AM/PM picker. It reads the
same Lovelace config, so an existing `custom:time-picker-card` works as is for the options marked "yes".

```yaml
type: custom:time-picker-card
entity: input_datetime.alarm_time
hour_mode: 12
hide:
  name: true
```

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:time-picker-card` |
| `entity` | required | yes | A `time` entity (`time.set_value`) or an `input_datetime` with `has_time: true` (`input_datetime.set_datetime`; a date in the state is kept as it is) |
| `name` | entity name | partly | A string, or structured parts: `text`, `entity`, `area`, `floor` (from the entity's area); `device` parts are dropped (no device registry in the SDK) |
| `link_values` | `false` | yes | Minute overflow changes the hour |
| `hour_mode` | `24` | yes | `12` adds the AM/PM picker; hours wrap inside the current period |
| `hour_step`, `minute_step`, `second_step` | `1`, `5`, `5` | yes | |
| `delay` | `0` | yes | ms to wait after the last press before calling the service; the spinners show the new value at once |
| `layout.hour_mode` | `double` | yes | `single`: one AM/PM button that switches the period |
| `layout.align_controls` | `center` | yes | `left`, `center`, `right` |
| `layout.name` | `header` | yes | `inside` puts the name (and icon) next to the controls |
| `layout.embedded` | `false` | partly | No padding and no name header; the card frame and shadow belong to the app |
| `layout.thin` | `false` | yes | Smaller paddings |
| `hide.name`, `hide.icon` | `false` | yes | The icon only shows with `layout.name: inside`, like the original |
| `hide.seconds` | `true` | yes | `false` shows the seconds spinner |
| `tap_action`, `double_tap_action`, `hold_action` | `more-info` | yes | On the name: `more-info`, `toggle`, `perform-action` / `call-service`, `navigate`, `none`; `url` is never allowed in the app |
| Theme variables (`time-picker-*`) | | no | Plugins don't read Lovelace themes; colours follow the app's theme. SDK gap: theme variables |
| Visual editor | | no | The app has no card editor for plugins |

## Permissions

- The entity named in `entity` (and targets named in the actions).
- `input_datetime.set_datetime` and `time.set_value`.
- Services named in the `perform_action` / `service` of the three actions (`servicesFromConfig`).

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
