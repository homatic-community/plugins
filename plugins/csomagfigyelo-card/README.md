# Magyar csomagfigyelő

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [Magyar csomagfigyelő](https://github.com/christophv32/ha-csomagfigyelo) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of the card of [Magyar csomagfigyelő](https://github.com/christophv32/ha-csomagfigyelo)
(christophv32), the integration that reads the Hungarian couriers' e-mails: what arrives today and in which time
window, where a parcel waits and until when, what is on the way, and the parcels you sent. It reads the same
Lovelace configs (`type: custom:csomagfigyelo-card`, `custom:csomagfigyelo-feladott-card`).

```yaml
type: custom:csomagfigyelo-card
title: Csomagjaim
sent: true             # the sent parcels below
design: szines         # szines (courier colours) | tema
timeline: true         # today's time windows on a line
hide_empty: false
max: 10
mailboxes: [en@pelda.hu]   # only these mailboxes' parcels
entity: sensor.csomagfigyelo_csomagok   # only if the integration's sensors were renamed
```

```yaml
type: custom:csomagfigyelo-feladott-card
title: Feladott csomagjaim
design: szines
hide_empty: true
max: 10
```

Not in this port: copying the parcel number, the courier's tracking page and taking a parcel off the list (the
app doesn't let plugins open web pages, use the clipboard, or call `csomagfigyelo.atvettem`, which names no entity).
A tap opens the sensor instead.

## Permissions

- **The integration's sensors** `sensor.csomagfigyelo_csomagok` / `…_feladott_csomagok` (Hungarian install) and
  `sensor.csomagfigyelo_parcels` / `…_sent_parcels` (English install), which hold the parcel list.
- **`entity` from the card config**, for renamed sensors.
