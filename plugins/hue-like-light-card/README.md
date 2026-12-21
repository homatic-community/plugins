# Hue Like Light Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [hue-like-light-card](https://github.com/Gh61/lovelace-hue-like-light-card) (LGPL-2.1). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [hue-like-light-card](https://github.com/Gh61/lovelace-hue-like-light-card) (Gh61): a tile for one
or more lights in the style of the Philips Hue app, with a brightness slider and a "Hue screen" for colours,
colour temperature and scenes. It reads the same Lovelace config, so an existing `custom:hue-like-light-card`
works as is for the options marked "yes".

```yaml
type: custom:hue-like-light-card
title: TV colors
entities:
  - light.tvlight_color1
  - light.tvlight_color2
scenes:
  - scene.colors_bluered
  - entity: scene.colors_cyan
    title: My favourite
    color: cyan
```

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `entity`, `entities` | | yes | Lights and switches; `entities` as strings or `{entity, title, icon}`. The tile shows the average colour and brightness of the lit lights |
| `area`, `floor`, `label` | | no | They need every light of an area, floor or label to be readable; the manifest would need `entities.domains` for all lights (a broad consent line), and the SDK has no grant scoped to an area. SDK gap: area / floor / label scoped entity access. List the lights in `entities` instead |
| `groupEntity` | | yes | Used to turn the lights on or off at once, and for brightness and more-info |
| `title` | the lights' name | yes | `{{ light.x }}` (state) and `{{ light.x.brightness }}` (attribute) work for entities the card is allowed to read, i.e. those named in the config. Others show `unavailable` |
| `description` | automatic | yes | `%s` is the number of lit lights; `false` hides it. Automatic: Off, All lights on, 1 light on, X/Y lights on |
| `icon`, `iconSize` | automatic, `original` | yes | Automatic: the light's icon, `mdi:lightbulb-multiple` for two lights, `mdi:lightbulb-group` for more. `big`, `original`, `small` or a number (x 24 pt) |
| `showSwitch` | `true` | yes | |
| `switchOnScene` | | yes | |
| `slider` | `default` | partly | `none` hides it; `mushroom` is drawn as the default slider (Mushroom's look can't be reproduced) |
| `scenes` | | partly | Strings and objects with `entity`, `title`, `icon`, `color`, `activation` (service named in the config) and `activationData`; shown in the Hue screen in two rows. Automatic detection from areas is not possible (see `area`): without `scenes` the screen shows none |
| `sceneOrder`, `sceneProvider` | | no | They only apply to automatically detected scenes; `scene-presets` needs another integration's API. SDK gap: no profile for hass-scene_presets |
| `allowZero` | `false` | yes | The slider's minimum is 1 without it; releasing at 0 turns the lights off |
| `liveUpdate` | `true` | yes | Lights follow the slider while dragging (at most five updates a second, never 0), the final value on release |
| `defaultColor` | `warm` | yes | Hex, `rgb()` / `rgba()`, `warm`, `cold` and the common web colour names |
| `offColor` | `#666` | yes | Also `theme-color` (the app's accent) |
| `hueScreenBgColor` | `#171717` | yes | Background of the Hue screen content |
| `theme` | | no | Per-card Home Assistant themes don't exist in the app |
| `offShadow`, `hueBorders` | `true` | no | Inner shadow and borders can't be drawn; the app frames the card |
| `apiId` | | no | A JavaScript / URL hash API; plugins can't expose one. A `navigate` action cannot open the screen either |
| `isVisible` | `true` | yes | |
| `style`, `card_mod` | | no | No CSS |
| `onClickAction`, `offClickAction` | `hue-screen` | yes | `default`, `none`, `turn-on`, `turn-off`, `more-info`, `scene`, `hue-screen`; on = any light is on |
| `onHoldAction`, `offHoldAction` | `more-info` | yes | Same actions, as a long press |
| `onClickData`, `offClickData`, `onHoldData`, `offHoldData` | | yes | A string or `{entity}` (more-info) / `{scene}` |

The **Hue screen** is a sheet with a brightness slider, a colour-temperature slider, hue and saturation sliders
(for lights that support them) and the scene buttons. The original's colour wheel and brightness bar are replaced by
those sliders (SDK gap: a colour picker primitive), and effects are not part of it, as in the original.

## Permissions

- The lights, switches, scenes and group named in `entity`, `entities`, `groupEntity`, `switchOnScene`, `scenes` and the click / hold data.
- Services: `light.turn_on`, `light.turn_off`, `switch.turn_on`, `switch.turn_off`, `scene.turn_on`.
- The service named in `scenes[].activation` (for example `hue.activate_scene`), within what the app allows from a config.

## Original license

The original project is LGPL-2.1 licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
