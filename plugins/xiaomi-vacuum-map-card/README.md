# Xiaomi Vacuum Map Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [lovelace-xiaomi-vacuum-map-card](https://github.com/PiotrMachowski/lovelace-xiaomi-vacuum-map-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [Lovelace Vacuum Map card](https://github.com/PiotrMachowski/lovelace-xiaomi-vacuum-map-card) (Piotr
Machowski): a robot vacuum's live map (a [Xiaomi Cloud Map Extractor](https://github.com/PiotrMachowski/Home-Assistant-custom-components-Xiaomi-Cloud-Map-Extractor)
camera or a `/local/` image) with map modes for zone cleaning, going to a point, room cleaning, predefined zones and
points and custom services, plus the vacuum's icons, menus and value tiles, presets and conditions. It reads the same
Lovelace config, so an existing `custom:xiaomi-vacuum-map-card` works as is for the options marked "yes".

```yaml
type: custom:xiaomi-vacuum-map-card
entity: vacuum.roborock_s5
map_source:
  camera: camera.xiaomi_cloud_map_extractor
calibration_source:
  camera: true
map_modes:
  - template: vacuum_clean_zone
  - template: vacuum_goto
  - template: vacuum_clean_segment
    predefined_selections:
      - id: 16
        outline: [[21000, 22000], [26000, 22000], [26000, 27000], [21000, 27000]]
        label: { text: Living room, x: 23500, y: 24500, offset_y: 18 }
        icon: { name: mdi:sofa, x: 23500, y: 24500 }
```

How it works in the app: the map is an `Image` of the camera (refreshed every 5 s while the vacuum cleans, every 30 s
otherwise). Its calibration points, rooms and pixel size come from the `xiaomi_map` integration profile. Selections are
drawn over the image at the calibrated positions; zones are drawn by **dragging**, points and path points are set by
**tapping**, and rooms, predefined zones and points are picked by tapping their outline, zone, icon or label. **Start**
sends the mode's service call with the original's `[[placeholders]]` filled in. A `ROOM` mode without
`predefined_selections` uses the camera's rooms (what the original's editor would generate).

## Supported vacuum platforms

Built-in templates are those of the original, limited to what the `xiaomi_map` profile allows:

| `vacuum_platform` | Templates that work | Not available |
| --- | --- | --- |
| `default`, `Xiaomi Miio` | `vacuum_clean_segment`, `vacuum_clean_zone`, `vacuum_clean_zone_predefined`, `vacuum_goto`, `vacuum_goto_predefined` | `vacuum_follow_path` (runs your `script.vacuum_follow_path`; write it as a custom map mode instead) |
| `Tasshack/dreame-vacuum` | `vacuum_clean_segment`, `vacuum_clean_zone`, `vacuum_clean_zone_predefined`, `vacuum_goto`, `vacuum_goto_predefined` | `vacuum_clean_point(_predefined)` and `vacuum_follow_path` (`dreame_vacuum.vacuum_clean_spot` / `vacuum_follow_path` aren't in the profile) |
| `humbertogontijo/homeassistant-roborock` | `vacuum_clean_segment` (`roborock.vacuum_clean_segment`) | zones and go-to (`roborock.vacuum_clean_zone`, `roborock.vacuum_goto` aren't in the profile) |
| `Roborock` (core), Valetudo, Viomi, miio2, MIoT, Neato, Roomba, Deebot, Wyze, `send_command`… | none built in | Their templates use `vacuum.send_command` or platform services outside the profile. Custom map modes with your own `service_call_schema` work |

The map is shown for every platform; unavailable templates are listed under the map with the reason.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:xiaomi-vacuum-map-card` |
| `title` | | yes | |
| `language` | app language | partly | `hu…` or `en`; other languages fall back to English (English and Hungarian are shipped) |
| `action_handler_id` | | partly | `fire-dom-event` actions with `xiaomi_vacuum_map_card` (`cleaning.start`, `internal_variable.set`, `map_mode.next`/`previous`/`set`, `repeats.increment`/`decrement`/`set`, `selection.clear`) work from this card's own icons and tiles. Other cards can't send events into a plugin |
| `additional_presets` | | yes | A preset picker; hidden presets (`conditions`) are left out |
| `preset_name` | | yes | |
| `entity` | required | yes | |
| `map_source.camera` | | yes | Needs the camera granted (sensitive domain) |
| `map_source.image` | | partly | Only files under `/local/`, and only with the Homatic addition `map_source.image_size: [width, height]` (pixels): plugins can't measure an image (SDK gap: `Image` doesn't report its size) |
| `map_source.crop` | none | no | `Image` can't crop or clip. SDK gap |
| `calibration_source.camera` | | yes | Through the `xiaomi_map` profile |
| `calibration_source.entity` + `attribute` | | yes | JSON in the state or the attribute |
| `calibration_source.calibration_points` | | yes | 3 points exact; 4 points as a least-squares affine fit (the original uses a perspective transform for 4) |
| `calibration_source.identity` | | yes | |
| `calibration_source.platform` | | no | Platform default calibrations aren't implemented; a message says so |
| `vacuum_platform` | `default` | partly | See the table above |
| `map_locked`, `two_finger_pan` | | no | No pinch-zoom or pan primitive. SDK gap |
| `icons` | generated | yes | All entry options: `icon`, `icon_id`, `tap_action`, `hold_action`, `double_tap_action`, `conditions`, `order`, `replace_config`, `remove`, `variables`, `menu_id`, `label`; `tooltip` is the VoiceOver label (no hover on a phone) |
| Menu icons (`type: menu`) | | yes | `entity`, `available_values_attribute`, `current_value_attribute`, `icon_mapping`, `value_translation_keys`, `tap_action` with `[[value]]`: a picker. Icons with that `menu_id` are added to it |
| Generated icons | | yes | Start, pause, stop, return to base, clean spot, locate (by supported features and state) and the fan speed menu |
| `append_icons` | `false` | yes | |
| `tiles` | generated | yes | All entry options: `label`, `entity`, `internal_variable`, `icon`, `icon_source`, `attribute`, `multiplier`, `precision`, `unit`, actions, `conditions`, `translations`, `tile_id`, `order`, `replace_config`, `variables`, `remove`; `tooltip` as VoiceOver label |
| Generated tiles | | partly | Status, battery, fan speed and the platform's attribute tiles (consumables for Xiaomi Miio, Dreame's cleaning values). Hold-to-reset of consumables no (`vacuum.send_command` isn't granted); core Roborock's sensor tiles no (found through the device registry) |
| `append_tiles` | `false` | yes | |
| `map_modes` | platform defaults | yes | Templates (see above) and custom modes; any template value can be overridden |
| `map_modes[].selection_type` | | yes | `MANUAL_RECTANGLE` (drag), `PREDEFINED_RECTANGLE`, `MANUAL_POINT`, `PREDEFINED_POINT`, `ROOM`, `MANUAL_PATH` (taps) |
| `map_modes[].service_call_schema` | | partly | `service`, `service_data`, `target` with every `[[…]]` placeholder and `\|[[jsonify]]`. `evaluate_data_as_template` and `\|[[jsonify_jinja]]` no: the app refuses templates in service data |
| `map_modes[].run_immediately`, `coordinates_rounding`, `max_selections`, `max_repeats`, `variables` | | yes | |
| `map_modes[].repeats_type` | `NONE` | yes | `NONE`, `INTERNAL`, `EXTERNAL`, `REPEAT` |
| `predefined_selections` | | yes | `zones`, `position`, `id`, `outline`, `icon`, `label` (with offsets), `variables`, `default_state` |
| `predefined_selections[].state_entity` | | partly | Starts selected while the entity is `on`; selecting doesn't write back to it |
| `activate`, `activate_on_switch` | | yes | An "Activate" button; run on preset switch when set |
| `conditions` (preset, icon, tile) | | yes | `entity`, `attribute`, `internal_variable`, `value`, `value_not` |
| `clean_selection_on_start` | `true` | yes | |
| `internal_variables` | | yes | Also as `[[name]]` placeholders |
| Visual editor, room/config generators | | no | The app has no card editor for plugins |

32 of 36 rows supported (25 fully, 7 partly).

## Permissions

- **Entities** at the documented config keys only (`entity`, `map_source.camera`, `calibration_source.entity`,
  icon/tile/condition entities, action targets, `state_entity`, the same inside `additional_presets`).
- **Camera** (sensitive domain, `sensitiveDomains: ["camera"]`): the map image *is* the camera's picture, so the camera
  named in `map_source.camera` must be readable. No other use.
- **Services**: the vacuum's own (`vacuum.start`, `pause`, `stop`, `return_to_base`, `clean_spot`, `locate`,
  `set_fan_speed`) and the map services the built-in templates use: `xiaomi_miio.vacuum_clean_segment`,
  `xiaomi_miio.vacuum_clean_zone`, `xiaomi_miio.vacuum_goto`, `roborock.vacuum_clean_segment`,
  `dreame_vacuum.vacuum_clean_segment`, `dreame_vacuum.vacuum_clean_zone`, `dreame_vacuum.vacuum_goto`. The app checks
  their data against the profiles (numeric segment ids ≤ 32, ≤ 5 zones, repeats 1–3, integer coordinates).
- **Services from the config**: `map_modes[].service_call_schema.service`, `icons[]`/`tiles[]` action services and
  `activate.service` (and in `additional_presets`), the services you wrote yourself; dangerous domains are never granted.
- **`xiaomi_map` profile**: the map camera's calibration points, rooms and image size.

## Original license

The original project is MIT licensed; its license is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
