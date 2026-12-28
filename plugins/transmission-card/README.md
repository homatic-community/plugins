# Transmission Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [transmission-card](https://github.com/amaximus/transmission-card) (MIT License). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [transmission-card](https://github.com/amaximus/transmission-card) (amaximus): the torrents of the
Home Assistant Transmission integration with progress, speeds, ETA and ratio. It reads the same Lovelace config
(`type: custom:transmission-card`).

```yaml
type: custom:transmission-card
sensor_entity_id: transmission     # prefix of the integration's entities
display_mode: full                 # compact | full
default_type: active               # total | active | completed | paused | started
default_sort: percent              # name | added_date | id | status | percent
default_order: descending
default_limit: "10"                # all | 5 | 10 | 15
hide_type: false
hide_sort: false
hide_limit: true
hide_turtle: false
hide_startstop: false
hide_seeding: true                 # drop seeding torrents from the active list
hide_eta: false
hide_ratio: false
header_text: Transmission
custom_colors:
  downloading: "#00ff00"
  seeding: "#0000ff"
  stopped: "#ff0000"
```

## Options

Supported: `no_torrent_label`, `hide_turtle`, `hide_startstop`, `hide_type`, `default_type`, `display_mode`,
`sensor_entity_id` (and the deprecated `sensor_name`), `hide_header`, `header_text`, `hide_status`,
`hide_download_speed`, `hide_upload_speed`, `hide_torrent_list`, `default_sort`, `hide_sort`, `default_order`,
`hide_order`, `default_limit`, `hide_limit`, `hide_ratio`, `hide_eta`, `hide_header_eta`, `hide_seeding`,
`custom_colors`.

Not supported:

- `hide_add_torrent`, `default_download_dir`, `hide_delete_torrent`, `hide_delete_torrent_full` and the per-torrent
  start / stop / remove buttons. Those call the `transmission.*` services, which need the integration's
  config-entry id; plugins cannot read it. Use the Transmission web interface for those. SDK gap, see
  `GAPS-telemetry-b.md`.
- `force_status_newline` (the layout always fits the phone width).

The tap on a type label of the original cycles through the types; here the type is a menu. The entities are found
by name, a prefix of at least 4 characters (`sensor.<prefix>_<type>_torrents`, `_download_speed` / `_down_speed`, `_upload_speed` / `_up_speed`,
`_status`, `switch.<prefix>_turtle_mode`, `switch.<prefix>_switch`); the registry's translation keys that the
original also tries are not available to plugins.

## Permissions

- **The Transmission entities** with the default prefix `transmission` (read), and every `sensor.` / `switch.`
  entity that starts with the prefix you set in `sensor_entity_id` (read).
- **`switch.toggle`** for the turtle mode and the start / stop switches, on those entities.
