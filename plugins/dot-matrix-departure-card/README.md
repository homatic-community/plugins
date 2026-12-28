# Dotmatrix Departure Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [dot-matrix-departure-card](https://github.com/szbence7/dot-matrix-departure-card) (MIT License). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [dot-matrix-departure-card](https://github.com/szbence7/dot-matrix-departure-card) (szbence7): a
departure board like the passenger information displays at Budapest stops. It reads the same Lovelace config
(`type: custom:dot-matrix-departure-card`) and the same data: a sensor of the
[Budapesti Indulások](https://github.com/szbence7/ha-budapest-departures) integration, or any sensor with a
`departures` attribute.

```yaml
type: custom:dot-matrix-departure-card
entity: sensor.templom_ter_ny_kovetkezo_indulas
title: Buszom haza
show_title: true
rows: 6
color: "#ff8800"
route_colors: true
show_alerts: true
background: true
empty_text: NINCS JÁRAT
```

## Options

| Option | Default | Supported |
| --- | --- | --- |
| `entity` | required | yes |
| `title`, `show_title` | stop name and direction | yes |
| `rows` | `6` | yes (1 to 12) |
| `color` | `#ff8800` | yes (`#rrggbb`; other CSS colour names are not parsed) |
| `route_colors` | `false` | yes (the `color` of each departure, not for night buses) |
| `show_alerts` | `true` | yes (the sensor's `alert` attribute, shown as a bar) |
| `background` | `true` | yes (black display; off: no fill) |
| `empty_text` | `NINCS JÁRAT` | yes |
| `scroll_speed` | `23` | no, long destinations wrap to two lines instead of scrolling |
| `columns` | auto | no (the size follows the text size) |

The dot-matrix lettering, scrolling and the blinking of the departing vehicle are drawings the app cannot animate;
the text is set in the LED colour on the black display and the imminent departure is shown bold with a dot.
The editor's stop search needs the internet and is not part of the plugin.

## Permissions

- **The `entity` from the card config** (read).
