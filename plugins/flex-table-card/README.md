# Flex Table Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [flex-table-card](https://github.com/custom-cards/flex-table-card) (GPL-3.0). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).
>
> Like the original, this plugin is licensed under **GPL-3.0** (the full text is in `LICENSE-ORIGINAL`), unlike
> the rest of this repository (MIT).

A native port of [flex-table-card](https://github.com/custom-cards/flex-table-card): a table whose rows are entities
(chosen by a list or by a regular expression), action results or static data, and whose columns select an entity field,
an attribute or an area, with sorting, search, formatters, a summary footer and cell actions. The card is
`custom:flex-table-card` and reads the same Lovelace config, so an existing card works as is for the options marked "yes".
**JavaScript `modify` / `footer_modify` expressions can't run in a plugin** (there is no `eval` and no code from the
config is ever executed), and data from actions has no hook yet; both are listed below.

```yaml
type: custom:flex-table-card
title: Energy
entities:
  include: sensor\..*_energy
sort_by: power-
auto_format: true
display_footer: true
columns:
  - name: Name
    data: name
    footer_type: text
    footer_text: Total
  - id: power
    name: Power
    data: power_consumption
    suffix: " W"
    footer_type: sum
```

Rows come from the entities the card can read: the ones you list, or, for `include` / `exclude`, every entity of the
domains granted under Permissions whose id matches the expression.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:flex-table-card` |
| `title` |  | yes |  |
| `strict` | `false` | yes | Rows with a column without a match are hidden |
| `sort_by` |  | yes | A column `id` (or `name`) with `+` / `-` appended, e.g. `power-`; a tap on a header sorts by it (an arrow marks the column) |
| `disable_header_sort` | `false` | yes |  |
| `max_rows` |  | yes | At most about 420 nodes are drawn, i.e. `420 / (columns + 2)` rows; a note shows how many are hidden (SDK limit: 500 nodes per card) |
| `clickable` | `false` | yes | A tap on a row opens the entity's more-info |
| `selectable` | `false` | no | No text selection in plugin cards |
| `enable_search` | `false` | yes | A search field above the table |
| `freeze_row` | `0` | partly | The header always stays above the scrolling rows; the first data rows aren't pinned |
| `max_height` |  | partly | Pixel values only (`600px`); `vh` values are ignored |
| `auto_format` | `false` | partly | Appends the unit of measurement to `state` columns; Home Assistant's display precision isn't readable (SDK gap) |
| `display_footer` | `false` | yes |  |
| `css` |  | no | Plugins don't take CSS |
| `entities`, `entities.include`, `entities.exclude` | required | yes | A list of ids, or `include` / `exclude` regular expressions over entity ids (JavaScript syntax; an invalid expression matches nothing). auto-entities style `filter` objects aren't evaluated |
| `action`, `action_data`, `service`, `service_data` |  | no | SDK gap: a service call's response (for example `weather.get_forecasts`) isn't returned to a plugin (`useService` resolves without data); the card shows a note |
| `static_data` |  | yes | Group key with an array of dictionaries |
| `columns`, `columns.name`, `columns.id`, `columns.data`, `columns.hidden`, `columns.icon`, `columns.align`, `columns.prefix`, `columns.suffix`, `columns.no_auto_format`, `columns.multi_delimiter`, `columns.sort_unmodified`, `columns.footer_type`, `columns.footer_text` |  | yes | `data` selectors: `name`, `object_id`, `icon`, `_state`, entity fields (`state`, `last_changed`...), attributes with dotted paths and list indexes, `area`, `floor`, `platform`; several selectors with commas; a list value expands into several rows |
| `columns.footer_colspan` |  | no | Footer texts stay in their own column |
| `columns.data.device`, `columns.data.device_via_device`, `columns.data.device_hw_version`, `columns.data.device_sw_version`, `columns.data.device_manufacturer`, `columns.data.device_model`, `columns.data.device_serial_number`, `columns.data.device_configuration_url`, `columns.data.device_connections`, `columns.data.device_identifiers` |  | no | SDK gap: the device registry isn't readable; those cells show the alert icon |
| `columns.fmt` |  | yes | `full_datetime`, `hours_passed`, `hours_mins_passed`, `time_passed`, `number`, `duration`, `duration_h`, `icon` (the `device_*` formatters work on data you can read, but the device selectors above can't) |
| `columns.modify`, `columns.footer_modify` |  | no | JavaScript expressions can't run: plugins have no `eval` and never execute code from the config. Cells show the unmodified value; many cases are covered by `fmt`, `prefix` / `suffix` and `auto_format` |
| `columns.tap_action`, `columns.hold_action`, `columns.double__tap_action` |  | partly | `more-info`, `perform-action`, `navigate` and `none` with `cell[n]` / `col[n]` references; `toggle` works on any readable entity (the manifest allows `homeassistant.toggle`); `url`, `assist` and `fire-dom-event` do nothing |
| `columns.edit_action` |  | no | Editing cells: no input cells that call actions in 0.1.0 |
| `Visual editor` |  | no | The app has no card editor for plugins |

## Permissions

- The entities listed in `entities` (and the entities of column actions).
- **Whole-home entity grants** (`entities.domains`, shown as its own consent line): all `sensor`, `binary_sensor`, `light`,
  `switch`, `climate`, `fan`, `media_player` and `weather` entities. `entities.include` is a regular expression over
  all entity ids, so the card has to see every entity of the domains it may match. It only reads them; sensitive domains
  (locks, covers, cameras, people, alarm panels) are never granted, name them in `entities` instead and they're listed
  only if the app allows it.
- Services named in column `tap_action`, `hold_action` and `double_tap_action` (`servicesFromConfig`); no fixed services.
- No history, templates or storage.

- Service `homeassistant.toggle`, so a `toggle` action works on any entity the card can read; no other fixed service.

## Original license

The original project is GPL-3.0 licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
