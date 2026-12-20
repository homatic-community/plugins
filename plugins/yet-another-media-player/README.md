# Yet Another Media Player

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [yet-another-media-player](https://github.com/jianyu-li/yet-another-media-player) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [yet-another-media-player](https://github.com/jianyu-li/yet-another-media-player) (Jianyu Li): one
card for several media players with chips, artwork, controls, volume, source and group menus, a remote, a tiny bar and
custom actions. It reads the same Lovelace config (`custom:yet-another-media-player`), so an existing card works as is
for the options marked "yes". Search, the queue, lyrics and the other Music Assistant features need data the SDK can't
give plugins yet (see below).

```yaml
type: custom:yet-another-media-player
entities:
  - entity_id: media_player.kitchen
    name: Kitchen
    hidden_controls: [shuffle]
  - entity_id: media_player.living_room_tv
    remote_entity: remote.living_room_tv
actions:
  - name: Lamp
    icon: mdi:lamp
    service: light.toggle
    service_data: { entity_id: light.lamp }
control_layout: modern
volume_mode: stepper
```

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type`, `entities` | required | yes | Strings or objects (`entity_id`, `name`, per-entity options below) |
| `card_type` | `default` | partly | `default`, `tiny` (also `always_collapsed: tiny`), `players` (also `group_players`), `remote` and `search` work. `up_next` shows a note: the queue exists only as integration-specific services (`music_assistant.get_queue`, `mass_queue`), there is no generic `media_player` queue service |
| `template` | `custom` | partly | `tiny`, `dedicated_grouping`, `large_modern`, `crisp_clean`, `minimal_mini`, `normal_mini`, `quick_and_easy`, `huge_yamp` map onto the options this card has; `dedicated_search` doesn't work (search) |
| `volume_entity`, `follow_active_volume`, `sync_power` | | partly | A plain entity id; a template (`{% … %}` / `{{ … }}`) isn't evaluated (the player itself is used). The volume entity can be a player |
| `group_volume` | `true` | yes | `false` keeps that player out of group volume changes (the others follow the main player by the same amount) |
| `entity_volume_mode`, `entity_volume_step`, `volume_mode`, `volume_step` | `slider` | yes | `slider`, `stepper`, `hidden`. The press-and-hold overlay of the stepper is `hold_title_for_volume` here (long press on the title) |
| `hold_title_for_volume` | `false` | yes | A sheet with a big volume slider |
| `remote_entity`, `remote_platform`, `remote_commands` | | yes | A remote overlay (the menu, or `card_type: remote`) with up, down, left, right, select, back, home, menu, power. Android TV remotes get DPAD key names |
| `hidden_controls`, `hidden_remote_buttons`, `hidden_menu_options` | | yes | Lists of control / button / menu names; template (Jinja / JavaScript) forms aren't evaluated |
| `disable_auto_select` | `false` | yes | The card switches to the first playing player unless it is disabled; a chip you choose stays selected |
| `show_chip_row` | `auto` | yes | `auto`, `always`, `in_menu`, `in_menu_on_idle` |
| `dim_chips_on_idle` | `true` | yes | |
| `always_show_quick_group` | `false` | yes | Double tap a chip for quick grouping (plus / minus buttons, star = main player) |
| `collapse_on_idle`, `always_collapsed` | | yes | `standard`, `mini` (no artwork), `tiny`; legacy booleans work |
| `disable_mini_menu`, `expand_on_search`, `hide_menu_player`, `hide_reorder_progress` | | no | Belong to menus the card doesn't have (search, queue) or to its web layout |
| `display_timestamps`, `alternate_progress_bar`, `adaptive_controls`, `control_layout`, `swap_pause_for_stop`, `show_album`, `details_alignment` | | yes | The progress bar seeks on release. `adaptive_controls` and `adaptive_text` have no effect: sizes follow the app's text size |
| `font_color` | | yes | Hex, `rgb()`, names; templates aren't evaluated |
| `appearance`, `match_theme`, `card_height`, `background_fade`, `menu_artwork_gradient`, `adaptive_text`, `hide_active_entity_label`, `card_mod` | | no | The app themes the card; no CSS |
| `background_image`, `background_fit` | | partly | `/local/` files only (other URLs and gradients can't be drawn) |
| `artwork_object_fit` | `cover` | partly | `cover` / `fill` fill the frame, `contain` and `scaled-*` fit it, `no_artwork` hides it; `artwork_position`, `extend_artwork`, `disable_artwork_gradient`, `background_position` no |
| `artwork_hostname` | | no | Plugins don't load artwork themselves; the app does |
| `media_artwork_overrides` | | partly | Rules by `title`, `artist`, `album`, `content_id`, `channel`, `app_name`, `content_type` (`*_regexp` too) or `entity`, `missing_art` / `missing_art_url`; only `/local/` images |
| `idle_image`, `show_idle_artwork_when_not_playing` | | partly | `/local/` images only, shown while the player is idle; `idle_timeout_ms` is ignored (idle = not playing) |
| `actions` (and per-entity `actions`) | | partly | `name`, `icon`, `service` + `service_data` / `data` / `target`, `placement` (`chip`, `menu`, `hidden`; `in_menu` too), `card_trigger` (`tap`, `hold`, `double_tap` on the artwork, `swipe_left`, `swipe_right`), `menu_item` (`source`, `group-players`, `more-info`, `main-menu`, `search`), `action` (`navigate` to app paths, `sync_selected_entity` + `sync_entity_helper`, `prev_entity`, `next_entity`), `script_variable`. No: `replace_*` placements, `navigation_path` URLs / new tab, `select_entity`, `toggle_*` actions, `transfer_queue`, templates in service data (the app denies them) |
| `music_assistant_entity` | | yes | The player that is searched (it needs the `media_player.search_media` feature) |
| `search_results_limit`, `search_view` (`list`, `card`, `card_minimal`), `search_card_columns`, `default_search_filter`, `dismiss_search_on_play`, `hidden_filter_chips`, `idle_screen: search` | | yes | Search uses `media_player.search_media`; results play with `media_player.play_media`. Thumbnails of results are icons (plugins can't load remote images) |
| `search_results_sort`, `keep_filters_on_search`, `default_search_favorites`, `pin_search_headers`, `disable_autofocus`, `hide_search_headers_on_idle`, `idle_screen: search-recently-played` / `search-next-up` | | no | No server-side sorting, favorites or recently played via `search_media`; the others are web layout |
| `queue_controls_style`, `disable_mass_queue`, `prefer_ma_metadata`, `transfer_queue`, `hide_reorder_progress` | | no | The queue (Up Next, reorder, transfer) is only offered by integration-specific services (`music_assistant.get_queue`, `mass_queue`); there is no generic `media_player` queue service, and the app has no Music Assistant-specific profile for it |
| `lyrics_*`, `always_show_lyrics`, `lrclib_url` | | no | Lyrics come from Music Assistant or an internet service; plugins have no network access |
| `lock_screen_controls`, `full_screen` | | no | Browser features (Media Session API, window overlay) |
| `show_player_search`, `auto_add_playing_entities`, `auto_add_exclude` | | no | They need every media player of the home; this card only reads the ones named in its config (a deliberate, smaller permission) |
| Languages | | partly | English and Hungarian |
| Visual editor and its search | | no | The app has no card editor for plugins |

## Permissions

- The players named in `entities` (and `volume_entity`, `remote_entity`, action targets and `sync_entity_helper`).
- `media_player.media_play`, `media_pause`, `media_stop`, `media_next_track`, `media_previous_track`, `media_seek`,
  `volume_set`, `volume_mute`, `shuffle_set`, `repeat_set`, `select_source`, `join`, `unjoin`, `turn_on`, `turn_off`,
  `search_media`, `play_media`, `remote.send_command` and `input_text.set_value`.
- The services named in `actions[].service` (never the ones the app always denies).
- 512 bytes of storage for the selected player.

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
