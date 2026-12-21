# Stack In Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [stack-in-card](https://github.com/custom-cards/stack-in-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [stack-in-card](https://github.com/custom-cards/stack-in-card) (RomRider): groups several cards
into one. It reads the same Lovelace config, so an existing `custom:stack-in-card` works as is. Each child card is
drawn by the app itself (`ChildCard`), with its own permissions.

```yaml
type: custom:stack-in-card
title: My Stack In Card
mode: vertical          # or horizontal
keep:
  margin: true          # keep the gap between the cards (and an 8 pt outer padding)
cards:
  - type: horizontal-stack
    cards:
      - type: button
        entity: sun.sun
  - type: entities
    entities:
      - sun.sun
```

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:stack-in-card` |
| `title` | none | yes | Shown above the cards |
| `mode` | `vertical` | yes | `vertical` or `horizontal` (anything else is vertical) |
| `cards` | required | yes | A card without `type` is skipped with a message; at most 100 cards are drawn |
| `keep.margin` | `false` | yes | Keeps an 8 pt gap between the cards |
| `keep.outer_padding` | `true` if `margin` is `true`, else `false` | yes | 8 pt padding around the stack; only with `margin` |
| `keep.background` | `false` | no | The app draws every child card's chrome (`ChildCard` has no prop for its background); SDK gap |
| `keep.box_shadow` | `false` | no | Same: child card chrome is not controllable; SDK gap |
| `keep.border_radius` | `false` | no | Same: child card chrome is not controllable; SDK gap |
| child card `--keep-background` (card-mod / button-card styles) | | no | CSS variables don't exist in the app |

## Permissions

None. The card reads no entities and calls no services; the child cards are drawn by the app with the permissions
they would have anywhere else on the dashboard.

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
