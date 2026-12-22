# State Switch

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [state-switch](https://github.com/thomasloven/lovelace-state-switch) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [state-switch](https://github.com/thomasloven/lovelace-state-switch) (Thomas Lovén): shows one of
several cards depending on the state of an entity. It reads the same Lovelace config, so an existing
`custom:state-switch` works as is, except for `hash`, `deviceID` and the transitions. The
chosen card is drawn by the app itself (`ChildCard`), with its own permissions.

```yaml
type: custom:state-switch
entity: input_select.home_mode
default: Home
states:
  Home:
    type: entities
    entities:
      - light.bed_light
  Away:
    type: alarm-panel
    entity: alarm_control_panel.alarm
```

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:state-switch` |
| `entity` (an entity id) | required | yes | Its state picks the card (exact, case-sensitive match) |
| `entity: hash` | | no | The page URL's hash doesn't exist in the app; SDK gap (no URL/navigation state) |
| `entity: user` | | yes | The state name that is the signed-in user's display name or id (`useUserMatch`); nothing matches: `default` |
| `entity: group` | | yes | `admin` or `user` |
| `entity: deviceID` / `browser` | | no | Browser Mod device ids don't exist in the app |
| `entity: mediaquery` | | yes | The first state (in config order) whose query matches the app window: `min-width`, `max-width`, `width`, `min-height`, `max-height`, `height`, `orientation`, `all`, `screen`, `and`, `,` (or), `not`, in points. Other features (`prefers-color-scheme`...) never match |
| `entity: template` + `template`, or `entity` as a Jinja template | | yes | Rendered by Home Assistant, live (`useTemplate`); the result is trimmed; a failing template shows a note and the `default` card |
| `default` | none | yes | Name of the state whose card is shown when the entity's state isn't listed. With none, nothing is shown |
| `states.<state>` | required | yes | A card config per state. Any name works (spaces, dashes, digits, media queries: quoted paths) except names containing `"` or `\` or over 64 characters; the card says so |
| `transition` | `none` | no | Slide, swap and flip animations; plugins can't animate; the card just changes |
| `transition_time` | `500` | no | Belongs to `transition` |

States `unavailable` and `unknown` are ordinary states: add `states.unavailable` to show something while the
entity is offline.

When `entity` is one of the unsupported words the card shows a note and the `default` card (if any).

## Permissions

- The entity named in `entity` (read only). No services.
- Templates written in the config (`entity: template`, or a Jinja `entity`).

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
