# Week Planner Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [week-planner-card](https://github.com/FamousWolf/week-planner-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [Week Planner Card](https://github.com/FamousWolf/week-planner-card) (Rudy Gnodde / FamousWolf): your
calendars as one card per day for a week, a fortnight or a whole month, with coloured events, optional weather per day,
a calendar legend you can toggle, navigation and an event details sheet. The card is `custom:week-planner-card` and
reads the same Lovelace config, so an existing card works as is for the options marked "yes".

```yaml
type: custom:week-planner-card
calendars:
  - entity: calendar.family
    color: "#e6c229"
  - entity: calendar.work
    color: "#1a8fe3"
    name: Office
weather:
  entity: weather.home
  showTemperature: true
days: 7
showLegend: true
legendToggle: true
```

Day cards sit in columns by the card width, with the original's breakpoints (1 column below 640 points, 3 up to 1024,
5 up to 1280, 7 above; compact mode uses 2, 4, 7, 7); a phone shows one column. Dates and times use Luxon-style tokens
(`cccc d LLLL yyyy`, `HH:mm`). Colours are `#hex`, `rgb()` / `rgba()` or a few names; other CSS falls back to the default.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:week-planner-card` |
| `title` |  | yes |  |
| `days` | `7` | yes | A number (1 to 62) or `month`. SDK limit: a calendar window is at most 62 days |
| `maxEvents`, `maxDayEvents` | `0` | yes | `0` is no limit. A day over the limit ends with the "More events" text |
| `startingDay`, `startingDayOffset` | `today`, `0` | yes | `today`, `tomorrow`, `yesterday`, a weekday, `month`; with `days: month` and a weekday the weeks are aligned to it and days outside the month stay empty |
| `hideWeekend` | `false` | yes |  |
| `noCardBackground` | `false` | no | The card frame belongs to the app |
| `eventBackground` | card colour | yes | A colour the app can draw (`#hex`, `rgb()`, `rgba()`); CSS variables fall back to a light tint |
| `compact` | `false` | yes | Smaller spacing and text; also the compact column defaults |
| `updateInterval` | `60` | yes | Seconds (at least 30); also reloaded after a reconnect |
| `calendars` | required | yes | A list of entities or objects (below); only `calendar.*` entities load events |
| `texts` | `{}` | yes | Listed below |
| `actions` |  | partly | `actions.tap_action` runs when the card is tapped and then the event details don't open. `more-info`, `perform-action` / `call-service`, `navigate`, `none`; `toggle` works on any readable entity (the manifest allows `homeassistant.toggle`); `url` is never allowed |
| `weather`, `weather.entity`, `weather.useTwiceDaily`, `weather.showCondition`, `weather.showTemperature`, `weather.showLowTemperature`, `weather.roundTemperature` |  | yes | A tap on the weather opens the weather entity's more-info (unless `actions` is set) |
| `dayFormat` | number and weekday | partly | Luxon tokens; the original allows HTML there, here tags are stripped and `<br>` is dropped |
| `dateFormat`, `timeFormat`, `multiDayTimeFormat` | `cccc d LLLL yyyy`, `HH:mm`, `d LL HH:mm` | yes | Tokens: `yyyy yy MMMM MMM MM M LLLL LLL LL L cccc ccc c EEEE EEE E dd d HH H hh h mm m ss s a WW W`, quoted text in `'...'` |
| `locale` | `en` | yes | Any locale the system knows, for day and month names |
| `multiDayMode` | `default` | yes | `default`, `single`, `multiple` |
| `locationLink` | Google Maps search | no | The app can't open web addresses from a card (`url` actions are denied); the location is shown as text |
| `showTitle`, `showDescription`, `showLocation` | `true`, `false`, `false` | yes | Descriptions are shown as plain text (HTML stripped) |
| `hidePastEvents`, `hideAllDayEvents`, `hideDaysWithoutEvents`, `hideTodayWithoutEvents` | `false` | yes |  |
| `filter`, `filterText`, `replaceTitleText` |  | yes | Regular expressions (`filter`: removes events, `filterText`: removes text), `replaceTitleText` maps text to text; also per calendar |
| `combineSimilarEvents` | `false` | yes | Same start, end and title; extra colour bars for the other calendars |
| `showLegend`, `legendToggle` | `false` | yes |  |
| `columns`, `columns.extraLarge`, `columns.large`, `columns.medium`, `columns.small`, `columns.extraSmall` |  | yes | At most 7 columns are drawn |
| `showNavigation` | `false` | yes | Arrows page by `days` (by month in month view); the month name is shown |
| `showWeekDayText` | `true` | partly | With `false` a weekday header row is drawn only when 7 columns fit |
| `calendars[].entity`, `calendars[].name`, `calendars[].color`, `calendars[].icon`, `calendars[].filter`, `calendars[].filterText`, `calendars[].replaceTitleText`, `calendars[].hideInLegend`, `calendars[].initiallyHidden` |  | yes | `name` shows in the legend and the details sheet |
| `calendars[].eventTitleField` | `summary` | partly | Only `summary` exists in calendar events. SDK gap: other event fields aren't delivered; any other value hides the calendar's events |
| `texts.fullDay`, `texts.noEvents`, `texts.moreEvents`, `texts.today`, `texts.tomorrow`, `texts.yesterday`, `texts.sunday`, `texts.monday`, `texts.tuesday`, `texts.wednesday`, `texts.thursday`, `texts.friday`, `texts.saturday` | English or Hungarian (follows the app language) | yes | An empty `today` / `tomorrow` / `yesterday` shows the weekday |
| `card_mod`, `day and event CSS classes`, `data attributes` |  | no | Plugins don't take CSS |
| `Visual editor` |  | no | The app has no card editor for plugins |

## Permissions

- The calendars named in `calendars[].entity`. `calendar` is a **sensitive domain** in Homatic, so the manifest lists it
  in `entities.sensitiveDomains` (shown separately in the consent sheet): the card exists to show your calendar events. It
  reads only the calendars you list (at most 16), only for the dates on screen, and never writes.
- The `weather` entity named in `weather.entity` (daily or twice-daily forecast).
- Entities and services named in `actions.tap_action` (`servicesFromConfig`); no fixed services.
- No history, templates or storage.

- Service `homeassistant.toggle`, so a `toggle` action works on any entity the card can read; no other fixed service.

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
