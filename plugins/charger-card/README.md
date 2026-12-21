# Charger Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [charger-card](https://github.com/tmjo/charger-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [charger-card](https://github.com/tmjo/charger-card) (Tor Magne Johannessen): an EV charger (or
anything else) with its status, status LEDs, info icons, three collapsible groups (limit pickers, info, config), a
data table that changes with the charger state and a toolbar of service buttons. It reads the same Lovelace config
(the `details` block), so an existing `custom:charger-card` works as is for the options marked "yes".

```yaml
type: custom:charger-card
entity: sensor.garage_status
brand: easee
customCardTheme: theme_custom
chargerImage: Red
details:
  name: { entity_id: sensor.garage_status, attribute: name }
  status: { entity_id: sensor.garage_status }
  substatus: { entity_id: sensor.garage_reason_for_no_current }
  smartcharging: { entity_id: switch.garage_smart_charging }
  currentlimits: [0, 6, 10, 16, 20, 25, 32]
  info_right:
    - { entity_id: sensor.garage_power, text: power, unit_show: true }
  group1:
    - entity_id: number.garage_dynamic_charger_limit
      text: dyn_charger_limit
      service: number.set_value
      service_data: { entity_id: number.garage_dynamic_charger_limit, value: '#SERVICEVAL#' }
  stats:
    default:
      - { entity_id: sensor.garage_session_energy, text: session_energy, unit_show: true }
  toolbar_left:
    charging:
      - { service: button.press, service_data: { entity_id: button.garage_pause }, text: pause, icon: 'hass:pause' }
```

## Services with `device_id` (Easee, ...)

The Easee template of the original calls `easee.action_command` with a `device_id`. The Homatic app only allows
service calls that target readable entities and refuses `device_id` (and area/label) targets, so such buttons show
"The action failed". Use an entity-based service or a script/button entity in `service_data` instead
(`entity_id: button.…`), e.g. the Easee integration's own pause / resume buttons. Missing SDK feature: services
addressed by `device_id`.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type`, `entity` | required | yes | The charger's main status sensor; its state picks the `stats` and `toolbar_*` lists |
| `brand` | | partly | Kept for compatibility. In the original the brand only fills the visual editor's templates and picks text variants; the card itself reads `details`. There is no editor and no brand template here, so write `details` yourself. The texts of the Easee and VW e-Golf templates are translated for any brand |
| `name` | `Chargercard` | yes | Shown when `details.name` / `details.location` are not set |
| `customCardTheme` | `theme_default` | yes | `theme_default`, `theme_custom` (app colours), `theme_transp_blue/black/white`, `theme_lightgrey_blue` |
| `chargerImage` | `Generic` | partly | `Generic`, `Anthracite`, `Red`, `Black`, `White`, `Darkblue`: a charger drawn in that colour, not the original's pictures (plugins can't carry images) |
| `customImage` | | partly | A file under `/local/` (the original's `\local\image.png` spelling works); other URLs are ignored |
| `compact_view` | `false` | yes | Smaller charger, no info_left and no collapsible groups |
| `show_name`, `show_status`, `show_collapsibles`, `show_toolbar`, `show_stats` | `true` | yes | |
| `show_leds` | `true` | partly | Four LEDs drawn on the charger: two when disconnected, all when connected, white or blue (smart charging) as in the original, red for errors. Charging flashing is a moving dash line (a native animation) instead of the original's GIFs |
| `localize` | `true` | yes | `false` shows the config texts as they are |
| `debug` | `false` | no | Browser console logging |
| `details.name`, `location`, `status`, `substatus`, `smartcharging` | | yes | Entity items (below). `smartcharging` switches the LEDs to blue when on |
| `details.info_left`, `info_right` | | yes | Icon and value rows; tap for more-info. `info_left` is hidden in the compact view |
| `details.group1`, `group2`, `group3` | | yes | The three collapsible groups behind the buttons. `group1` items default to dropdown, the others to info. The buttons can be open together |
| `details.stats` | | yes | `{ <state>: [items], default: [items] }` |
| `details.toolbar_left`, `toolbar_right` | | yes | `{ <state>: [items], default: [items] }`, with `service`, `service_data`, `text`, `icon`, `conditional_entity` |
| `details.currentlimits` | `8, 10, 16, 20, 25, 32` | yes | Options of dropdown items without `dropdownitems` |
| `details.statetext` | | yes | Replaces the status text; a leading `_` skips the translation |
| `details.collapsiblebuttons` | | yes | `text` and `icon` of the three group buttons |
| Item `entity_id`, `attribute`, `unit`, `unit_show`, `unit_showontext`, `text`, `icon`, `round` | | yes | Numbers show one decimal unless `round` says otherwise; `hass:` icons are read as `mdi:` |
| Item `type` | `info` | yes | `info` (tap: more-info), `service` (tap: call), `dropdown` (a menu; the pick replaces `#SERVICEVAL#`) |
| Item `service`, `service_data` | | partly | `entity_id` (or `target.entity_id`) in `service_data` is the target, else the item's entity, else the main entity. `device_id` services fail (above) |
| Item `calc_function`, `calc_entities` | | yes | `min`, `max`, `mean`, `sum` over up to 8 entities (`entity_id: calculated`) |
| Item `conditional_entity`, `conditional_attribute`, `conditional_invert` | | yes | |
| `tap_action`, `hold_action`, `double_tap_action` | | no | The original runs them from its card shell; here taps open more-info of the part touched |
| Languages | | partly | English and Hungarian (the original has nine). Unknown snake_case texts are shown readable ("session_energy" becomes "Session energy"), the original shows them raw |
| Visual editor, `test_gui`, `show_warning`, `show_error` | | no | No card editor for plugins |

## Permissions

- The entities named at `entity` and in `details` (`entity_id`, `conditional_entity`, `calc_entities`, `service_data`).
- The services named in `details` items (`service`), never the ones the app always denies (`homeassistant.*`,
  `notify.*`, `script.turn_on`, ...), with entity targets only.
- No templates, no history.

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
