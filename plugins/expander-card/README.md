# Expander Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [expander-card](https://github.com/MelleD/lovelace-expander-card) (Apache-2.0). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [expander-card](https://github.com/MelleD/lovelace-expander-card) (MelleD, after Alia5): a
collapsible card that shows other cards when expanded. It reads the same Lovelace config, so an existing
`custom:expander-card` works as is for the options marked "yes". The child cards are drawn by the app itself
(`ChildCard`), with their own permissions.

```yaml
type: custom:expander-card
title: Lights
expanded: false
auto-close: 30
storage-id: lights
cards:
  - type: entities
    entities:
      - light.bed_light
```

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:expander-card` |
| `title` | empty | yes | Plain text only (see templates) |
| `icon` | `mdi:chevron-down` | yes | |
| `expanded` | `false` | yes | Start expanded |
| `auto-close` | `0` | yes | Seconds after which an open card closes (0 = off) |
| `auto-close-reset-on-interaction` | `false` | no | Taps inside the child cards happen in the app, not in the plugin, so the card can't see them; SDK gap |
| `auto-close-pause-on-hover` | `false` | no | There is no pointer on a phone |
| `animation` | `true` | no | Plugins can't animate; the card expands instantly |
| `close-on-outside-click` | `false` | no | Taps outside the card aren't visible to plugins; SDK gap |
| `outside-click-includes-title` | `false` | no | Belongs to `close-on-outside-click` |
| `haptic` | `light` | no | Plugins have no haptic feedback; SDK gap |
| `min-width-expanded`, `max-width-expanded` | `0` | yes | With `expanded`, the card starts open when the window width (points) is within the range; later size changes don't move it |
| `storage-id` | none | yes | Remembers the open/closed state per id on this Home Assistant server (`permissions.storage`); the remembered state beats `expanded` |
| `expander-card-id` | none | no | Controlling an expander from another card's action (`fire-dom-event`) needs card-to-card events; SDK gap |
| `arrow-color` | `primary-text-color` | yes | Icon colour; hex or `rgb()`/`rgba()` (named colours and `var()` are ignored) |
| `icon-rotate-degree` | `180deg` | partly | The default chevron turns over when open (180deg); other angles and icons can't be rotated; SDK gap (no rotation) |
| `header-color` | `primary-text-color` | yes | Title colour (same colour formats) |
| `button-background` | `transparent` | yes | Expand button background (same colour formats) |
| `expander-card-background` | card background | yes | Same colour formats |
| `expander-card-background-expanded` | empty | yes | Same colour formats |
| `expander-card-display` | `block` | no | CSS `display`; the app has no CSS |
| `clear` | `false` | no | The app draws the card's own chrome around every card; plugins can't remove it; SDK gap |
| `gap` | `0.0em` | no | Gap of the closed card's CSS grid; no counterpart |
| `padding` | `1em` | yes | `em`/`rem` count 16 pt, `px` as points; up to 32 |
| `expanded-gap` | `0.6em` | yes | Gap between child cards (up to 64) |
| `child-padding` | `0.0em` | yes | Padding around the child cards (up to 32) |
| `child-margin-top` | `0.0em` | no | Per-child CSS margin; use `expanded-gap` |
| `clear-children` | `false` | no | Child card chrome is drawn by the app; SDK gap (`ChildCard` has no style options for it) |
| `title-card` | optional | yes | A card as the title (instead of `title`), via a quoted config path |
| `title-card-clickable`, `title-card-button-overlay`, `overlay-margin`, `title-card-padding` | | yes | Clickable header (taps on the title card itself may be handled by that card), button over the title card at the top right, its margin and the padding. Heights of the overlay are fixed at 44 pt |
| `show-button-users`, `start-expanded-users` | optional | yes | User display names (or ids): only they get the button / start open (`useUserMatch`: the card only learns whether the signed-in user is in its own list) |
| `cards` | optional | yes | At most 100; a card without `type` is skipped with a message |
| `style` | optional | no | CSS (string or object); the app has no CSS |
| `variables`, `templates`, and the JavaScript templates (`[[[ ... ]]]`) in `title`, `icon`, `expanded`, `arrow-color`, `style` | | no | These are JavaScript, not Home Assistant templates, and the app has no JavaScript evaluation of config (`useTemplate` renders Jinja only). A template in `title`, `icon` or `expanded` is ignored with a note |

## Permissions

- 2 KB of storage for the remembered state (`storage-id`).
- No entities, no services.

## Original license

The original project is licensed under Apache-2.0; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This
plugin is a reimplementation and contains none of its code.
