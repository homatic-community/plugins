# EPG Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> cards' documentation and configuration formats. It contains no code from [Lovelace EPG Card](https://github.com/yohaybn/lovelace-epg-card)
> (no licence published) or [EPG Card](https://github.com/agencetwogether/epg-card) (MIT). Credits and the original
> licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

Two Lovelace TV-guide cards are published as `custom:epg-card`; this plugin reads both configs.

**HomeAssistant-EPG** ([yohaybn/lovelace-epg-card](https://github.com/yohaybn/lovelace-epg-card), with the
[HomeAssistant-EPG](https://github.com/yohaybn/HomeAssistant-EPG) integration): per channel, the programme on
air with its progress and the next two.

```yaml
type: custom:epg-card
title: TV guide
entities:
  - sensor.epg_channel_1
  - sensor.epg_channel_2
```

**XMLTV EPG** ([agencetwogether/epg-card](https://github.com/agencetwogether/epg-card), with the
[XMLTV EPG](https://github.com/shadow578/homeassistant_xmltv-epg) integration): *Now*, *Next* and *Tonight* tabs,
the channel logo (`image.<channel>_icon`) and the programme picture (`image.<channel>_program_image_<tab>`).

```yaml
type: custom:epg-card
title: Programme TV
default_tab: current        # current | upcoming | primetime
show_progress: true
show_description: false
channels:
  - channel: tf1_fr
    number: 1
  - { channel: france_2_fr, name: France 2, number: 2 }
  - 6ter_fr
```

Not in this port: the horizontal timeline of the first card (`row_height`, `hour_width`): the app shows a
now / next list instead.

## Permissions

- **Entities from the card config**: the sensors in `entities`.
- **Entities starting with each channel's prefix** (`sensor.tf1_fr_…`, `image.tf1_fr_…`), the integration's sensors
  and pictures for the channels you list.
