# Dreame Vacuum Map Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [dreame-vacuum-map-card](https://github.com/noambergauz/dreame-vacuum-map-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [dreame-vacuum-map-card](https://github.com/noambergauz/dreame-vacuum-map-card) (Noam Bergauz) for
vacuums of the [Dreame Vacuum](https://github.com/Tasshack/dreame-vacuum) integration: the live map from the map
camera, cleaning of the whole flat, of rooms (tapped on the map or picked from a list, in order) or of zones drawn on
the map, cleaning times, suction and water for room jobs, and pause / resume / stop / dock. It reads the same Lovelace
config, so an existing `custom:dreame-vacuum-map-card` works as is once `map_entity` is set.

```yaml
type: custom:dreame-vacuum-map-card
entity: vacuum.dreame_l10s
map_entity: camera.dreame_l10s_map
title: Dreame Vacuum
default_mode: room            # all | room | zone
default_room_view: map        # map | list
map_overlays: [room_labels, vacuum, charger]
map_height: 520px
room_label_scale: 0.8
room_names:
  1: Bedroom                  # by segment id …
  Kitchen: Kitchenette        # … or by the name the device reports
buttons:
  - type: stop
    action: stop_and_dock     # stop (default) | stop_and_dock
```

The map is the camera's picture. Rooms, zones and markers are drawn over it at the positions the camera's calibration
gives (`calibration_points`, read through the `dreame_map` profile with the map image's size and the rooms). Zones are
drawn by dragging on the map (at most 5, the profile's limit) and removed by tapping them; rooms are toggled by tapping
them and cleaned in the order they were picked. Without a calibration the map is shown plain, zone mode is hidden and
rooms can still be picked from the list.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:dreame-vacuum-map-card` |
| `entity` | required | yes | The Dreame `vacuum` entity |
| `title` | vacuum name | yes | |
| `map_entity` | the vacuum's map camera | partly | **Required** here: the original finds the camera through the device registry, which plugins can't read (SDK gap: `entities.related`, planned) |
| `language` | `auto` | partly | `auto` follows the app; `hu…` and `en` force a language; other codes fall back to English (the plugin ships English and Hungarian) |
| `default_mode` | `all` | yes | `all`, `room` or `zone` (zone needs a calibrated map) |
| `default_room_view` | `map` | yes | `map` or `list` |
| `map_overlays` | none | yes | `room_labels`, `vacuum` (from the camera's `vacuum_position`), `charger` (`charger_position`) |
| `map_height` | none | partly | A number, `px` or `vh`; the map is scaled to fit, never cropped. Other CSS units are ignored |
| `room_label_scale` | `1` | yes | 0.1–3 (labels stay at least 8 pt) |
| `room_names` | | yes | By segment id first, then by device name; cosmetic only, like the original |
| `buttons` | stop | yes | `type: stop` with `action: stop` or `stop_and_dock` |
| `theme`, `custom_theme` | | yes | Ignored, as in the original (the app's theme applies) |

12 of 12 options supported (9 fully, 3 partly).

| Feature | Supported | Notes |
| --- | --- | --- |
| All / Room / Zone cleaning | yes | `vacuum.start`, `dreame_vacuum.vacuum_clean_segment`, `dreame_vacuum.vacuum_clean_zone` |
| Spot cleaning | no | `dreame_vacuum.vacuum_clean_spot` is not part of the `dreame_map` profile |
| Cleaning times (repeats) | yes | 1–3 for room and zone jobs |
| Per-room customized cleaning | partly | One suction level, water volume and cleaning-times value for the whole room job (the profile takes single values); per-room values no |
| CleanGenius / Custom mode, Settings, More, dock popup, map (floor) selector | no | They read and set the device's companion `select`/`number`/`switch` entities, which aren't in the card config. SDK gap: `entities.related` (planned) |
| Shortcuts | no | Starting needs `dreame_vacuum.vacuum_start_shortcut` (not in the profile); renaming and deleting are app-only |
| Status, battery | yes | |
| Landscape layout | yes | Controls beside the map when the card is at least 768 pt wide |
| RTL mirroring | no | The app lays the card out; Hebrew isn't shipped |
| Map zoom and pan | no | No pinch-zoom primitive. SDK gap |

## Permissions

- The `vacuum` in `entity` and the camera in `map_entity`. The camera is a **sensitive domain**
  (`sensitiveDomains: ["camera"]`), requested because the map *is* that camera's picture (`Image` of the camera) and
  the vacuum and charger markers come from its attributes. No other camera and no entity outside the config.
- `vacuum.start`, `vacuum.pause`, `vacuum.stop`, `vacuum.return_to_base` on that vacuum, and
  `dreame_vacuum.vacuum_clean_segment` / `dreame_vacuum.vacuum_clean_zone`, which the profile limits to numeric
  segment ids (≤ 32), up to 5 zones, repeats 1–3, suction 0–3 and water 1–3.
- The `dreame_map` integration profile: the map camera's calibration points, rooms and image size, for placing rooms
  and zones on the map and turning taps into vacuum coordinates.

## Original license

The original project is MIT licensed; its license is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
