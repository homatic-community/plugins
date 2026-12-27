# Pollen HU Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [pollen-hu-card](https://github.com/amaximus/pollen-hu-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [pollen-hu-card](https://github.com/amaximus/pollen-hu-card) (Atticus Maximus): Hungarian pollen
levels from the [Pollen Information Hungary](https://github.com/amaximus/pollen_hu) integration. It shows the
pollens whose concentration level is above `above_level`, each with a colour-coded icon, its proper name
(Hungarian or English, following the app language) and level. It reads the same Lovelace config
(`type: custom:pollen-hu-card`).

```yaml
type: custom:pollen-hu-card
title: Pollenek            # default "Pollens" (localised); "" hides it
sensor_name: pollen_hu     # the sensor is sensor.<sensor_name>
above_level: 1             # show pollens above this level (default 2)
no_pollens_label: Nincs pollen
```

| Level | Meaning | Colour |
| --- | --- | --- |
| 0 | not present | grey |
| 1 | low | green |
| 2 | medium | yellow |
| 3 | high | orange |
| 4 | very high | red |

The integration reports -1 (no data) between November and February; the card then shows the no-pollens label.
Tap the card for the sensor's details.

## Differences from the original

- **Sensor access.** Homatic grants a card only the entities its config names. `sensor.pollen_hu` (the
  integration's default name) is always readable. With another sensor name, write the full id:
  `sensor_name: sensor.pollen_adatok`, or add `entity: sensor.pollen_adatok`. A bare custom name like
  `sensor_name: pollen_adatok` shows a hint instead of the pollens.
- Pollen names are shown properly (`Parlagfű`, `Ragweed`) instead of the integration's unaccented keys
  (`parlagfu`), with the level under each name. Items wrap into rows to fit the card width.

## Permissions

- `entities`: the sensor named by `entity` / `sensor_name` (when written as a full id), and `sensor.pollen_hu`.
