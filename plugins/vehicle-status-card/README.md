# Vehicle Status Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [vehicle-status-card](https://github.com/ngocjohn/vehicle-status-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [vehicle-status-card](https://github.com/ngocjohn/vehicle-status-card) (Viet Ngoc): a vehicle's
indicators, range bars, images and a button grid whose buttons open entity lists, tire pressures or other cards. It
reads the same Lovelace config, so an existing `custom:vehicle-status-card` works as is for the options marked "yes".

```yaml
type: custom:vehicle-status-card
name: My EV
indicator_rows:
  - row_items:
      - { type: entity, entity: lock.car_lock }
      - { type: entity, entity: sensor.car_soc }
range_info:
  - energy_level: { entity: sensor.car_soc }
    range_level: { entity: sensor.car_range }
    charging_entity: binary_sensor.car_charging
    charge_target_entity: number.car_target
button_cards:
  - name: Tires
    icon: mdi:car-tire-alert
    card_type: tire
    sub_card:
      tire_card:
        front_left: { entity: sensor.tire_fl }
        front_right: { entity: sensor.tire_fr }
        rear_left: { entity: sensor.tire_rl }
        rear_right: { entity: sensor.tire_rr }
```

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type`, `name` | | yes | `layout_config.hide_card_name` hides the name |
| `indicator_rows[].row_items` | | yes | `type: entity` and `type: group`. Entity items: `entity`, `name`, `icon`, `color`, `attribute`, `state_color`, `icon_size`, `show_name`, `show_state`, `show_icon`, `show_entity_picture`, `state_content`, `row_reverse`, `column_reverse`, `ignore_global`, `tap_action`, `hold_action`, `double_tap_action`, templates `visibility`, `color_template`, `icon_template`, `state_template` |
| `indicator_rows[].row_items[].items` | | yes | Group members, listed in a sheet when the group is tapped (the original opens a popup too) |
| group `entity`, `ignore_group_members`, `exclude_entities` | | no | Members of a group entity are not readable by the plugin; list the items instead |
| `indicator_rows[].alignment`, `no_wrap`, `row_visibility`, `global_icon_size`, `global_column_reverse`, `global_row_reverse` | | yes | Wrapping rows are re-flowed by card width |
| `indicators` (`single`, `group`) | | yes | The deprecated format, mapped to rows |
| `range_info[]` | | yes | `energy_level`, `range_level` (`entity`, `attribute`, `icon`, `max_value`, `value_position`, `value_alignment`, `hide_icon`, `icon_state_color`, actions), `progress_color`, `color_template`, `bar_background`, `color_blocks`, `color_thresholds`, `bar_height`, `bar_width`, `bar_radius`, `visibility_template`, `charging_entity`, `charging_template`, `charging_icon_template`, `charging_icon_color_template`, `charge_target_entity`, `charge_target_color`, `charge_target_visibility` |
| `range_info[].bar_radius` | `8` | no | The progress bar has no corner radius |
| `range_info[].charge_target_tooltip` | | no | No tooltips on touch |
| `layout_config.range_info_config.layout` | `column` | yes | `row` puts the bars side by side |
| `images[]` | | partly | `image` / `url` only for `/local/` files, `image_entity` for entity pictures. Remote image URLs can't be loaded by plugins and are skipped (a hint shows) |
| `layout_config.images_swipe` | | partly | `autoplay`, `loop`, `delay`, `height` / `width` (`max_*`), `hide_pagination`; swipe to change the picture. `speed` and `effect` (`fade`, `coverflow`) are not drawn: the picture changes at once |
| `image_entities` | | yes | The deprecated entity list |
| `mini_map` | | no | There is no map primitive, and `device_tracker` is a sensitive domain this card doesn't request for it |
| `button_cards[]` | | yes | `name`, `entity`, `icon`, `color`, `hide_button`, `button_type` (`default` opens the sub card, `action` runs `tap_action`), `card_type` (`default`, `custom`, `tire`), `sub_card`, `layout`, `transparent`, `show_primary`, `show_secondary`, `show_icon`, `primary_info`, `icon_type` (`icon`, `entity-picture`, `icon-template`), `state_color`, `state_content`, `secondary_multiline`, `tap_action`, `hold_action`, `double_tap_action`, `icon_tap_action`, `icon_hold_action`, `icon_double_tap_action`, `notify`, `notify_color`, `notify_icon`, `notify_text`, `primary_template`, `state_template`, `icon_template`, `color_template` |
| `sub_card.default_card[]` | | yes | `title`, `collapsed_items`, `state_color`, `items` (`entity`, `name`, `icon`, `attribute`, actions) |
| `sub_card.custom_card[]` | | yes | Shown with the app's own card renderer (`ChildCard`), with that card's permissions |
| `sub_card.tire_card` | | partly | `title`, `horizontal`, `value_size`, `image_size`, `hide_rotation_button`, tire `entity` / `attribute` / `name` / `color`, `background` (`/local/`) and `background_entity`. `top`, `left`, `aspect_ratio`, `use_custom_position`, `additional_entities` and picture `elements` are not supported (no absolute positioning) |
| `layout_config.button_grid` | `columns: 2` | yes | `rows` and `swipe` page the buttons; deprecated `button_layout`, `transparent` |
| `layout_config.section_order` | all | yes | `indicators`, `range_info`, `images`, `mini_map`, `buttons`; deprecated `hide` |
| `layout_config.custom_background` | | partly | `/local/` image only (`url`); `size` / `position` are not applied |
| `layout_config.theme_config`, `single_tire_card` | | no | The app themes the card itself; `single_tire_card` needs the embedded tire view |
| `button_card` (deprecated) | | no | Use `button_cards` |
| Languages | | partly | English and Hungarian |
| Visual editor, "Generate example" | | no | The app has no card editor for plugins |

Templates (`visibility`, `*_template`, `notify`, ...) are rendered by Home Assistant. A card keeps at most eight live
templates; the first eight in drawing order (indicators, range bars, buttons) are rendered, further ones are ignored.

## Permissions

- The entities named in indicators, range bars, images, buttons and their sheets (`entity`, `items[].entity`,
  `charging_entity`, `charge_target_entity`, tire entities, action targets) and **locks** (`lock.*`, a sensitive domain,
  because a vehicle's lock state is a typical indicator). `device_tracker` is not requested.
- `homeassistant.toggle` for `toggle` actions; the services named in `perform_action` / `service` of actions.
- Templates written in the card config.

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
