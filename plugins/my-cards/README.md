# My Cards

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [my-cards](https://github.com/AnthonMS/my-cards) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [my-cards](https://github.com/AnthonMS/my-cards) (Anthon Mølgaard Steiness), a bundle of three cards:
`custom:my-slider-v2` (a slider for lights, numbers, covers, fans, media players, switches and scripts),
`custom:my-slider` (its first version) and `custom:my-button` (a button with a built-in slider). They read the same
Lovelace config, so an existing card works as is for the options marked "yes".

```yaml
type: custom:my-slider-v2
entity: light.living_room
mode: brightness
colorFromEntity: true
```

**What is different by design.** The originals are styled with CSS (`styles:`) and templated with JavaScript
(`[[[ return ... ]]]`). Plugins can't apply CSS or run code from a config, so those parts don't exist: `styles` is
only read for the card's `height` and `width` in px, and JavaScript templates are ignored (a `label` or `stats.text`
with `[[[` shows nothing). The slider is the app's native knob-less fill slider and is the card itself (50 pt thick by default; vertical ones 60 x 180 pt; `styles: card: height / width` in px change that); a track that fills from the left (or the bottom)
with `flipped` / `inverse` draws the complement of the fill, so the thumb position and the drag direction match the
original.

## my-slider-v2

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `entity` | required | partly | `light`, `input_number`, `number`, `media_player`, `cover`, `fan`, `switch`, `input_boolean`, `script`, and `humidifier` with `attribute`. `lock` is a sensitive domain the manifest doesn't request (a message is shown); garage, gate and door covers are sensitive too and show as not found |
| `attribute` | | partly | Only `humidity` on a humidifier (`humidifier.set_humidity`, range from `min_humidity` / `max_humidity`). The original calls `<domain>.set_<attribute>` for any attribute; the app only allows services named in the manifest. SDK gap: dynamic `domain.set_x` services |
| `step` | 1 (entity's step) | yes | |
| `mode`, `colorMode`, `coverMode` | brightness / position | yes | `brightness`, `temperature`, `hue`, `saturation`, `rgb` (lights), `position`, `tilt` (covers), `volume`, `seekbar` (media players) |
| `vertical`, `flipped`, `inverse` | `false` (cover: all `true`) | yes | |
| `intermediate`, `intermediateInterval` | `false`, 100 | yes | Calls while dragging, at most one per interval |
| `disableScroll` | `true` | no | The native slider handles gestures itself |
| `allowTapping`, `marginOfError`, `allowSliding`, `slideDistance` | | no | The native slider decides what a touch does; the toggle sliders can't ignore a tap at the far end. SDK gap: slider gesture options |
| `showMin` | `false` | yes | |
| `showValue` | `false` | partly | The value shows on the card while dragging (a bubble above the thumb needs positioning outside the card) |
| `minThreshold`, `maxThreshold` | 15, 75 | yes | Switch, input_boolean and script sliders: rest at `minThreshold` (100 % when on), release past `maxThreshold` to toggle / run |
| `presetMode` | | yes | Fans: `fan.set_preset_mode`, then `fan.set_percentage` |
| `min`, `max`, `sliderMin` | 0, 100, 0 | yes | |
| `label` | | partly | `true` and plain strings; `[[[ ... ]]]` JavaScript templates are not run |
| `colorFromEntity` | `false` | yes | The light's `rgb_color`, else a colour from `color_temp_kelvin` |
| `colorTrack` | `false` (`true` for `rgb`) | yes | Hue rainbow, warm-to-cool track, white-to-colour track |
| `sliderId` | | no | No DOM ids |
| `markers` | | partly | Lines at the values' positions; the horizontal position is computed from the card width (approximate) |
| `styles` | | partly | Only `card: height` / `width` in px; no other CSS and no templated styles. SDK gap: styling beyond the primitives' props |
| Unavailable / unknown | | yes | The slider is disabled and never writes |
| Templating (`[[[ ]]]`) | | no | JavaScript can't be run |

## my-slider

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `entity`, `step`, `intermediate` | | yes | Light, input_number, number, cover, fan, media player, switch |
| `function` | `Brightness` | yes | `Warmth` is the colour temperature (kelvin) |
| `minSet`, `maxSet` | 0, 100 | yes | |
| `minBar`, `maxBar` | 0, 100 | no | The track always shows the whole range |
| `height`, `mainSliderColor` | `50px` | yes | Px values (up to 64 pt) and CSS colours (hex, `rgb()`, common names) |
| `width`, `radius`, `top`, `bottom`, `left`, `right`, `rotate`, `containerHeight` | | no | Layout and rotation are CSS. SDK gap: free positioning and rotation |
| `mainSliderColorOff`, `secondarySliderColor(Off)`, `thumb*` | | no | One native thumb and track look |
| `toggle_scroll`, `lockTrack` | `false` | no | The native slider handles gestures |

## my-button

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `entity` | required | partly | As above |
| `icon` | entity icon | yes | A string or `{icon, show, tap_action, hold_action}` |
| `label` | friendly name | yes | A string or `{text, extra, show}` |
| `stats` | brightness % (lights) or the state | partly | `{show, text}`; JavaScript templates are not run; the actions and styles of the stats container are not supported |
| `buttons` | | partly | `{show, vertical, button0: {show, text, icon, tap_action}, ...}`; any `buttonN` and any action, including services. Per-button styles are not supported |
| `camera` | | no | Cameras are a sensitive domain |
| `slider` | on for light, cover, media player, fan, numbers | yes | Every my-slider-v2 option plus `show` |
| `seekbar` | | yes | Media players: `{show, ...slider options}` |
| `tap_action`, `hold_action`, `double_tap_action` | `toggle`, `more-info` | yes | `more-info`, `toggle`, `perform-action` / `call-service`, `navigate`, `none`; `url` is never allowed in the app |
| `styles` | | no | No CSS |

## Permissions

- The entity named in `entity` and targets named in the `tap_action` / `hold_action` data.
- Services: `light.turn_on` / `turn_off` / `toggle`, `input_number.set_value`, `number.set_value`,
  `media_player.volume_set` / `media_seek` / `toggle`, `cover.set_cover_position` / `set_cover_tilt_position` /
  `toggle`, `fan.set_percentage` / `set_preset_mode` / `toggle`, `humidifier.set_humidity`, `switch.toggle`,
  `input_boolean.toggle`, `script.turn_on`.
- Services named in the `tap_action`, `hold_action`, `double_tap_action`, the icon's actions and the `buttons.*.tap_action` (`servicesFromConfig`).
- No sensitive domains: locks and garage / gate / door covers are not available.

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
