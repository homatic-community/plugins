# Vertical Stack In Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [vertical-stack-in-card](https://github.com/ofekashery/vertical-stack-in-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [vertical-stack-in-card](https://github.com/ofekashery/vertical-stack-in-card) (Ofek Ashery):
groups several cards into one. It reads the same Lovelace config, so an existing
`custom:vertical-stack-in-card` works as is. Each child card is drawn by the app itself (`ChildCard`), with its own
permissions.

```yaml
type: custom:vertical-stack-in-card
title: My Card
horizontal: false
cards:
  - type: glance
    entities:
      - sensor.temperature_sensor
  - type: entities
    entities:
      - switch.livingroom_tv
```

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:vertical-stack-in-card` |
| `cards` | required | yes | A card without `type` is skipped with a message; at most 100 cards are drawn |
| `title` | none | yes | Shown above the cards |
| `horizontal` | `false` | yes | Stacks the cards side by side |
| `styles` | none | no | Raw CSS applied to the card element; the app has no CSS (primitives take typed props only) |
| `cards[].grid_options.columns` / `.rows` (undocumented in the README, read by the source) | `1` / auto | no | Relative sizes of the children; stacks have no flex weights, so horizontal children share the width equally. SDK gap |

## Permissions

None. The card reads no entities and calls no services; the child cards are drawn by the app with the permissions
they would have anywhere else on the dashboard.

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
