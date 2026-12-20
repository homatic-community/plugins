# Easy Floorplan

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [easy-floorplan](https://github.com/irori-org/easy-floorplan) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [Easy Floorplan](https://github.com/irori-org/easy-floorplan) (Nico Sandller): the **2D plan** the
original's editor saved into the card config, drawn natively and live. Walls, rooms (tinted, lit by their entity),
doors and windows that swing open with their contact or cover, furniture, free texts with readings, position trackers,
floors, and device badges that toggle or open the entity's sheet like the original. It reads the same Lovelace config,
so an existing `custom:easy-floorplan-card` works as is; draw and edit the plan with the original card in Home
Assistant (the editor is out of scope here).

```yaml
type: custom:easy-floorplan-card
title: Flat
overlayScale: plan
width: 1000
height: 600
walls:
  - { id: w1, x1: 40, y1: 40, x2: 960, y2: 40 }
areas:
  - { id: kitchen, name: Kitchen, entity: binary_sensor.kitchen_occupancy, activeColor: "#4caf50",
      points: [{ 'x': 560, 'y': 40 }, { 'x': 960, 'y': 40 }, { 'x': 960, 'y': 330 }, { 'x': 560, 'y': 330 }] }
openings:
  - { id: front, type: door, 'x': 300, 'y': 560, length: 90, entity: binary_sensor.front_door }
items:
  - { id: lamp, entity: light.living_lamp, 'x': 200, 'y': 180, glow: true, showName: true }
```

The plan fills the card's width at the canvas' aspect ratio. Badges are at least 40 pt tap targets. Rooms with a
`tap_action` run it where they are tapped; stairs with `goToFloor` get a round icon that changes floor.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:easy-floorplan-card` |
| `title` | | yes | |
| `width`, `height` | 1000 × 600 | yes | The canvas; the plan keeps its ratio |
| `grid`, `snap`, `locked` | | yes | Editor-only, ignored by the card as in the original |
| `rotation`, `rotationPortrait`, `rotationLandscape` | 0 | yes | Quarter turns; portrait/landscape from the app window. Labels stay upright |
| `overlayScale` | `fixed` | yes | `plan` (canvas units, scales with the drawing) or `fixed` (points) |
| `overlayMinWidth`, `zoomedOverlayScale`, `roomFocus`, `zoomControls` | | no | No zoom: plugins have no pinch-zoom or pan primitive. SDK gap |
| `background`, `palette`, named colours | | partly | `#hex`, `rgb()`/`rgba()`, common CSS names, `var(--fp-color-<name>)` and theme variables (`--primary-color`…). `color-mix()` and other CSS functions are ignored |
| `roomTints` | `off` | yes | `auto`: a soft tint per room without a `color` |
| `floors`, `defaultFloor` | | yes | Floor switcher; top-level lists belong to the first floor. `?floor=` links no (plugins don't see the URL) |
| `floorSwitcher` | | partly | A segmented picker above the plan (a menu with 5+ floors); `style`/`layout` are ignored |
| `compactHeader` | `false` | partly | The title and the switcher always share one header row |
| `skin`, `appearance` (line art) | | no | One app look; skins are CSS themes |
| `view: 3d`, `projection`, `wallHeight`, `wallOpacity`, `furniture3d`, `furnitureSeparateSection`, `furnitureSectionHeight`, roofs | | no | 3D needs a 3D/isometric renderer. SDK gap |
| `sunDimming`, `sunlight`, `moonlight`, `ambientDaylight`, `north`, `sunBearing`, `sunShade`, `sunlightColor`, `sunShadeColor`, `sunReach`, `skylightDrop`, `cloudCoverEntity`, light layers | | no | The light simulation needs masks, blending and the sun's position. SDK gap |
| `showDeadSpaces` | `false` | no | Needs the original's wall/opening flood fill and hatch patterns |
| `pressEffect` | `scale` | partly | The app's own press feedback |
| `offlineStyle` | `dim` | partly | `dim` and `none`; `strike` is drawn as `dim` |
| `showViewControls`, `showExport` | | no | No 2D/3D switch or SVG export in the app |
| `historyReplay` | | no | Replaying needs history of every plan entity and a timeline UI; not ported |
| `panels` (callout HUD panels), `symbols` | | no | Not ported |
| **Walls** `x1`…`y2`, `thickness`, `kind: railing` | | yes | `height` (3D) ignored |
| **Openings** `type` (door, window, skylight, passage), `x`, `y`, `length`, `angle`, `entity`, `secondaryEntity`, `invert`, `activeColor`, `inactiveColor`, `flipH`, `flipV`, `sash`, `motion` | | partly | Doors and windows swing open by state (contacts, covers with their position); slide/roll leaves shrink. `sashSpan`, `sliderStyle`, tilt-and-turn, shutter drawing (`shutter*`) and the 3D sill are not drawn |
| Openings `showIcon`, `icon`, actions | | yes | Default action: covers toggle, others open the sheet |
| **Items** `entity`, `attribute`, `x`, `y`, `icon`, `name`, `size`, `activeColor`, `inactiveColor`, `stateColor` (with `icon`), `hideWhenInactive`, `showState`, `showName`, `readings`, `secondaryEntity`, `labelSize`, `badgeDecimals`, `showIcon` | | yes | |
| Items `badgeContent` | `icon` | partly | `icon`, `value`, `none`; `picture` shows the entity picture or a `/local/` `picture` (rounded, not clipped to a circle) |
| Items `labelPosition` | `below` | partly | `below`, `above`, `left`, `right`; `auto` is `below` |
| Items `tap_action`, `hold_action`, `double_tap_action` | per domain | yes | Default: lights, switches, fans and input booleans toggle; everything else opens the sheet |
| Items `glow` (+ `glowRadius`, `glowColor`) | | partly | A soft pool sized by brightness in the light's colour; `stripLength`, spots (`glowWidth`, `glowDirection`) no |
| Items `display: ripple`, `iconAnimation`, `ripple*`, `angle`, `elevation`, `fill`, `badgeEntity`, `showOnlyWhenZoomed`, `area`, `hide*` keys | | no | No animation or icon rotation primitives, no zoom; the 24 `hide*` keys aren't ported |
| **Texts** `x`, `y`, `text`, `entity`, `attribute`, `size`, `color` | | yes | `angle` no (no text rotation) |
| **Furniture** `x`, `y`, `w`, `h`, `angle`, `color`, `entity`, `activeColor`, `stateColor`, `goToFloor`, actions, `showIcon` | | partly | Drawn as plain boxes: the symbol library is SVG art the app can't load. `hand`, awning/curtain cover positions, `visibility` rules no |
| **Areas** `points`, `name`, `showName`, `labelSize`, `color`, `opacity`, `entity`, `stateColor`, `activeColor`, `activeOpacity`, `borderColor`, `borderWidth`, `tap_action` | | yes | |
| Areas `hold_action`, `double_tap_action`, `zoom`, `highlight`, `sideWalls`, `haArea`, `filterEntities` | | no | Location gestures are taps only; no zoom; `haArea`/`filterEntities` are editor helpers |
| **Trackers** `x`, `y`, `w`, `h`, `color`, `dotSize`, `xSensor`/`ySensor` (`entity`, `min`, `max`, `invert`, `presence`) | | partly | A dot (two sensors) or a line (one); no pulse animation |
| Visual editor | | no | Out of scope: edit the plan in Home Assistant |

25 of 36 rows supported (14 fully, 11 partly).

## Permissions

- **Entities** named in the plan's element lists (`entity`, `secondaryEntity`, `shutterEntity`,
  `shutterSecondaryEntity`, `tiltEntity`, `readings[].entity`, tracker sensors, action entities and targets), on the top
  level and inside `floors[]`. **No sensitive domains**: locks, garage/gate/door covers, cameras, people and trackers in
  a plan show as offline. A plugin that wants doors on locks would have to ask for `lock` access for every user; the
  plan works without it.
- **Services**: `light.toggle`, `switch.toggle`, `fan.toggle`, `input_boolean.toggle` and `cover.toggle` for the
  original's default tap actions, and the services written in the plan's own actions (`servicesFromConfig`).

## Original license

The original project is MIT licensed; its license is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
