# Changelog

## 0.4.0
- No card of its own (manifest `cardChrome: "none"`, SDK 0.2.6): the swiped cards keep their own frames, nothing is
  drawn around them. The pagination sits on the cards (bottom centre; right edge when swiping vertically), like the
  original on the web.

## 0.3.0
- The cards slide under the finger: every card is a page of the SDK's native `Pager` (0.2.5), so a drag moves the
  card with it and snaps, and dots, auto-swipe, reset and `state_entity` changes slide there too instead of switching
  instantly. `loop_mode` `loopback` and `infinite` wrap continuously past the last card (single mode).
- `carousel_alignment: center` now behaves like `start` (the pager snaps to the first visible card); a carousel takes
  at most six cards side by side.

## 0.2.0
- Also answers `custom:swipe-card` (bramkragten): `cards`, `parameters` (`direction`, `loop`, `autoplay`, `pagination`, `slidesPerView`, `spaceBetween`), `reset_after` and `start_card` (with `reset_after`) are mapped onto the existing options. No new permissions.

## 0.1.0
- First version: swipeable cards with pagination dots and icons, loop modes, vertical swiping, auto-swipe,
  reset-after, `state_entity` sync and visibility conditions.
- Carousel mode (`view_mode`, `card_min_width`, `carousel_alignment`, `card_spacing`), `screen` and `user` visibility
  conditions, Jinja templates in `auto_swipe_interval`, `reset_after_timeout` and `reset_target_card`.
