# Digital Clock

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [lovelace-digital-clock](https://github.com/wassy92x/lovelace-digital-clock) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [lovelace-digital-clock](https://github.com/wassy92x/lovelace-digital-clock) (wassy92x): a card with
a large time line and a smaller date line. It reads the same Lovelace config (`type: custom:digital-clock`), so an
existing card works as is.

```yaml
type: custom:digital-clock
timeZone: Europe/Berlin
timeFormat: HH:mm:ss
dateFormat:
  weekday: long
  day: 2-digit
  month: short
```

The text is sized from the card width (`useLayout`) so the lines never wrap or truncate. The clock ticks every second
when a line shows seconds (or fractions of them), otherwise on the minute. Formatting uses `Intl` of the app's
JavaScript runtime; no other library is bundled.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:digital-clock` |
| `locale` | the app's language | yes | A BCP 47 code such as `de` or `en-GB`. An unknown code shows a message. Without it, the app's 12/24 hour setting decides the hour cycle (with it, the locale's own habit, as in the original) |
| `timeZone` | the device's zone | yes | An IANA name such as `Europe/Berlin`. The original uses the zone of your Home Assistant profile, which a plugin cannot read, so the device's zone is the default. An unknown name shows a message |
| `firstLineFormat` / `timeFormat` | `{ hour: '2-digit', minute: '2-digit' }` | yes | A string uses Luxon `toFormat` tokens (`HH:mm:ss`, `h:mm a`, `'literal'`, also the macros `t`, `tt`, `T`, `f`, `F`, ...). An object is passed to `Intl.DateTimeFormat` (the same options as Luxon's `toLocaleString`). `timeFormat` wins over `firstLineFormat` |
| `secondLineFormat` / `dateFormat` | `{ weekday: 'short', day: '2-digit', month: 'short' }` | yes | As above. `dateFormat` wins over `secondLineFormat` |

An empty or wrongly typed format falls back to the default. A format `Intl` rejects shows "The time or date format is
not valid."

## Permissions

None: the card reads no entities and calls no services.

## Differences from the original

- Fonts and colours come from the app (primary text for the time, secondary for the date), not from a Home Assistant theme.
- Luxon's locale data differs slightly from the runtime's `Intl` in rare cases (for example some abbreviations), so very exotic locales may print a different abbreviation.
