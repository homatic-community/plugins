# Radio Picker Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [Radio Picker Card](https://github.com/JUDESTRAHM/lovelace-radio-picker-card) (MIT License). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [Radio Picker Card](https://github.com/JUDESTRAHM/lovelace-radio-picker-card) (JUDESTRAHM): pick a
speaker, tap a station and it plays there. It reads the same Lovelace config (`type: custom:radio-picker-card`, and
the old `custom:jukebox-card`, whose options are the same).

```yaml
type: custom:radio-picker-card
title: Radio
media_content_type: audio/mp4   # sent with play_media
show_volume: true
show_mute: true
show_stop: true
entities:
  - media_player.kitchen
  - entity: media_player.patio
    name: Outside
links:
  - name: Radio Swiss Jazz
    url: http://stream.srg-ssr.ch/m/rsj/mp3_128
  - name: Station with its own type
    url: http://example.com/stream
    media_content_type: audio/mpeg
```

The first speaker that is playing is selected when the card loads, otherwise the first one. Speakers Home Assistant
does not know are left out with a short note. Speakers that report no volume get no slider and mute button.
`stations` works as another name for `links`.

## Permissions

- **The speakers in `entities`** (read their state, volume and the playing stream).
- **`media_player.play_media`, `volume_set`, `volume_mute`, `media_stop`** on the selected speaker.
