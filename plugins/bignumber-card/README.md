# Big Number Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [bignumber-card](https://github.com/custom-cards/bignumber-card) (Apache-2.0). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [bignumber-card](https://github.com/custom-cards/bignumber-card) (custom-cards): a sensor value as a big
number, with severity colours and a fill bar behind it. It reads the same Lovelace config
(`type: custom:bignumber-card`). The original is Apache-2.0 licensed; this port is MIT.

```yaml
type: custom:bignumber-card
title: Humidity
entity: sensor.outside_humidity
scale: 30px
from: bottom
min: 0
max: 100
hideunit: true
color: '#000000'
bnStyle: 'var(--label-badge-blue)'
round: 1
severity:
  - value: 70
    bnStyle: 'var(--label-badge-green)'
  - value: 90
    bnStyle: 'var(--label-badge-yellow)'
  - value: 100
    bnStyle: 'var(--label-badge-red)'
    color: '#FFFFFF'
```

Tapping the card opens the entity's more-info sheet.

## Permissions

- The entity named in `entity`.
- No services, no history, no storage. The tap opens the app's more-info sheet.

## Options

| Option | Supported | Notes |
| --- | --- | --- |
| `entity`, `attribute`, `title` | yes | |
| `scale` | yes | `50px` by default; `px`, `rem` and `em`. The number is limited to 96 pt, the app's text size limit |
| `color`, `bnStyle` | yes | Hex, `rgb()`, a few CSS names and the theme variables (`var(--label-badge-green)`, `var(--primary-text-color)` and similar) |
| `min`, `max`, `from` | yes | `left` (default), `right`, `top`, `bottom`. The fill is drawn semi-transparent so the number stays readable |
| `severity` (`value`, `bnStyle`, `color`) | yes | The first entry whose `value` is at least the number |
| `hideunit`, `round`, `opacity` | yes | `opacity` is the unit's opacity (default 0.5) |
| `noneString` | yes | Shown when the value isn't a number |
| `noneCardClass`, `noneValueClass`, `style` (card-mod) | no | CSS classes don't exist in the app |

A missing or unknown entity shows a message.
