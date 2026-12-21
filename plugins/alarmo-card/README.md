# Alarmo Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [alarmo-card](https://github.com/nielsfaber/alarmo-card) (Apache-2.0). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [alarmo-card](https://github.com/nielsfaber/alarmo-card) (Niels Faber) for the
[Alarmo](https://github.com/nielsfaber/alarmo) alarm integration: arm and disarm with a code, a countdown for the
exit / entry delay, diagnostics messages, ready indicators and arming options. It reads the same Lovelace config, so an
existing `custom:alarmo-card` works as is.

```yaml
type: custom:alarmo-card
entity: alarm_control_panel.alarmo
states:
  armed_away:
    button_label: Turn on
    state_label: Enabled
  armed_home:
    hide: true
```

All settings that Alarmo knows (arm modes, code format, which actions need a code, delays) are read from the
integration, like in the original.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:alarmo-card` |
| `entity` | required | yes | An Alarmo `alarm_control_panel` entity |
| `name` | entity name | yes | |
| `keep_keypad_visible` | `false` | yes | Show the code field and keypad even when no code is required |
| `button_scale_actions` | `1.0` | yes | 1.0 to 2.5 |
| `button_scale_keypad` | `1.0` | yes | 1.0 to 2.5 |
| `hide_keypad` | `false` | yes | Only the code field (secure number field) stays |
| `use_code_dialog` | `false` | yes | The code is asked in a sheet after tapping an action; `hide_keypad`, `keep_keypad_visible` and `button_scale_keypad` don't apply to the inline card then |
| `show_messages` | `true` | yes | Open sensors that block arming, and the sensors behind a trigger |
| `show_ready_indicator` | `true` | yes | A green or red dot on the arm buttons (`alarmo/ready_to_arm_modes`) |
| `show_bypassed_sensors` | `true` | yes | |
| `states.<state>.hide` | `false` | yes | `disarmed` hides the disarm button |
| `states.<state>.button_label`, `button_icon`, `state_label`, `button_order` | | yes | |
| `states.<state>.color` | HA colours | partly | `#rgb`, `#rrggbb`, `#rrggbbaa` or an app colour token (`error`, `success`...); CSS colour names are ignored |
| Arming options (skip delay, bypass open sensors) | | yes | The menu icon while disarmed; sent as `skip_delay` and `force` with the next arm only |
| Countdown | | yes | From `alarmo/countdown`, counted down locally every second |
| Sensor names in messages | | partly | The card can't read the sensors, so a name is made from the entity id (`binary_sensor.front_door` becomes "Front door") with the state Alarmo reports. SDK gap: names of entities the card isn't granted |
| Code input | | yes | A secure number field (`keyboard: pin`) plus the on-screen keypad for numeric codes; a plain text field for text codes. The code goes straight into the service call and is cleared afterwards |
| Pulsing animation for `triggered` | | no | No animation primitive. SDK gap |
| Languages | | partly | English and Hungarian (follows the app language) |
| Visual editor | | no | The app has no card editor for plugins |

## Permissions

- The `alarm_control_panel` entity named in `entity`. This is a **sensitive domain**, requested because the whole card
  is about it (`sensitiveDomains: ["alarm_control_panel"]`); no other sensitive domain and no entity outside the config.
- `alarmo.arm` and `alarmo.disarm`, the only services, on that entity (with the code you typed).
- The `alarmo` integration profile: the code settings, the arm modes of the areas of readable alarms, the countdown and
  which modes are ready to arm. Users, codes, sensors and automations stay hidden.

## Original license

The original project is Apache-2.0 licensed; its license is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
