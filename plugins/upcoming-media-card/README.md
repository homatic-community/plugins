# Upcoming Media Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [upcoming-media-card](https://github.com/custom-cards/upcoming-media-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [upcoming-media-card](https://github.com/custom-cards/upcoming-media-card) (custom-cards): upcoming
and recently added movies, shows, games or music from the "upcoming media" sensors (Sonarr, Radarr, Plex, Emby,
Trakt, Steam, …) as poster or fanart rows. It reads the same Lovelace config and the sensor's `data` attribute, so
an existing `custom:upcoming-media-card` works as is for the options marked "yes".

```yaml
type: custom:upcoming-media-card
entity: sensor.recently_added_tv
title: TV
image_style: fanart
corner_radius: 10
collapse: flag=true
sort_by: number
line2_text: $day, $date $time
```

## Images

The card shows a poster / fanart only when the item's `poster` / `fanart` is a file under `/local/`. The usual
Sonarr / Radarr / Plex image URLs point at other servers; Homatic plugins can't load remote images (the host only
loads entity pictures and `/local/` files), so such items get a placeholder icon. Everything else (title, lines,
flags, sorting, ...) works.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:upcoming-media-card` |
| `entity` | required | yes | A `sensor` whose `data` attribute is the item list (or its JSON text); the first entry holds the defaults (`title_default`, `line1_default`, ..., `icon`) |
| `title` | | yes | Card title |
| `date` | `mm/dd/yy` | yes | Tokens `dd d mm m yyyy yy` (the code's default; the README of the original says `ddmmyy`) |
| `clock` | `12` | yes | `12` or `24` |
| `max` | all | yes | Maximum number of items (the original's README says 5, its code shows all when unset) |
| `image_style` | `poster` | partly | `poster` or `fanart` layout; the picture itself only from `/local/` files (see Images) |
| `corner_radius` | `0` | yes | Points, 0 to 24 |
| `hide_empty` | `false` | yes | Draws nothing when there are no items |
| `hide_flagged`, `hide_unflagged` | `false` | yes | By the item's `flag` |
| `flag` | `true` | yes | The corner triangle for flagged items |
| `flag_color`, `icon`, `icon_color` | | yes | `icon: none` hides the corner icon. CSS colours: hex, `rgb()`, a few names, `var(--primary-color)`-style theme variables mapped to Homatic tokens |
| `accent_color`, `border_color` | per style | yes | Fanart row background and border |
| `title_text`, `line1_text` ... `line4_text` | sensor defaults | yes | Keywords `$title $episode $genres $number $rating $release $runtime $studio $price $day $date $time $aired $album $artist $channel $views $likes $dislikes $live_status $tmdb_id $cast $director $creator $providers $empty`; `-` separated sections whose keyword has no value are dropped |
| `title_size`, `line_size`, `line1_size` ... `line4_size` | `large` / `medium` / `small` | yes | `large` 18, `medium` 14, `small` 12 points |
| `title_color`, `line_color`, `line1_color` ... `line4_color` | | yes | |
| `text_shadows`, `box_shadows`, `all_shadows` | `true` | no | Plugins have no shadow style |
| `enable_transparency` | `false` | yes | A translucent fanart row instead of an opaque one |
| `overflow` | `false` | partly | Columns by card width (as many as fit, up to `max_columns`) instead of the browser window's height |
| `max_columns` | | yes | 1 to 6 |
| `collapse` | | yes | `attr=value` groups matching items first, a number keeps the first N; a chevron expands the rest. Mutually exclusive with `overflow` |
| `filter` | | yes | `attr=value` (partial, case-insensitive; empty value = attribute missing) |
| `sort_by`, `sort_ascending` | `true` | yes | By any item attribute (numbers, dates, text) |
| `enable_tooltips` | `false` | partly | A long press on an item opens its `summary` in a sheet |
| `tooltip_delay` | `750` | no | The long-press time is the system's |
| `url` | | no | Opening links isn't possible: the SDK has no action that opens a web address (`useAction` refuses `url`) |
| `enable_trailers`, `disable_hyperlinks` | | no | Same reason: items' `deep_link` / `trailer` can't be opened; there is nothing to disable |
| Visual editor, `card_mod` | | no | The app has no card editor for plugins; no CSS |

## Permissions

- The sensor named in `entity`. No services, no templates.

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
