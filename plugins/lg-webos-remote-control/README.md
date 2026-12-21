# LG WebOS Remote Control

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [LG-WebOS-Remote-Control](https://github.com/madmicio/LG-WebOS-Remote-Control) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [LG-WebOS-Remote-Control](https://github.com/madmicio/LG-WebOS-Remote-Control) (madmicio and
contributors): a remote for LG webOS TVs (the Home Assistant `webostv` integration) with a direction pad, keypad,
sources, sound output, app shortcuts, colour keys, volume, media keys and a channel pad. It reads the same Lovelace
config, so an existing `custom:lg-remote-control` works as is for the options marked "yes".

```yaml
type: custom:lg-remote-control
entity: media_player.lg_webos_smart_tv
name: Living room TV
ampli_entity: media_player.marantz_sr6010
color_buttons: enable
sources:
  - { name: Netflix, icon: 'mdi:netflix' }
  - { name: YouTube, icon: 'mdi:youtube-tv' }
keys:
  VOLUME_UP:
    service: media_player.volume_up
    data: { entity_id: media_player.soundbar }
```

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type`, `entity` | required | yes | The TV's `media_player` |
| `name` | no title | yes | A string, or `entity`, `area`, `floor` and `text` parts (Home Assistant's name parts). `device` and `parent_device` parts are empty: the SDK has no device registry |
| `mac` | | no | The original sends a Wake-on-LAN packet (`wake_on_lan.send_magic_packet`) which has no entity target; the app only allows service calls on readable entities. Power-on always uses `media_player.turn_on` (the TV's integration or an automation) |
| `broadcast_address`, `broadcast_port` | | no | Belong to `mac` |
| `ampli_entity` | | yes | While the TV's sound output is HDMI ARC or optical, volume +/- and the shown level use the receiver |
| `colors` | | yes | `buttons`, `texts` (or `text`), `background`, `border`: hex, `rgb()`, names, theme variables |
| `tv_name_color` | `primary` | yes | |
| `channels` | | partly | `number` and an `/local/` `image`; the original opens a browser_mod popup with a custom card, here a sheet. A tap plays the channel (`media_player.play_media`, type `channel`). Other image URLs show a TV icon |
| `sources` | Netflix, Prime Video, Disney+, DAZN | partly | `name` (exact source name) and `icon` (`mdi:*`). `disney`, `amazon`, `dazn`, `nowtv` are vendor logos the plugin can't draw: a generic icon and the name are shown |
| `color_buttons` | off | yes | Any value but `disable` shows RED, GREEN, YELLOW, BLUE |
| `dimensions.scale` | `1` | yes | Remote width 260 pt times the scale (0.5 to 1.5); buttons never get smaller than 40 pt |
| `dimensions.border_width` | `1px` | yes | |
| `keys.<KEY>.icon` | | yes | Every key of the original's list |
| `keys.<KEY>.style` | | partly | Only `color` and `background-color` (the app has no CSS) |
| `keys.<KEY>.service`, `data` | | yes | Replaces the action with its own data only; an `entity_id` in `data` is the call's target, else the TV. A `POWER` override applies to power on and off |
| Hold `+` / `-` | repeats | yes | Repeats while the finger is down (100-250 ms in the original, never faster than 150 ms / 250 ms for the receiver here) |
| Long press on `HOME` | quick menu | yes | `MENU` key |
| Sound output, source list | | yes | `webostv.select_sound_output`, `media_player.select_source` |
| Visual editor, `card_mod` | | no | The app has no card editor for plugins; no CSS |

Keys: `1`-`0`, `UP`, `DOWN`, `LEFT`, `RIGHT`, `ENTER`, `BACK`, `EXIT`, `RED`, `GREEN`, `YELLOW`, `BLUE`, `HOME`,
`CHANNELUP`, `CHANNELDOWN`, `MUTE`, `INFO`, `PLAY`, `PAUSE`, `STOP`, `REWIND`, `RECORD`, `FAST_FOWARD` (sic),
`POWER`, `VOLUME_UP`, `VOLUME_DOWN`.

## Permissions

- The TV (`entity`), the receiver (`ampli_entity`) and entities in `keys.*.data.entity_id`.
- `webostv.button`, `webostv.command`, `webostv.select_sound_output`, `media_player.turn_on`, `turn_off`,
  `volume_up`, `volume_down`, `select_source`, `play_media`.
- The services named in `keys.*.service` (never the ones the app always denies).

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
