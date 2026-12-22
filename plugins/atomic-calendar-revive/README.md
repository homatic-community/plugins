# Atomic Calendar Revive

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [atomic-calendar-revive](https://github.com/totaldebug/atomic-calendar-revive) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [Atomic Calendar Revive](https://github.com/totaldebug/atomic-calendar-revive) (Total Debug): your
Home Assistant calendars as an event list (Event mode), a month grid with a day summary (Calendar mode), a grid with
the event titles in the cells (Inline) and a planner with a column per calendar. The card is
`custom:atomic-calendar-revive` and reads the same camelCase Lovelace config, so an existing card works as is for the
options marked "yes".

```yaml
type: custom:atomic-calendar-revive
name: Agenda
defaultMode: Event
maxDaysToShow: 7
showRelativeTime: true
entities:
  - entity: calendar.family
    color: "#ff6347"
    blocklist: Private|Conference
  - calendar.work
enableModeChange: true
```

Colours are `#hex`, `rgb()` / `rgba()` or the theme variables for text and primary colour; other CSS falls back to the
default. Event, Calendar and Inline modes share the options below; where an option names a view, it applies there.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `entities` | required | yes | Entity ids or objects; only `calendar.*` entities load events |
| `name` |  | yes | Card title; with `enableModeChange` a tap on it switches Event and Calendar mode |
| `maxDaysToShow` | `7` | yes | `0` shows only running events. SDK limit: at most 60 days |
| `maxEventCount`, `softLimit`, `showHiddenText`, `hiddenEventText` | `0` | yes |  |
| `showLocation` | `true` | yes | The location is plain text (the original links to a map; the app can't open links) |
| `showMonth` | `false` | yes | Month under the day in the date column |
| `showLoader` | `true` | partly | A text instead of an animation while loading |
| `showDate`, `dateFormat`, `offsetHeaderDate` | `false`, `LL` | yes | dayjs-style tokens (`D`, `DD`, `M`, `MMMM`, `YYYY`, `ddd`, ...) and the localized `L`, `LL`, `LLL`, `LLLL` |
| `startDaysAhead`, `showPastDaysOfWeek` | `0`, `false` | yes | Negative `startDaysAhead` shows earlier days |
| `showDescription`, `descLength`, `descSize`, `descColor`, `titleLength` | `false` | yes | HTML in descriptions is stripped to text |
| `showNoEventsForToday`, `showNoEventDays`, `noEventText`, `noEventsForNextDaysText`, `hideCardIfNoEvents` | `false` | partly | `hideCardIfNoEvents` renders nothing but the app still draws the empty card frame |
| `sortBy`, `allDayBottom` | `start` | yes | `start`, `milestone`, `none` |
| `disableEventLink`, `disableLocationLink`, `linkTarget`, `disableCalLink`, `disableCalMonthLink` |  | no | No links: the app can't open web addresses from a card (`url` actions are always denied). Tapping an event runs `tap_action` instead |
| `defaultMode`, `enableModeChange` | `Event`, `false` | yes | `Event`, `Calendar`, `Planner`, `Inline` |
| `refreshInterval` | `60` | yes | Seconds (at least 30); also reloaded after a reconnect |
| `showHours`, `showEndTime`, `showRelativeTime`, `showTimeRemaining`, `hoursOnSameLine`, `showAllDayHours` | `true`, `true`, `true`, `false`, `false`, `true` | yes |  |
| `showPrivate`, `showDeclined` | `true` | no | SDK gap: calendar events carry no visibility or attendee (declined) data, so nothing can be filtered on it |
| `hideDuplicates`, `hideFinishedEvents`, `dimFinishedEvents`, `finishedEventOpacity` | `false`, `false`, `true`, `0.6` | yes |  |
| `finishedEventFilter` | `grayscale(80%)` | no | CSS filter: only the opacity is applied |
| `showMultiDay`, `showMultiDayEventParts` | `false` | yes | Event and Planner mode; also per calendar for `showMultiDay` |
| `eventTitle` |  | yes | Card wide and per calendar |
| `compactMode`, `showAllDayEvents`, `showCalendarName`, `showEventIcon`, `showWeekNumber`, `showEventDate`, `showDatePerEvent`, `showTodayTomorrow`, `eventDateFormat` |  | yes | `showWeekNumber` shows ISO weeks (also the week column in Calendar mode); `eventDateFormat` default `ddd D MMM` |
| `language` | system | partly | Dates follow the value; texts are English and Hungarian |
| `fullDayEventText`, `untilText` | `All day`, `Until` | yes |  |
| `fullTextTime` | `true` | no | Not read by the original's hour text code (as far as its source shows); ignored here |
| `showCurrentEventLine`, `showProgressBar`, `showFullDayProgress` | `false`, `true`, `false` | yes | The line before the next event; the bar shows for running events today |
| `showCalNameInEvent`, `daysToSort`, `calEventIcon1`, `calEventIcon1Color`, `calEventIcon1Filter`, `calEventIcon2`, `calEventIcon2Color`, `calEventIcon2Filter`, `calEventIcon3`, `calEventIcon3Color`, `calEventIcon3Filter`, `blacklist`, `whitelist`, `locationFilter`, `removeDuplicates` |  | no | Declared in the original's types but not used by it (legacy keys) |
| `cardHeight` | `100%` | partly | A pixel value becomes a scrolling cap; percentages are ignored |
| `firstDayOfWeek`, `showLastCalendarWeek`, `calEventTime`, `calShowDescription` | `1`, `false`, `false`, `false` | yes | Calendar and Inline mode |
| `disableCalEventLink`, `disableCalLocationLink` |  | no | No links (see above) |
| `plannerDaysToShow`, `plannerRollingWeek` | `7`, `false` | yes | A column per calendar in a horizontally scrolling table |
| `nameColor`, `eventTitleColor`, `locationIconColor`, `eventBarColor`, `eventCalNameColor`, `progressBarColor`, `progressBarBackgroundColor`, `calGridColor`, `calDayColor`, `calWeekDayColor`, `calDateColor`, `defaultCalColor`, `calEventBackgroundColor`, `calActiveEventBackgroundColor` |  | yes | Colours as described above |
| `locationTextSize`, `eventCalNameSize` | `90` | yes | Percent of the standard text |
| `calEventBackgroundFilter`, `calActiveEventBackgroundFilter`, `calEventHolidayColor`, `calEventHolidayFilter` |  | no | CSS filters and the holiday tint have no equivalent |
| `tap_action`, `hold_action`, `double_tap_action` | `more-info`, `none`, `none` | partly | `more-info` (the calendar entity), `perform-action` / `call-service`, `navigate`, `none`; also per calendar. `toggle` works on any readable entity (the manifest allows `homeassistant.toggle`); `url` is never allowed |
| `card_mod` |  | no | Plugins don't take CSS or themes |
| `entities[].entity`, `entities[].name`, `entities[].eventTitle`, `entities[].color`, `entities[].showDescription`, `entities[].showHours`, `entities[].showMultiDay`, `entities[].maxDaysToShow`, `entities[].startTimeFilter`, `entities[].endTimeFilter` |  | yes | `name` may be a string or a list of `text` / `entity` parts; `area`, `device` and `floor` parts are dropped (SDK gap: no registry names) |
| `entities[].icon` | entity icon | yes | Shown in Calendar mode cells and before titles with `showEventIcon` |
| `entities[].blocklist`, `entities[].allowlist`, `entities[].blocklistLocation`, `entities[].allowlistLocation`, `entities[].titleReplace` |  | yes | Case-insensitive regular expressions on the original title (a broken pattern is ignored) |
| `entities[].fontSize`, `entities[].fontWeight` |  | yes | Numbers are points; `px` and `em` strings work; `%` strings are ignored |
| `Visual editor`, `Lovelace UI editor` |  | no | The app has no card editor for plugins |

## Permissions

- The calendars named in `entities`. `calendar` is a **sensitive domain** in Homatic, so the manifest lists it in
  `entities.sensitiveDomains` (shown separately in the consent sheet): the card exists to show your calendar events. It
  reads only the calendars you list (at most 16), only for the dates on screen, and never writes.
- Entities named in an action config (`tap_action.entity` and so on), and the services named in `tap_action`,
  `hold_action` and `double_tap_action` (card or calendar level) through `servicesFromConfig`; no fixed services.
- No history, templates or storage.

- Service `homeassistant.toggle`, so a `toggle` action works on any entity the card can read; no other fixed service.

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
