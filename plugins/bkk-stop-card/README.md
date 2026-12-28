# BKK Stop Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [bkk-stop-card](https://github.com/amaximus/bkk-stop-card) (no licence stated). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).
>
> The original repository states no licence; this port is MIT, written only from the public documentation and the card's behaviour.

A native port of the card of [bkk_stop](https://github.com/amaximus/bkk_stop) (amaximus): the vehicles that leave a
Budapest (BKK) stop soon, with their route, destination and the time left. It reads the same Lovelace config
(`type: custom:bkk-stop-card`).

```yaml
type: custom:bkk-stop-card
entity: sensor.bkk7u
name: Deák tér          # replaces the stop name
hide_in_mins: false     # "in 4 mins"
hide_at_time: true      # "at 12:34" (scheduled)
hide_predicted_at_time: true   # false: estimated time with "(est.)"
max_items: 5            # 0 = all
layout_bpgo: false      # Budapest GO look: coloured route badge and minutes
```

## Options

| Option | Default | Supported |
| --- | --- | --- |
| `entity` | required | yes |
| `hide_in_mins` | `false` | yes |
| `hide_at_time` | `true` | yes |
| `hide_predicted_at_time` | `true` | yes (estimated time shown when `false`; scheduled time when no estimate exists) |
| `max_items` | `0` | yes |
| `name` | stop name | yes |
| `layout_bpgo` | `false` | yes |

The refresh button calls `bkk_stop.refresh` for the sensor. Night buses (route `6` and `9xx`) get the black
Budapest GO badge, like the original.

## Permissions

- **The `entity` from the card config** (the `bkk_stop` sensor, read).
- **`bkk_stop.refresh`**, for the refresh button, on that sensor only.
