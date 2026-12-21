# Slider Button Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [slider-button-card](https://github.com/custom-cards/slider-button-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [slider-button-card](https://github.com/custom-cards/slider-button-card) (mattieha / custom-cards):
a button whose background is a slider, with an icon, name, state and an action button. It reads the same Lovelace
config, so an existing `custom:slider-button-card` works as is for the options marked "yes".

```yaml
type: custom:slider-button-card
entity: light.couch
slider:
  direction: left-right
  background: gradient
icon:
  tap_action:
    action: more-info
action_button:
  mode: toggle
```

The whole card is the slider: a native knob-less fill slider as tall as the card (64 pt, 48 pt with `compact`), with the icon, text and action button on top.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:slider-button-card` |
| `entity` | required | partly | Domains `automation`, `light`, `switch`, `fan`, `cover`, `input_boolean`, `input_number`, `media_player`, `number`, `climate`. `lock` is a sensitive domain the manifest doesn't request: the card says so instead of controlling it. Garage, gate and door covers are sensitive too and show as not found |
| `name` | entity name | partly | A string, or the structured list: `text` and `entity` (the friendly name) parts work, `area` and `floor` come from the areas of the entity (`useAreas`). `device` parts are dropped (no device registry in the SDK) |
| `show_name`, `show_state` | `true` | yes | |
| `show_attribute` | `false` (`true` for `media_player`) | yes | |
| `attribute` | `media_title` for media players | yes | Attribute shown after the state, `state · attribute` |
| `compact` | `false` | yes | Name and state on one line, a 48 pt slider |
| `icon.icon` | entity icon | yes | Default icon from `entityIcon` |
| `icon.show` | `true` | yes | A media player's `entity_picture` replaces the icon |
| `icon.use_state_color` | `true` | yes | The light colour (hue/saturation or colour temperature), else the on/off colour. Brightness-dependent filters are not drawn |
| `icon.tap_action` | `more-info` | yes | `more-info`, `toggle`, `perform-action` / `call-service`, `navigate`, `none`. `url` is never allowed in the app |
| `slider.direction` | `left-right` (`top-bottom` for covers) | partly | Horizontal for `left-right` / `right-left`, vertical for `top-bottom` / `bottom-top`. The native slider always fills from the left (or bottom; vertical sliders are as wide as the card and 120 pt tall), so `right-left` and `top-bottom` draw the complement: the boundary and the drag direction match the original, the filled and empty colours swap. SDK gap: no slider fill origin / reverse |
| `slider.background` | `gradient` for lights, `striped` for covers, `triangle` for media players and climate, else `solid` | partly | `solid` and `custom`: a plain track. `gradient`: a gradient of the state colour (lights with a colour). `triangle` and `striped` have no equivalent and draw a plain track. SDK gap: no custom track shapes |
| `slider.use_state_color` | `true` for lights | yes | Light hue / saturation / colour temperature as the track colour (accent otherwise) |
| `slider.use_percentage_bg_opacity` | `false` | no | No per-percentage opacity on the track. SDK gap: Slider track opacity |
| `slider.show_track` | `false` | no | The native slider always draws its track |
| `slider.force_square` | `false` | yes | The card is as tall as it is wide (up to 480 pt) |
| `slider.toggle_on_click` | `false` (`true` for switch, input_boolean, automation, lock) | yes | No slider; the whole button toggles and is tinted while on. On/off-only lights behave the same |
| `slider.attribute` | `brightness_pct` / `position` | yes | Light: `brightness_pct`, `brightness`, `color_temp`, `hue`, `saturation`; cover: `position`, `tilt`. Hue and saturation work for any colour mode (`hs`, `rgb`, `rgbw`, `rgbww`, `xy`), not only `hs`. Colour temperature is sent as `color_temp_kelvin` (shown in mireds like the original) |
| `slider.invert` | `false` (`true` for covers) | yes | |
| `slider.min`, `slider.max`, `slider.step` | from the entity | yes | Not in the README of the original, but in its source. Steps snap from `min` |
| `action_button.mode` | `toggle` | yes | `toggle`: a switch; `custom`: an icon button running `tap_action` |
| `action_button.show` | `true` | yes | |
| `action_button.icon` | `mdi:power` | yes | |
| `action_button.show_spinner` | `true` | partly | A static loading icon while the action runs; the native card animates a ring |
| `action_button.tap_action` | `toggle` | yes | As `icon.tap_action` |
| `haptic`, `repeat`, `url` (in actions) | | no | No haptics, repeating or opening links in plugins |
| `theme`, `debug` | | no | Lovelace themes and debug logging don't exist in the app |
| Card mod `style` variables | | no | Plugins don't take CSS |
| Fan icon rotation | | no | No animation primitive for the icon. SDK gap |
| Visual editor | | no | The app has no card editor for plugins |

Cover labels follow the original: with `invert` the percentage is the closed share (`60%` for a cover at position 40).
A climate card shows the target temperature with `°` because the Home Assistant unit system isn't readable (SDK gap).

## Permissions

- The entity named in `entity`, and entities named in `service_data.entity_id` / `target.entity_id` of the icon's and
  action button's `tap_action`.
- Services for the controlled domains: `light`, `switch`, `input_boolean`, `automation` (`turn_on`, `turn_off`,
  `toggle`), `fan` (`set_percentage`, `turn_on`, `turn_off`, `toggle`), `cover` (`set_cover_position`,
  `set_cover_tilt_position`, `open_cover`, `close_cover`, `toggle`), `input_number.set_value`, `number.set_value`,
  `media_player` (`volume_set`, `volume_mute`, `toggle`), `climate.set_temperature`.
- Services named in the `tap_action` of the icon and the action button (`servicesFromConfig`).
- No sensitive domains: locks and garage / gate / door covers are not available.

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
