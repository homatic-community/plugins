# UV Index Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [uv-index-card](https://github.com/t1gr0u/uv-index-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [uv-index-card](https://github.com/t1gr0u/uv-index-card) (t1gr0u): the UV index as a pyramid of twelve
coloured stripes with the number and the risk level next to it. It reads the same Lovelace config
(`type: custom:uv-index-card`).

```yaml
type: custom:uv-index-card
entity: sensor.weather_station_uv
name: UV Index
language: hu
tap_action:
  action: more-info
```

The risk is Low below 3, Moderate below 6, High below 8, Very High below 11 and Extreme from 11.

## Permissions

- The UV sensor named in `entity` and the targets of your actions.
- Services named in `tap_action`, `hold_action` and `double_tap_action` (`perform_action` / `service`). The default tap opens the more-info sheet.
- No history, no storage.

## Options

| Option | Supported | Notes |
| --- | --- | --- |
| `entity`, `name` | yes | |
| `language` | yes | `en`, `hu`, `de`, `fr`, `it`, `nl`, `pt`, `sv`, `cs`; by default the app's language |
| `show_warning`, `show_error` | yes | Show what the warning and the error state look like |
| `tap_action`, `hold_action`, `double_tap_action` | yes | `url` actions are not available in the app |

A missing or unknown entity shows a message.
