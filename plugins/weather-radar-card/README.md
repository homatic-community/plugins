# Weather Radar Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [weather-radar-card](https://github.com/jpettitt/weather-radar-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [Weather Radar Card](https://github.com/jpettitt/weather-radar-card) (Makin-Things, jpettitt): an
animated rain radar from [RainViewer](https://www.rainviewer.com) on a map, with markers, view presets, playback and a
timeline. It reads the same Lovelace config, so an existing `custom:weather-radar-card` works as is for the options
marked "yes".

```yaml
type: custom:weather-radar-card
card_title: Rain radar
zoom_level: 8
past_minutes: 90
show_playback: true
markers:
  - entity: zone.home
  - entity: person.anna
    track: entity
```

How it works in the app: the map is a `RadarMap` the app draws itself (Apple Maps with RainViewer's past radar frames,
animated natively), so the plugin never downloads anything and never learns where home is (the default centre and
`zone.home`). RainViewer sees the map area that is shown. The colour bar and the preset buttons are drawn by the plugin.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:weather-radar-card` |
| `card_title` | | yes | |
| `data_source` | `RainViewer` | partly | RainViewer, also the 2.x `RainViewer-<scheme>` names (RainViewer now serves Universal Blue for every scheme). `NOAA` and `DWD` show RainViewer with a note |
| `past_minutes` (`frame_count`) | 60 | yes | RainViewer frames are 10 minutes apart, at most 2 hours |
| `forecast_minutes`, `frame_stride_minutes`, `dwd_*` | | no | RainViewer has no forecast frames |
| `frame_delay`, `restart_delay`, `start_paused` | 500, 1000, `false` | yes | |
| `playback_speed`, `animated_transitions`, `transition_time`, `smooth_animation`, `motion_compensation`, `low_power_mode` | | no | Frames change without crossfade |
| `radar_opacity` | 1 | yes | |
| `zoom_level` | 7 | yes | 3–10; RainViewer has radar up to zoom 7, deeper the app enlarges those tiles |
| `center_latitude`, `center_longitude` | HA home | yes | Numbers or an entity with a position (zone, tracker, person) |
| `map_style`, `theme_mode` | `Auto` | partly | Apple Maps: `Light`/`Grey` light, `Dark`/`GreyDark` dark, `Satellite` satellite with labels; `Voyager`, `OSM`, `MapTiles`, `MapTilesVector`, `Custom` follow `theme_mode` |
| `carto_api_key`, `custom_tile_*`, `vector_*`, `extra_labels` | | no | The app draws Apple Maps |
| `markers` | one home marker | partly | `entity` (people and trackers need consent as sensitive domains; `zone.home` is the app's home marker), `latitude`/`longitude`, `icon` (`mdi:*`; `entity_picture` uses the entity's icon), `color`, `name`, `track` (`entity`, then `true`; the signed-in user's person isn't preferred), `mobile_only` (always shown) |
| `marker_latitude`, `marker_longitude`, `show_marker`, `marker_icon` | | yes | The 2.x single marker |
| `cluster_markers` | | no | |
| `presets`, `preset_timeout` | | partly | Buttons under the map switch between Default and the presets; no timeout |
| `show_snow` | `false` | yes | |
| `show_color_bar` | `true` | yes | RainViewer's Universal Blue scale |
| `show_progress_bar` | `true` | partly | The app's timeline; `progress_bar_*` colours no |
| `show_playback`, `show_zoom`, `show_recenter`, `show_scale`, `show_range` | `false` | yes | Range rings 50/100/150/200 km around the first marker |
| `static_map`, `disable_scroll` | `false` | yes | `disable_wheel_zoom` no (no wheel) |
| `square_map`, `height` | `400px` | yes | `px` or `vh`; `width` no (the card is as wide as the column) |
| `double_tap_action` | `zoom_in` | partly | Double tap zooms in (Apple Maps); other actions no |
| `show_wildfires`, `show_earthquakes`, `show_alerts`, `show_lightning`, `dwd_wind`, `dwd_wind_flow` and their options | | no | They need other services than RainViewer; a note lists the ones turned on |
| `show_loading_spinner`, `preload_while_hidden`, `viewer_layer_control`, `show_layer_toggles` | | no | |

## Permissions

- **`weatherRadar`**: the app draws the radar map and loads RainViewer tiles for the area shown.
- **Entities from the config**: `markers[].entity` and entity ids in `center_latitude`/`center_longitude`; people and
  trackers are sensitive domains (`person`, `device_tracker`), shown separately in consent.

## Original license

The original project is MIT licensed; its license is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
