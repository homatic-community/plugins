# Enhanced Shutter Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [enhanced-shutter-card](https://github.com/marcelhoogantink/enhanced-shutter-card) (GPL-3.0). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).
>
> Like the original, this plugin is licensed under **GPL-3.0** (the full text is in `LICENSE-ORIGINAL`), unlike
> the rest of this repository (MIT).

A native port of [enhanced-shutter-card](https://github.com/marcelhoogantink/enhanced-shutter-card) (Marcel
Hoogantink): shutters, blinds, awnings and curtains drawn as a window with a moving shutter, open / stop / close
buttons, partial-open and tilt controls and sliders. It reads the same Lovelace config, so an existing
`custom:enhanced-shutter-card` works as is for the options marked "yes".

```yaml
type: custom:enhanced-shutter-card
title: Shutters
entities:
  - entity: cover.living
    partial_close_percentage: 85
  - entity: cover.bedroom
    shutter_preset: blind
```

Global options go at the top; every option can also be set per entity. The order is the original's: defaults, the
global preset, the global options, the entity's preset, the entity's options. Garage, gate and door covers are
sensitive entities: the manifest doesn't request them, so they show as not found.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `title` | | yes | |
| `stacked` | `vertical` | yes | `horizontal` scrolls sideways |
| `entities`, `entity` | | yes | Strings or `{entity, ...}` |
| `name` | friendly name | yes | The preset names (`Roller Shutter`...) are not used as names; `@` counters belong to group members |
| `shutter_preset` | `roller-shutter` | yes | `roller-shutter`, `awning`, `curtain`, `shade`, `blind`, `compact` (global and per entity) |
| `battery_entity`, `signal_entity` | | partly | An entity id works (icon and value); `auto` (find it in the cover's device) needs the device's other entities. SDK gap: `entities.related` (planned) |
| `show_group_members` | `false` | no | The members of a cover group aren't readable by the card. SDK gap: members of a group entity. The group cover itself is shown |
| `passive_mode` | `false` | yes | Nothing is sent; a lock shows after the name |
| `image_map`, `window_image`, `view_image`, `shutter_slat_image`, `shutter_bottom_image` | the original's | partly | Images from `/local/...` (also the HACS card's own files when they exist) and HTML colours (hex, `rgb()` / `rgba()`, the common names) are used when you set them. Without settings the window is drawn with shapes instead of the original's PNGs, and slat images are stretched rather than tiled. `shutter_bottom_image` (the bottom bar) is not drawn. A tiled / rotating image needs SDK support. SDK gap: image tiling, bundled images |
| `rotate_slat_image`, `stretch_bottom_image` | `true` | no | Slat images are not tiled or rotated |
| `base_height_px`, `base_width_px` | 150 | yes | Points, limited to the card width |
| `resize_height_pct`, `resize_width_pct` | 100 | yes | 20-500 |
| `top_offset_pct`, `bottom_offset_pct` | 0 | yes | |
| `closing_direction` | `down` | yes | `down`, `left`, `right` |
| `buttons_position` | `left` | yes | `left`, `right`, `top`, `bottom` (no automatic placement by orientation) |
| `scale_texts`, `scale_buttons`, `scale_icons` | | no | Texts and icons follow the system text size; no scaling factors |
| `name_position`, `opening_position`, `inline_header` | `top` | yes | The name and position text go above or below, together or on one line |
| `invert_percentage_ui`, `invert_percentage_cover`, `invert_open_close_ui`, `invert_open_close_cover`, `invert_percentage_tilt_ui`, `invert_percentage_tilt_cover` | `false` | yes | Also the old `invert_percentage` and `invert_open_close` |
| `tilt_angle_min`, `tilt_angle_max` | 0, 180 | partly | The angle is shown as text; the slats of the window don't rotate. SDK gap: rotation / 3D transforms |
| `partial_close_percentage` | 0 | yes | A button that goes to this position |
| `offset_closed_percentage` | 0 | yes | |
| `always_percentage` | `false` | yes | |
| `disable_end_buttons` | `false` | yes | |
| `button_up_hide_states`, `button_stop_hide_states`, `button_down_hide_states` | `[]` | yes | |
| `show_window`, `show_name`, `show_opening`, `show_standard_buttons`, `show_open_close_slider`, `show_tilt_buttons`, `show_tilt_slider`, `show_partial_open_buttons` | | yes | |
| `icons_position` | `top` | yes | Where the battery and signal values go |
| Deprecated `name_disabled`, `opening_disabled`, `tilt_slider_only`, `show_tilt`, `disable_standard_buttons`, `disable_partial_open_buttons` | | yes | Mapped to their new names |

Tapping the window sets the position (the point you tap is where the shutter ends).

## Permissions

- The covers named in `entities` / `entity` and the sensors in `battery_entity` / `signal_entity`.
- Services: `cover.open_cover`, `close_cover`, `stop_cover`, `set_cover_position`, `open_cover_tilt`,
  `close_cover_tilt`, `stop_cover_tilt`, `set_cover_tilt_position`.
- No sensitive domains: garage, gate and door covers are not available.

## Original license

The original project is GPL-3.0 licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code; it is released under GPL-3.0 as well.
