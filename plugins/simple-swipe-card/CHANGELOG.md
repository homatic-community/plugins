# Changelog

## 0.2.0
- Also answers `custom:swipe-card` (bramkragten): `cards`, `parameters` (`direction`, `loop`, `autoplay`, `pagination`, `slidesPerView`, `spaceBetween`), `reset_after` and `start_card` (with `reset_after`) are mapped onto the existing options. No new permissions.

## 0.1.0
- First version: swipeable cards with pagination dots and icons, loop modes, vertical swiping, auto-swipe,
  reset-after, `state_entity` sync and visibility conditions.
- Carousel mode (`view_mode`, `card_min_width`, `carousel_alignment`, `card_spacing`), `screen` and `user` visibility
  conditions, Jinja templates in `auto_swipe_interval`, `reset_after_timeout` and `reset_target_card`.
