# Shutter Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [hass-shutter-card](https://github.com/Deejayfool/hass-shutter-card) (Apache-2.0). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [hass-shutter-card](https://github.com/Deejayfool/hass-shutter-card) (Deejayfool): open, close or set
shutters to the opening you want. It reads the same Lovelace config (`type: custom:shutter-card`). For a newer
card with more options see also `enhanced-shutter-card`.

```yaml
type: custom:shutter-card
title: My shutters
entities:
  - entity: cover.left_living_shutter
    name: Left shutter
    buttons_position: left          # left | right | top | bottom
    title_position: bottom          # top | bottom
    invert_percentage: false
    can_tilt: true
    partial_close_percentage: 30
    offset_closed_percentage: 5
    always_percentage: false
    shutter_width_px: 153
    disable_end_buttons: true
  - cover.bedroom_shutter
```

Drag the window to set the position: the lit glass is the open part, the grey part above it the lowered shutter.

## Options

All options of the original are supported. `shutter_width_px` is limited to 60 to 240 points so the card fits a
phone. The shutters are listed one below the other (the original wraps them side by side as the width allows). The
original's drag on the picture is a vertical slider here.

## Permissions

- **The covers in `entities`** (read their position).
- **`cover.open_cover`, `close_cover`, `stop_cover`, `set_cover_position`** and the tilt services
  **`open_cover_tilt`, `close_cover_tilt`, `stop_cover_tilt`** on those covers.

Garage, gate and door covers are sensitive in the app and are not readable by this plugin; use the app's own
cards for them.
