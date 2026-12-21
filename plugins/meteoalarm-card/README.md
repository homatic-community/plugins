# Meteoalarm Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [MeteoalarmCard](https://github.com/MrBartusek/MeteoalarmCard) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [MeteoalarmCard](https://github.com/MrBartusek/MeteoalarmCard) (MrBartusek), card type
`custom:meteoalarm-card`: severe weather warnings as a coloured banner (yellow, orange, red) with an event icon and a
headline, from the warning entities of the weather warning integrations. No network access: everything is read from entity states and attributes.

```yaml
type: custom:meteoalarm-card
integration: meteoalarm
entities: binary_sensor.meteoalarm
override_headline: false
```

## Permissions

- The entities named in `entities` (a string, a list, or `{ entity }` objects). Nothing else: no services, history or storage.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `integration` | required | partly | `meteoalarm`, `meteofrance`, `dwd`, `env_canada`, `nina`, `burze_dzis_net`, `weatheralerts` are read. The original's per-integration parsers are not documented, so each one here is written from how that Home Assistant integration exposes its warnings (attribute names and levels as I know them); formats I couldn't verify against a live install are best effort: DWD and Burze.dzis.net levels, Environment Canada alert titles, the NINA severity mapping. Event types are guessed from the texts (English, German, French, Polish, Hungarian keywords) when the integration gives no type |
| `entities` | required | yes | |
| `override_headline` | `false` | yes | Use the generated headline instead of the integration's |
| `scaling_mode` | `headline_and_scale` | yes | `headline_and_scale`, `headline`, `scale`, `disabled`, with the same three candidate headlines (integration, long generated, short generated). The card measures text by an estimate of its width |
| `disable_swiper` | `false` | yes | With several warnings the card shows one at a time: swipe left or right, with a page indicator |
| `hide_caption` | `false` | yes | DWD only: the "Advance warning" / "Current warning" caption |
| `hide_when_no_warning` | `false` | partly | The card draws nothing; the dashboard's own card frame can still take some space (plugins can't remove it) |
| `ignored_levels` | `[]` | yes | `Yellow`, `Orange`, `Red` |
| `ignored_events` | `[]` | yes | All 21 event names of the original |
| Languages | | partly | English and Hungarian; the original's other 18 languages show English |
| CSS variables (`--red-level-color`, `--headline-font-size`, ...) and `card_mod` | | no | Plugins have no CSS; the colours are the card's defaults (light and dark mode follow the app) |

Missing `entities`, an unknown `integration`, unavailable entities and "no warnings" each show a message or the green "No warnings" banner.
