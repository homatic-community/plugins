# Logbook Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [logbook-card](https://github.com/royto/logbook-card) (GPL-3.0). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).
>
> Like the original, this plugin is licensed under **GPL-3.0** (the full text is in `LICENSE-ORIGINAL`), unlike
> the rest of this repository (MIT).

A native port of [logbook-card](https://github.com/royto/logbook-card) (royto): the history of one entity
(`custom:logbook-card`) or several (`custom:multiple-logbook-card`) as a list of states, each with its start, end and
duration, an icon, optional attributes and your own labels. It reads the same Lovelace config, so an existing card works
as is for the options marked "yes".

```yaml
type: custom:logbook-card
entity: light.hall
hours_to_show: 48
hidden_state:
  - unknown
state_map:
  - value: "on"
    label: Lit
    icon: mdi:lightbulb-on
    icon_color: "#ffc107"
attributes:
  - value: brightness
    label: Level
duration:
  largest: 2
```

The entries come from the entity's recorded history (state, start and end of each state, like the original), read with
the app's history request. Consecutive entries with the same state are squashed, and an `unknown` state joins the one
before it. At most 30 entries are drawn (the rest is counted as `+N`); up to three different attributes per entity can be
shown or matched.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:logbook-card` or `custom:multiple-logbook-card` |
| `entity` | required | yes | `logbook-card` |
| `entities` | required | yes | `multiple-logbook-card`: entity ids or objects (at most 12) |
| `title` | friendly name + `History` | yes | Hidden in the multiple card when empty |
| `hours_to_show`, `history` | `120` | yes | `history` (days) is the deprecated spelling. SDK limit: at most 31 days (744 hours) |
| `desc`, `max_items`, `no_event` | `true`, `-1` | yes |  |
| `hidden_state`, `entities[].hidden_state` | `[]` | yes | Strings (with `*` wildcards) or `{state, attribute: {name, value, hideIfMissing}}` |
| `state_map`, `entities[].state_map`, `state_map.value`, `state_map.label`, `state_map.icon`, `state_map.icon_color`, `state_map.attributes` |  | yes | Wildcards in `value`; `icon_color` takes `#hex`, `rgb()` and basic names; first match wins |
| `show`, `show.state`, `show.duration`, `show.start_date`, `show.end_date`, `show.icon`, `show.separator`, `show.entity_name` | all `true` but `separator` | yes |  |
| `attributes`, `entities[].attributes`, `attributes.value`, `attributes.label`, `attributes.type`, `attributes.link_label` | `[]` | partly | `type: date` formats with `date_format`; `type: url` shows the link label as text (the app can't open links). Up to 3 distinct attribute names per entity (they're read with one history request each) |
| `duration`, `duration.largest`, `duration.units`, `duration.delimiter`, `duration.labels` | `largest: 1`, units `w d h m s` | yes | Words in English and Hungarian; with `labels` the short `5h` style |
| `duration_labels` |  | yes | The deprecated `${value}h` templates |
| `date_format` | locale format | yes | fecha tokens (`YYYY MM DD D Do dddd HH H hh h mm ss a A SSS ZZ`, `[text]`) or `relative` ("2 days ago") |
| `separator_style`, `separator_style.width`, `separator_style.color` | `1`, `var(--divider-color)` | yes | A thin rule between entries when `show.separator` is on |
| `separator_style.style` | `solid` | no | Only solid rules |
| `collapse` |  | yes | The remaining entries open with a Show more line |
| `scroll` | `true` | yes | A scrolling area of 345 points |
| `group_by_day` | `false` | yes |  |
| `minimal_duration` |  | yes | Seconds; shorter entries are dropped before squashing, like the original |
| `show_history`, `entities[].show_history` | `true` | yes |  |
| `entities[].entity`, `entities[].label` |  | yes |  |
| `custom_logs`, `custom_log_map`, `custom_log_map.name`, `custom_log_map.message`, `custom_log_map.icon`, `custom_log_map.icon_color`, `custom_log_map.hidden`, `entities[].custom_logs`, `entities[].custom_log_map` | `false` | no | Custom log lines (`logbook.log` messages). SDK gap: logbook entries are state changes of readable entities (`useLogbook`); free-text log messages aren't delivered |
| `tap_action`, `hold_action`, `double_tap_action` | `more-info`, `none`, `none` | partly | On the card title (single) or the entity name (multiple), as in the original. `more-info`, `perform-action` / `call-service`, `navigate`, `none`; `toggle` works on any readable entity (the manifest allows `homeassistant.toggle`); `url` is never allowed. `haptic` and `repeat` are ignored |
| `allow_copy` | `false` | no | No text selection in plugin cards |
| `Visual editor` |  | no | The app has no card editor for plugins |
| `Languages` |  | partly | English and Hungarian (follows the app language); state names are the state text with the first letter capitalised, not Home Assistant's translations (SDK gap: no entity state formatting) |

## Permissions

- The entities named in `entity` / `entities[].entity`, and entities named in action configs.
- **History** (`permissions.history`, shown as its own consent line): the card is a history list, so it reads the recorded
  states of the entities you name for the last `hours_to_show` hours (at most 31 days). It reads nothing else.
- The services named in `tap_action`, `hold_action` and `double_tap_action` (`servicesFromConfig`); no fixed services.
- No templates, no storage.

- Service `homeassistant.toggle`, so a `toggle` action works on any entity the card can read; no other fixed service.

## Original license

The original project is GPL-3.0 licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
