# Uptime Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [uptime-card](https://github.com/dylandoamaral/uptime-card) (no licence file in the original repository; its package.json says MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [uptime-card](https://github.com/dylandoamaral/uptime-card) (Dylan Do Amaral), card type
`custom:uptime-card`: a status-page style timeline of a binary sensor (or any entity, with `ok` / `ko` / `none` states),
with title, icon, status, a tooltip per bar, the uptime percentage and a footer.

```yaml
type: custom:uptime-card
entity: binary_sensor.router
duration:
  quantity: 1
  unit: day
```

The bars are drawn as `Path` shapes (one path per colour), the data comes from `useHistory` of the one entity. Tap a
bar to see its tooltip (the original shows it on hover); tap the header, status or footer for `tap_action`.

## Permissions

- The `entity` (and the `entity` / `target.entity_id` of `tap_action`).
- `history`: the recorded states of that entity (the card is a history view). The app caps a window at 31 days and
  thins a series to at most 1000 points, so very busy entities are sampled.
- `homeassistant.toggle` for `tap_action: toggle`, and the `perform_action` / `service` named in `tap_action`.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `entity` | required | yes | |
| `attribute` | | yes | Compare an attribute instead of the state |
| `ok`, `ko`, `none` | | yes | String or list; the original's rules (`binary_sensor` / `switch` / `input_boolean` use `on` / `off`). When both `ok` and `ko` are set and a state is in neither, it counts as unknown, as the original's README says |
| `icon`, `ko_icon`, `none_icon` | entity icon, `mdi:heart` | partly | `mdi:` names and `/local/` images work; other URLs (`http…`) fall back to the entity's icon (the app only loads `/local/` files) |
| `hours_to_show` | `24` | yes | Legacy; used when there is no `duration` |
| `update_interval` | `30` | yes | Seconds between recomputing the bars (the history itself stays live) |
| `title_template`, `status_template`, `average_template` | see original | partly | `[[[ js ]]]` blocks are interpreted, not executed: paths on `entity`, `variables`, `configuration`, literals, `+ - * / %`, comparisons, `?:`, `Math.round/floor/ceil/abs/min/max` and `toFixed`, `toUpperCase`, `toLowerCase`, `trim`, `replace`, `substr`. Statements (`let`, `if`, `=>`) show `error` like the original does for a failing template. SDK gap: no code evaluation by design |
| `severity` | `100` | yes | |
| `title_adaptive_color`, `status_adaptive_color`, `icon_adaptive_color`, `tooltip_adaptive_color` | `false` | yes | |
| `color_thresholds` | | yes | |
| `bar` (`height`, `round`, `spacing`, `amount`) | `46`, `1`, `4`, `36` | yes | `amount` up to 120 |
| `color` (`ok`, `ko`, `half`, `none`, `title`, `status`, `icon`, `ko_icon`, `tooltip`, `footer`) | as the original | yes | Hex, `rgb()`, CSS names and HA theme variables; unknown values fall back to the default |
| `show` (`header`, `title`, `icon`, `status`, `timeline`, `average`, `footer`) | all `true` | yes | |
| `alias` (`ok`, `ko`) | | yes | |
| `tooltip` (`hour24`, `template`) | | yes | Shown by tapping a bar (no hover on a phone); the tooltip template has `from_date`, `to_date`, `average` |
| `tooltip.animation` | `true` | yes | The tapped bar is raised |
| `tap_action` (`action`, `entity`, `navigation_path`, `url_path`, `service` / `perform_action`, `service-data` / `data`, `target`, `confirmation`) | `more-info` | partly | `more-info`, `navigate`, `toggle`, `call-service`, `none` work (the app shows `confirmation`); `url` is refused by the app (`EDENIED`) and shown as an error line, `fire-dom-event` isn't supported; `haptic` is ignored |
| `alignment` (`header`, `icon_first`, `status`, `tooltip_first`) | `spaced` | yes | |
| `blink` (`effect`, `target`, `speed`) | | partly | `fade` blinks in steps (dimmed / normal, half a `speed` period each) using a 1 s+ timer, not a smooth fade; `shadow` is not drawn (the card gets a tinted background instead). SDK gap: no animation primitive for opacity |
| `init` (`animation`, `duration`) | `raise` | no | Bar entrance animations; SDK gap: no animation primitive |
| `clip` (`title`, `status`) | `25` | yes | |
| `duration` (`quantity`, `unit`) | `1 day` | partly | All units; a month is 30 days, a year 360. Only the last 31 days can be loaded (app limit): earlier bars are grey and a note is shown |

Unavailable entities show `Unknown`, a missing `entity` option shows a setup message, history that isn't allowed or
fails shows a note under the bars, and a failed action shows an error line.
