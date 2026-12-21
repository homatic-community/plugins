# Firemote

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [HA-Firemote](https://github.com/PRProd/HA-Firemote) (GPL-3.0). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).
>
> Like the original, this plugin is licensed under **GPL-3.0** (the full text is in `LICENSE-ORIGINAL`), unlike
> the rest of this repository (MIT).

A native port of [HA-Firemote](https://github.com/PRProd/HA-Firemote) (PRProd): a remote control for Amazon Fire,
Chromecast, Homatics, NVIDIA Shield, onn., Xiaomi (Android Debug Bridge), Apple TV and Roku, with app launchers, HDMI
inputs, custom launchers and button overrides. It reads the same Lovelace config (`custom:firemote-card`), so an
existing card works as is for the options marked "yes". The remote is drawn natively from plain buttons (no pictures
of the vendors' remotes).

```yaml
type: custom:firemote-card
entity: media_player.fire_tv_192_168_1_30
device_family: amazon-fire
device_type: fire_tv_4_series
android_tv_remote_entity: remote.fire_tv      # optional, faster and more reliable
app_launch_1: prime-video
app_launch_2: netflix
app_launch_3: hdmi_1
hdmi_1: Cable
button_overrides:
  mute-button:
    action: media_player.volume_mute
    target: { entity_id: media_player.receiver }
    data: { is_volume_muted: true }
scale: 90
```

## How the buttons reach the device

- Android-based families: `remote.send_command` with the key code on the Android TV Remote entity when
  `android_tv_remote_entity` is set, else `androidtv.adb_command` (`input keyevent …`) on `entity`.
- Apple TV and Roku: `remote.send_command` on `apple_tv_remote_entity` / `roku_remote_entity`; power through the
  media player (`media_player.turn_on` / `turn_off`).
- Launchers: Android `monkey -p <package>` (adb), Apple TV / Roku `media_player.select_source` with the app name.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type`, `entity` | required | yes | `entity: none` for a remote made only of overrides and custom launchers |
| `device_family` | | yes | `amazon-fire`, `apple-tv`, `chromecast`, `homatics`, `nvidia-shield`, `onn`, `roku`, `xiaomi`, `none` |
| `android_tv_remote_entity`, `apple_tv_remote_entity`, `roku_remote_entity` | | yes | The Apple TV and Roku remote entities are required for their families |
| `device_type` | | partly | Accepted; the model only picks the original's remote picture, which isn't drawn here: every family has one layout |
| `defaultRemoteStyle_override` | | no | The 30 styles are drawings of physical remotes (artwork) |
| `compatibility_mode` | `default` | partly | Accepted. The `event0`..`event13` modes send raw `sendevent` shell input for the d-pad and power; this plugin always sends key events |
| `app_launch_1`, `app_launch_2`, ... | | partly | About 20 apps by their ids (`netflix`, `prime-video`, `youtube`, `spotify`, `plex`, `kodi`, `apple-appstore`, ...), `hdmi_1`..`hdmi_4`, `function-<button>` (runs a button, e.g. `function-mute`), `customlauncher <name>`, or an Android package name. The original knows far more apps (and their pictures); others show the id and are sent as an app name on Apple TV / Roku |
| `hdmi_1` .. `hdmi_4` | | yes | The name on the HDMI button (8 characters) |
| `scale` | `100` | yes | Percent, 50 to 150 |
| `custom_launchers` | | partly | `friendly_name`, `label`, `icon`, `color`, `background`, `action` + `target` + `data`. `script` (a script by name) and `image_path` URLs are not supported: the app only allows `domain.service` calls on readable entities and loads only `/local/` images (`image_path` under `/local/` works) |
| `button_overrides` | | partly | `action` + `target` + `data`, and `hidden: true`, for every button name of the original. `script` is not supported (same reason as above) |
| `visible_name_text`, `name_position`, `visible_name_text_color` | | yes | `hidden`, `top`, `bottom` |
| `show_version_number` | `false` | yes | Shows this plugin's version |
| `hide_button_highlights` | `false` | yes | The power and play / pause buttons light up when the device is on / playing |
| `use_theme_background`, `hide_button_group_frame`, `useCustomSkin`, `skin` | | yes | Background and group frames of the remote |
| `show_media_controls` | `false` | yes | Rewind and fast forward on the Chromecast remote |
| `dpad_style` | | no | Artwork of the original's AL1 / AL2 d-pad |
| keyboard button (`keyboard-button`) | | partly | Not part of any family layout; add it through `button_overrides.keyboard-button: {}` (any value): a sheet to type text, sent as `input text` (Android) or `Lit_` commands (Roku) |
| Hold to repeat (d-pad, volume, channel) | | yes | Hold a button and it repeats until you lift the finger |
| Long press actions (power long press, voice) | | no | Not part of any layout here |
| Visual editor | | no | The app has no card editor for plugins |

## Permissions

- The media player (`entity`), the remote entities, and the targets of custom launchers and overrides.
- `androidtv.adb_command`, `remote.send_command`, `media_player.select_source`, `media_player.turn_on`,
  `media_player.turn_off`.
- The services named in `custom_launchers[].action` and `button_overrides.*.action`.

## Original license

The original project is licensed GPL-3.0; its full text is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code; being a derivative in spirit of the same card, it is released under the
same licence.
