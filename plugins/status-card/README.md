# Status Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [status-card](https://github.com/xBourner/status-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [Status Card](https://github.com/xBourner/status-card) (xBourner): a row of chips that count what is
on in your home (lights, switches, motion sensors, doors, climate...), each opening a popup with the active entities. The
original's documentation lives on an external site, so this port follows the option names of its source (editor
schema and card code). The card is `custom:status-card`.

```yaml
type: custom:status-card
content:
  - light
  - switch
  - binary_sensor - motion
  - binary_sensor - door
  - climate
show_total_number: true
customization:
  - type: light
    name: Lamps
    icon_color: "#ffc107"
```

A chip is shown while at least one of its entities is active (`show_total_entities` keeps it with zero). The popup groups
the active entities by area (`ungroup_areas` turns that off); tapping a row opens the entity's more-info.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `content` |  | yes | `light`, `binary_sensor - motion` (domain - device class), a ruleset `group_id`, or an entity id. Only the domains listed under Permissions are counted |
| `extra_entities` |  | partly | Entities shown as their own chip; sensitive ones (locks, covers, alarms, people) are unreadable without a whole-home grant, which the SDK doesn't allow |
| `rulesets`, `rulesets.group_id`, `rulesets.group_icon`, `rulesets.domain`, `rulesets.entity_id`, `rulesets.state`, `rulesets.name`, `rulesets.area`, `rulesets.attributes` |  | yes | Wildcards (`*`) in values, lists mean any of |
| `rulesets.floor`, `rulesets.label`, `rulesets.group_status`, `rulesets.filters`, `rulesets.device`, `rulesets.integration`, `rulesets.entity_category`, `rulesets.hidden_by`, `rulesets.device_manufacturer`, `rulesets.device_model`, `rulesets.last_changed`, `rulesets.last_updated`, `rulesets.last_triggered`, `rulesets.level` |  | no | SDK gap: device and registry data (devices, integrations, labels, categories, manufacturers) aren't readable; a ruleset using them matches nothing |
| `display_mode` | `standard` | partly | `compact` hides the names; other designs look like `standard` |
| `area`, `floor` |  | yes | Card level filters (string or list); `multiple_areas` / `multiple_floors` / `filter` only drive the editor |
| `label_filter`, `label` |  | no | SDK gap: Home Assistant labels aren't readable |
| `hidden_entities`, `hidden_areas` |  | yes |  |
| `hidden_labels` |  | no | Labels aren't readable |
| `hide_person`, `person_home_color`, `person_away_color`, `person_home_icon`, `person_away_icon` |  | no | SDK gap: `person` is a sensitive domain that can't be granted for the whole home, so people aren't listed |
| `list_mode`, `popup_sort`, `columns`, `ungroup_areas` | `false`, `name`, `4`, `false` | yes | Popup rows or tiles, sorted by name or state, optionally without area headings; `columns` caps the tiles per row at 2 on a phone |
| `hide_content_name`, `show_total_number`, `show_total_entities`, `square`, `no_scroll`, `hide_card_if_empty`, `no_background`, `content_layout` |  | yes | `hide_card_if_empty` renders nothing but the app still draws the empty card frame |
| `badge_color`, `badge_text_color`, `color`, `background_color` |  | yes | `#hex`, `rgb()` and basic or `var(--rgb-red)`-style colour names |
| `theme`, `styles` |  | no | Plugins don't take themes or CSS |
| `tap_action`, `double_tap_action`, `hold_action` | popup, toggle all, more-info | partly | A tap opens the popup by default; `perform-action`, `navigate` and others run when set. Holding a chip does nothing by default (the original toggles every entity of the domain); a configured `toggle` action works on the chip's entity (the manifest allows `homeassistant.toggle`). `url` is never allowed |
| `customization`, `customization.type`, `customization.invert`, `customization.name`, `customization.icon`, `customization.icon_color`, `customization.background_color`, `customization.badge_color`, `customization.badge_text_color`, `customization.state`, `customization.invert_state`, `customization.state_content`, `customization.show_entity_picture`, `customization.activate_state_color`, `customization.tap_action`, `customization.hold_action`, `customization.double_tap_action` |  | partly | `state` / `invert_state` hide an extra entity chip; `state_content`, `show_entity_picture` and `activate_state_color` are not drawn |
| `Visual editor` |  | no | The app has no card editor for plugins |

## Permissions

- **Whole-home entity grants** (`entities.domains`, shown as its own consent line): all `light`, `switch`, `binary_sensor`,
  `fan`, `climate`, `media_player`, `vacuum` and `humidifier` entities. The card counts "everything that is on" by domain,
  so it has to see every entity of those domains; it only reads their state, and areas (for the popup grouping and the
  area / floor filters) through the app's area list.
- Entities named in `extra_entities`, `content` or an action config.
- Services named in `tap_action`, `hold_action` and `double_tap_action` (card or customization level, `servicesFromConfig`);
  no fixed services.
- No sensitive domains: locks, covers (windows, blinds, garage doors), alarm panels, cameras and people can't be granted
  for the whole home, so those chips stay empty.
- No history, templates or storage.

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
