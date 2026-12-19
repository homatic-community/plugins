# Trash Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [hassio-trash-card](https://github.com/idaho/hassio-trash-card) (Apache-2.0). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [TrashCard](https://github.com/idaho/hassio-trash-card) (idaho): it reads your waste-collection
calendar(s) and shows which bin goes out next, as cards, chips or icons. The card is `custom:trash-card` and reads the
same Lovelace config, so an existing card works as is for the options marked "yes".

```yaml
type: custom:trash-card
entities:
  - calendar.waste
next_days: 7
day_style: counter
pattern:
  - { type: organic, label: Organic, icon: mdi:flower, color: light-green, pattern: braun }
  - { type: paper, label: Paper, icon: mdi:newspaper-variant-multiple-outline, color: indigo, pattern: blau }
  - { type: others, icon: mdi:dump-truck, color: purple }
```

Events are matched by their title (`summary`) against the `pattern` list; an event matching no pattern uses the
`others` entry. Only the next event per pattern is shown unless `event_grouping: false`.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `entities` | required | yes | Calendar entity ids (a single `entity` also works) |
| `pattern` | | yes | List of the fields below |
| `pattern[].type` | | yes | `organic`, `paper`, `recycle`, `waste`, `others`, `custom` |
| `pattern[].label` | event title | yes | |
| `pattern[].icon` | `mdi:trash-can` | yes | |
| `pattern[].color` | grey | yes | Home Assistant colour names (`light-green`, `deep-orange`...), plus `#rgb` / `#rrggbb` |
| `pattern[].pattern` | | yes | Case-insensitive "contains" test against the event title |
| `pattern[].pattern_exact` | `false` | yes | The whole title must be equal |
| `pattern[].picture` | | partly | Only `/local/...` files (the app loads them); other URLs fall back to the icon. SDK gap: remote image URLs |
| `layout` | `default` | partly | `vertical` stacks icon and text; `default` and `horizontal` are the same row layout (the original only uses `vertical` inside its items) |
| `fill_container` | `false` | no | Cards always fill the dashboard column; the option has no meaning in the app |
| `filter_events` | `false` | yes | Hide events that match no pattern (the `others` entry doesn't count) |
| `full_size` | `false` | yes | Without the card's inner margin |
| `drop_todayevents_from` | `10:00:00` | yes | `hh:mm[:ss]`; today's all-day events are hidden from then on |
| `use_summary` | `false` | yes | Event title instead of the pattern label |
| `hide_time_range` | `false` | yes | |
| `event_grouping` | `true` | yes | Only the next event per pattern (`others` per title) |
| `next_days` | `2` | partly | Capped at 60 days. SDK gap: a calendar window is at most 62 days (the original example uses 300) |
| `day_style` | `default` | yes | `default` (full date), `counter`, `weekday`, `custom` |
| `day_style_format` | `dd.MM.yyyy` | yes | Luxon-style tokens: `yyyy yy MMMM MMM MM M dd d EEEE EEE HH H hh h mm ss a`, quotes for literal text |
| `card_style` | `card` | yes | `card`, `chip`, `icon` |
| `alignment_style` | `left` | yes | Chips: `left`, `center`, `right`, `space` |
| `color_mode` | `background` | yes | `background` or `icon` |
| `items_per_row` | `1` | yes | Card style, 1 to 4 |
| `refresh_rate` | `60` | yes | Minutes, 5 to 1440; the calendar is also reloaded after a reconnect |
| `icon_size` | `40` | yes | Icon style, 16 to 64 points |
| `with_label` | `true` | yes | `false` shows the day text as the title |
| `location` | | yes | Only events whose location contains the text |
| `only_all_day_events` | `false` | yes | |
| `debug` | `false` | yes | A short list of counts and matched items instead of the original's copyable log |
| `name`, `title` | | yes | A heading above the items |
| `tap_action`, `hold_action` | `more-info` | no | Set by the original's defaults but never used by its items |
| Empty calendar | hidden | partly | The original hides the whole card; the app owns the card frame, so a short message is shown |
| Visual editor, `view_layout`, `index` | | no | The app has no card editor for plugins; the others are dashboard internals |
| Languages | | partly | English and Hungarian (follows the app language); dates use the system locale |

## Permissions

- The calendars named in `entities` (or `entity`). `calendar` is a **sensitive domain** in Homatic, so the manifest
  lists it in `entities.sensitiveDomains` (shown separately in the consent sheet): the card has to read the events of
  your calendar to know when the bins are collected. It reads only the calendars you name, only for the next
  `next_days` days, and never writes.
- No services, no history, no templates.

## Original license

The original project is Apache-2.0 licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
