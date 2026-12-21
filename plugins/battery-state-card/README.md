# Battery State Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [battery-state-card](https://github.com/maxwroc/battery-state-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [battery-state-card](https://github.com/maxwroc/battery-state-card) (Max Chodorowski): a list of
batteries with level, colour, icon, charging state and secondary info, that finds the batteries of the whole home
by itself. The card is `custom:battery-state-card`, the entities-card row is `custom:battery-state-entity`. It reads the
same Lovelace config (the built-in defaults are merged like in the original), so an existing card works as is for the
options marked "yes".

```yaml
type: custom:battery-state-card
title: Batteries
collapse: 5
filter:
  include:
    - name: attributes.device_class
      value: battery
  exclude:
    - name: computed.state
      operator: ">"
      value: 60
entities:
  - entity: sensor.door_lock_battery
    name: Front door
    secondary_info: "Changed {last_changed}"
```

## Whole-home access

The filters need to see every battery, not just the listed ones, so the manifest asks for
`entities.domains`: **all `sensor` and all `binary_sensor` entities with device class `battery`**. Without it the card
could only show the entities you list. The consent sheet shows this as its own line. Other entities (a charger
switch in `charging_state.entity_id`, an entity in `{sensor.x}` filter values) are readable only when named in the config
or in those domains. Nothing sensitive is requested.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:battery-state-card`; the row is `custom:battery-state-entity` |
| `entities` | | yes | Entity ids or objects; at most 100 rows |
| `title` | | yes | |
| `sort` | `by: state` | yes | Strings or `{by, desc}`; `state`, `name` or a data path such as `entity.last_changed`; several levels |
| `collapse` / `group: <number>` | `8` | yes | Shows N rows with an expander |
| `group: [..]` | | partly | `name`, `secondary_info`, `icon` (`first`, `last`, static, or a `{path}`), `icon_color`, `min`, `max`, `filter`, `by`, `entities` and the keywords `{min}` `{max}` `{count}` `{range}` `{sum}` `{avg}` and `{fn(path)}`. A group row expands to its batteries |
| `filter.include`, `filter.exclude` | battery device class, no binary sensors | yes | Operators `exists`, `not_exists`, `=`, `>`, `>=`, `<`, `<=`, `contains`, `matches` (wildcards, `/regex/`), composites `and` / `or` / `not`, `{entity_id}` templates for readable entities, durations like `24h` against `last_updated` / `last_changed`. Fields: `state`, `computed.state`, `entity_id`, `attributes.*`, `name`, `area.name`, `last_changed`, `last_updated`. `device.*` fields don't exist (SDK gap: no device registry) |
| `bulk_rename` | `" Battery"`, `" level"` | yes | List or `{rules, capitalize_first}`; `from` may be `/regex/` |
| `empty_message` | | yes | Otherwise the card is empty |
| `default_config_base` | `true` | yes | |
| `name` (card level, entity level) | friendly name | partly | A KString or structured parts: `text`, `entity`, `area`, `floor` work; `device` parts are dropped (SDK gap: no device registry) |
| `icon` | battery icon by level | yes | A name, `attributes.path`, or `null` for the entity icon |
| `attribute`, `multiplier`, `round`, `unit`, `value_override` | `battery_level`, `battery`, state; `%` | yes | |
| `non_battery_entity` | `false` | yes | |
| `state_map` | | yes | `from`, `to`, `display` |
| `charging_state` | | yes | `entity_id`, `state`, `attribute`, `icon`, `secondary_info_text`; `{charging.text}` and `{charging.is_active}` |
| `secondary_info` | `{last_changed}` | yes | KStrings with `{path\|fn()}`: `round`, `replace`, `multiply`, `greaterthan`, `lessthan`, `between`, `equals`, `thresholds`, `abs`, `reltime`; paths of other readable entities (`{sensor.x.attributes.y}`) |
| `colors` | red / yellow / green gradient | yes | `steps` (colours or `{value, color}`) and `gradient`. Colours are `#rgb` / `#rrggbb` and basic names; the HA colour variables map to the app's error, warning and success colours |
| `tap_action` | `more-info` | partly | `more-info`, `toggle`, `call-service` / `perform-action`, `navigate`, `none`; strings in the action get KString values. `url` does nothing. Services named in the config are allowed except those the app always denies (`notify.*`, `script.turn_on`, ...) |
| `unpack` | `false` | yes | Expands an entity with an `entity_id` list attribute (the members must be readable) |
| `debug` | `false` | yes | `true` or an entity id; a line of data |
| `default_state_formatting` | `true` | no | Home Assistant's display precision isn't readable |
| `respect_visibility_setting` | `true` | no | The entity registry's hidden flag isn't readable. SDK gap |
| `theme`, `style` | | no | Plugins don't take themes or CSS |
| Visual editor | | no | The app has no card editor for plugins |
| Languages | | partly | English and Hungarian (follows the app language) |

## Permissions

- All `sensor` and `binary_sensor` entities of device class `battery` (`entities.domains`, see above).
- The entities named in `entity`, `entities`, `charging_state.entity_id`, `group[].entities` and the `entity_id` of tap actions.
- No fixed services; the services named in `tap_action` (card or entity level).

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
