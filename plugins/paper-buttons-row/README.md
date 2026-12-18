# Paper Buttons Row

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [paper-buttons-row](https://github.com/jcwillox/lovelace-paper-buttons-row) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [paper-buttons-row](https://github.com/jcwillox/lovelace-paper-buttons-row) (Joshua
Cowie-Willox): a row of buttons for an `entities` card. It reads the same Lovelace config, so an existing
`custom:paper-buttons-row` works as is for the options marked "yes".

```yaml
type: entities
entities:
  - type: custom:paper-buttons-row
    preset: mushroom
    buttons:
      - scene.daylight
      - entity: light.bedroom_light
        name: false
      - entity: fan.bedroom
        layout: icon|state
        state:
          attribute: speed
        state_text:
          high: III
          low: I
```

## Options (the row)

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:paper-buttons-row` (declared as a row type) |
| `buttons` | required | yes | A flat list of entity ids and button objects, at most 12. A list of lists (several rows of buttons) is not supported: the manifest's `configKeys` can't name entities in nested lists; SDK gap |
| `preset` | none | partly | `mushroom` yes (rounded tinted square buttons). User presets from the dashboard's `paper_buttons_row.presets` can't be read (the card can't see the dashboard config); SDK gap |
| `base_config` | none | yes | Deep-merged into every button; the button wins |
| `styles` | none | no | CSS of the flex box (alignment, `--pbs-*` variables for all buttons); the app has no CSS. Put the variables on a button or in `base_config` instead |
| `extra_styles` | none | no | Raw CSS, animations and hover effects |
| `position`, `hide_badge`, `hide_state`, and `extend_paper_buttons_row` on other rows | | no | They embed the buttons into another row's markup; plugins only draw their own rows; SDK gap (no row extension point) |
| `align_icons` (deprecated) | | yes | Mapped to `layout` like the original does |

## Options (a button)

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `entity` | | yes | |
| `name` | friendly name | yes | String, `false`, a template object (`entity`, `attribute`, `prefix`, `postfix`, `case`: `upper` / `lower` / `first`), or a Jinja template string (rendered by Home Assistant, live; `config` is the button, `entity` its entity) |
| `state` | state, upper case (not shown unless the layout has `state`) | yes | String, `true`, a template object as for `name`, or a Jinja template |
| `icon` | entity icon | yes | `false` hides it; a Jinja template is rendered; a template object isn't supported |
| `image` | | partly | Only `/local/...` files (also from a Jinja template) |
| `preset` | | partly | See above |
| `active` | `on`, `open`, `unlocked` | yes | State(s) that count as active; compared with the displayed state, in lower case |
| `ripple` | | no | The app draws its own press feedback; no ripple shapes |
| `layout` | `icon|name` | yes | `icon|name|state` strings with `_` for columns, or lists |
| `tooltip` | | partly | Becomes the VoiceOver label; there are no hover tooltips |
| `tap_action` | `toggle` (light, switch, fan, input_boolean, automation, script), `scene.turn_on` for scenes, else `more-info` | yes | `more-info`, `toggle`, `call-service` / `perform-action`, `navigate`, `none`. Toggling groups, covers, locks and vacuums isn't allowed: the manifest can't name their services (covers and locks are sensitive; `homeassistant.toggle` is never allowed) |
| `hold_action` | `more-info` for an entity button | partly | A long press. `repeat` (hold-to-repeat) isn't available; SDK gap (hold gestures beyond one long press are planned) |
| `double_tap_action` | none | yes | |
| `tap_action` etc. `fire-event`, `fire-dom-event`, `url` | | no | Not allowed in the app (events, DOM events and URLs can't be fired or opened); the tap does nothing |
| `confirmation` | `false` | yes | Shown by the app |
| `styles` | | partly | Per part (`button`, `icon`, `name`, `state`): `color`, `background-color`, `width` / `min-width`, `height` / `min-height`, `border-radius` (up to 24), `font-size`, `opacity`; the `--pbs-button-*` colour variables (`color`, `rgb-color`, `active-color`, `bg-color`, `bg-active-color`, `unavailable-color` and their `rgb` forms). Everything else (margins, animations, `var()` values) is ignored; the app has no CSS |
| `state_styles` | | partly | Same subset, per displayed state |
| `state_icons`, `state_text` | | yes | Per displayed state (lower case) |

Colours: hex, `rgb()`, `r, g, b`, and a few basic names (`red`, `green`, `blue`, `yellow`, `orange`...).

Sensitive entities (locks, covers that are garage doors, cameras...) aren't readable by the card unless the manifest
asks for them, which it doesn't: such a button shows as unavailable.

## Permissions

- The entities named at `buttons[]`, `buttons[].entity`, template objects' `entity` and actions' `entity` (read).
- `light.toggle`, `switch.toggle`, `fan.toggle`, `input_boolean.toggle`, `automation.toggle`, `script.toggle`
  (default taps) and `scene.turn_on`.
- Templates written in the config (`name`, `state`, `icon`, `image` of a button; the first 8 per row; not in `base_config`).
- Services named in the buttons' `tap_action`, `hold_action`, `double_tap_action` and `base_config.tap_action`
  (`servicesFromConfig`).

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
