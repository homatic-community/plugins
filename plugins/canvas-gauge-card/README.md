# Canvas Gauge Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [canvas-gauge-card](https://github.com/custom-cards/canvas-gauge-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [canvas-gauge-card](https://github.com/custom-cards/canvas-gauge-card) (helto4real), which shows a
sensor with the [canvas-gauges](https://canvas-gauges.com) library. The `gauge:` map takes the library's option names;
this plugin draws radial and linear gauges from `Path` and `Text` primitives and understands the common options.

```yaml
type: custom:canvas-gauge-card
entity: sensor.processor_use
name: Processor (%)
card_height: 145
shadow_height: 15%
gauge:
  type: radial-gauge
  width: 220
  height: 220
  startAngle: 90
  ticksAngle: 180
  valueBox: false
  majorTicks: ["0", "10", "20", "30", "40", "50", "60", "70", "80", "90", "100"]
  minorTicks: 2
  highlights: [{ from: 80, to: 100, color: "rgba(200, 50, 50, .75)" }]
  borders: false
```

Sizes are in the library's pixels and scale down to the card width. `card_height` crops the gauge below that height (the
drawing is cut analytically, since a plugin cannot clip): a half gauge in a 125 high card shows only its upper part.

## Card options

| Option | Supported | Notes |
| --- | --- | --- |
| `entity` | yes | A numeric sensor; other states are shown as text under the gauge |
| `name` | yes | Shown in a translucent band under the gauge |
| `card_height` | yes | Crops the gauge |
| `background_color` | yes | Any CSS colour incl. `rgba()` |
| `font_size` | yes | `1em`, `0.9em`, `14px` (the name's size, scaled with the gauge) |
| `shadow_height` | yes | `%` of the gauge height or px: the name band's height |
| `shadow_bottom` | yes | px between gauge and band |
| `dropshadow` | partly | `false` makes the band fainter; there is no real shadow |
| `gauge` | yes | See below |

## `gauge` options (canvas-gauges names)

| Option | Supported | Notes |
| --- | --- | --- |
| `type` | yes | `radial-gauge` (default) or `linear-gauge` |
| `width`, `height` | yes | Library pixels; the plugin scales to the card |
| `minValue`, `maxValue`, `startAngle`, `ticksAngle` | yes | Radial scale as in the library (`startAngle` from 6 o'clock, clockwise) |
| `majorTicks`, `minorTicks`, `strokeTicks`, `ticksWidth`, `ticksWidthMinor` | yes | Labels are the `majorTicks` strings |
| `highlights`, `highlightsWidth`, `highlightsLineCap` | yes | Colours with alpha; the library's default bands when not given |
| `colorPlate`, `colorMajorTicks`, `colorMinorTicks`, `colorNumbers`, `colorTitle`, `colorUnits` | yes | Any CSS colour |
| `colorPlateEnd`, `colorNeedleEnd` (as the needle outline), other `...End` colours | partly | Gradients are not drawn: the start colour is used |
| `borders`, `borderOuterWidth`, `borderMiddleWidth`, `borderInnerWidth`, `borderShadowWidth`, `colorBorderOuter`, `colorBorderMiddle`, `colorBorderInner`, `colorBorderShadow` | yes | Flat rings instead of gradients |
| `title`, `units`, `fontTitleSize`, `fontUnitsSize`, `fontNumbersSize` | yes | `fontNumbersSize: 0` hides the numbers. `fontValueSize` sizes the value box |
| `valueBox`, `valueInt`, `valueDec`, `colorValueBoxBackground`, `colorValueText`, `valueBoxBorderRadius` | yes | `colorValueBoxRect`, `colorValueBoxShadow`, `valueTextShadow`, `valueBoxStroke`, `valueBoxWidth` are ignored |
| `needle`, `needleType` (`arrow`, `line`), `needleWidth`, `needleStart`, `needleEnd`, `colorNeedle`, `needleShadow`, `needleCircleSize`, `needleCircleInner`, `needleCircleOuter`, `colorNeedleCircleOuter`, `colorNeedleCircleInner` | yes | |
| `barWidth`, `barProgress`, `colorBar`, `colorBarProgress` | yes | Radial: off unless `barWidth` is set. Linear: the main bar |
| Linear: `barBeginCircle`, `tickSide`, `needleSide: none` | partly | Round or flat bar end, ticks left or right; `numberSide`, `barLength`, `barStrokeWidth`, `colorBarStroke` are ignored |
| `animation`, `animationDuration`, `animationRule`, `animatedValue`, `animateOnInit` | no | The app animates native shapes by itself |
| `fontNumbers`, `fontTitle`, `fontUnits`, `fontValue`, `fontNumbersStyle` and other font families/weights | no | The SDK has no font families |
| `ticksAngle` over 360, `colorBarEnd`, `needleShadow` colours, `colorNeedleShadowUp/Down`, `colorNeedleStart`, `barShadow`, `plateBorder*` and the many other cosmetic options | no | Not drawn |
| `value`, `listeners`, `renderTo` (JavaScript-only options) | n/a | |

Gaps: no gradients (`...End` colours), no fonts, no drop shadows (no SDK equivalent).

## Permissions

The configured `entity` (read only).
