# Advanced Camera Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [advanced-camera-card](https://github.com/dermotduffy/advanced-camera-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [Advanced Camera Card](https://github.com/dermotduffy/advanced-camera-card) (Dermot Duffy, formerly
Frigate Card): live camera views with a menu, camera switching and a grid, PTZ controls, picture elements, and — for
[Frigate](https://frigate.video) cameras — clips and snapshots in a gallery and a viewer. It reads the same Lovelace
config, so an existing `custom:advanced-camera-card` (or `custom:frigate-card`) works as is for the options marked "yes".

```yaml
type: custom:advanced-camera-card
cameras:
  - camera_entity: camera.front_door
    triggers:
      entities: [binary_sensor.front_door_person_occupancy]
  - camera_entity: camera.garden
  - camera_entity: camera.garage
    live_provider: image
view:
  triggers:
    show_trigger_status: true
    actions: { trigger: live }
menu:
  style: overlay
live:
  controls:
    thumbnails: { mode: below }
```

How it works in the app: the live view is an `Image` with `live`, which the app plays with its own camera player
(HLS when the camera can stream, else MJPEG, muted, paused off screen). Frigate events come from the `frigate`
integration profile, for the card's cameras only; their thumbnails, snapshots and clips are loaded by the app
(`Image frigateEvent`). Swipe left or right over the live view to change camera.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:advanced-camera-card`, `custom:frigate-card` |
| `cameras[].camera_entity` | required | yes | Needs the camera granted (sensitive domain) |
| `cameras[].id`, `title`, `icon`, `hide` | | yes | Title and icon default to the entity's |
| `cameras[].live_provider` | `auto` | partly | `image` shows snapshots (every `image.refresh_seconds`, at least 5 s); every other provider (`ha`, `go2rtc`, `webrtc-card`, `jsmpeg`) uses the app's player |
| `cameras[].frigate.camera_name`, `client_id`, `labels`, `zones` | from the entity | yes | Taken from the Frigate camera's `camera_name` / `client_id` attributes; the app only answers for cameras that really are those Frigate cameras |
| `cameras[].frigate.url` | | no | Opening the Frigate UI (`camera_ui`) isn't possible: plugins can't open URLs |
| `cameras[].triggers.entities` | | yes | `motion`/`occupancy` (found through the entity registry) no: list the binary sensors |
| `cameras[].ptz` | | yes | `actions_left/right/up/down/zoom_in/zoom_out/home` (and `_start`/`_stop` for continuous moves) and `presets`. Frigate cameras without them get Frigate's PTZ (`frigate.ptz`, moving while held) and Frigate's presets |
| `cameras[].dependencies`, `engine`, `go2rtc`, `image.url`, `webrtc_card.url` | | no | |
| `view.default` | `live` | partly | `live`, `clips`, `snapshots`, `clip`, `snapshot`, `image`; `recordings`, `recording`, `timeline`, `media`, `diagnostics` show live |
| `view.triggers.show_trigger_status` | `false` | yes | A red frame on triggered cameras |
| `view.triggers.actions.trigger` / `untrigger` | `default` / `none` | partly | `live`, `default`, `none`; `media` acts like `default` |
| `view.camera_select`, `interaction_seconds`, `default_reset`, `keyboard_shortcuts` | | no | |
| `menu.style` | `hidden` | yes | `hidden`, `overlay`, `outside`, `none`; `hover` and `hover-card` act like `overlay` (no hover on a phone) |
| `menu.position`, `alignment`, `button_size` | `top`, `left`, 40 | yes | |
| `menu.buttons.<button>.enabled`, `priority`, `icon` | | partly | `frigate`, `cameras`, `display_mode`, `live`, `clips`, `snapshots`, `image`, `ptz_controls`, `ptz_home`, `fullscreen`, `expand` (both open a full-width sheet). Not available: `substreams`, `recordings`, `download`, `camera_ui`, `timeline`, `media_player`, `microphone`, `play`, `mute`, `screenshot` |
| `live.display.mode`, `grid_columns` | `single` | yes | Grid cells open their camera |
| `live.controls.next_previous.style` | `chevrons` | partly | `thumbnails` shows chevrons |
| `live.controls.thumbnails.mode`, `size`, `events_media_type` | `none` | yes | Frigate events of the camera above, below, left or right of the live view; tap opens the viewer |
| `live.controls.thumbnails.show_details`, `show_*_control` | | no | Label and time are always shown |
| `live.controls.title.mode` | `popup-bottom-right` | partly | The position is used; the title stays instead of popping up; `none` hides it |
| `live.controls.ptz.mode`, `position`, `orientation`, `hide_pan_tilt`, `hide_zoom`, `hide_home` | `auto` | yes | |
| `live.auto_play`, `auto_pause`, `auto_mute`, `auto_unmute`, `preload`, `lazy_load`, `draggable`, `zoomable`, `transition_effect` | | no | The app plays while visible and always muted |
| `media_gallery.controls.thumbnails.size` | 100 | yes | The Homatic addition `limit` (1–100, default 50) caps the events loaded |
| `media_gallery.controls.filter` | | no | |
| `media_viewer.*` | | no | The viewer has previous/next, back and the favourite star; clips play with the player's own controls |
| `image.mode`, `url`, `entity`, `refresh_seconds` | `camera` | partly | `url` only for files under `/local/`; `screensaver` shows an icon |
| `dimensions.aspect_ratio`, `height` | `16:9` | partly | Ratios like `16:9` / `4 / 3` and px heights; `aspect_ratio_mode` is always static |
| `dimensions.layout.fit` | `cover` | partly | `contain` fits, everything else fills |
| `elements` | | partly | `custom:advanced-camera-card-menu-icon`, `-menu-state-icon` (and the `frigate-card-` names), `state-icon`, `state-label`, `state-badge`, `icon`, `service-button`, `conditional` and `custom:advanced-camera-card-conditional` with `view`, `camera` and `state` conditions; placed by `style.left`/`top` percentages |
| Card actions (`fire-dom-event` / `custom:advanced-camera-card-action`) | | partly | `default`, `live`, `clips`, `snapshots`, `image`, `clip`, `snapshot`, `camera_select`, `menu_toggle`, `fullscreen`, `expand`, `display_mode_select`, `ptz_controls` from the card's own elements |
| `status_bar`, `overrides`, `profiles`, `performance`, `remote_control`, `folders`, `card_mod`, `debug` | | no | |

## Permissions

- **Cameras** (sensitive domain, `sensitiveDomains: ["camera"]`): the cameras in `cameras[]`.
- **Entities from the config**: trigger sensors, element entities, PTZ targets and `image.entity`.
- **Services**: `frigate.ptz` (on the card's cameras) and `homeassistant.toggle` (menu state icons); services you
  wrote into PTZ actions and elements (`servicesFromConfig`; dangerous domains are never granted).
- **`frigate` profile**: Frigate events of the card's cameras and marking them as favourites.

## Original license

The original project is MIT licensed; its license is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
