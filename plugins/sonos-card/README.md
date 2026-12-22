# Sonos Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [custom-sonos-card](https://github.com/punxaphil/custom-sonos-card) (Apache-2.0). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [custom-sonos-card](https://github.com/punxaphil/custom-sonos-card) (punxaphil): multi-room media
players with a player, groups, grouping, volumes and favorites. It reads the same Lovelace config
(`custom:sonos-card`), so an existing card works as is for the options marked "yes". Any `media_player` works, not
only Sonos (the grouping uses the standard `media_player.join` / `unjoin`).

```yaml
type: custom:sonos-card
sections: [groups, player, grouping, volumes, media browser]
startSection: groups
entities:
  - media_player.sonos_kitchen
  - media_player.sonos_bedroom
predefinedGroups:
  - name: Inside
    volume: 15
    entities: [media_player.sonos_kitchen, media_player.sonos_bedroom]
mediaBrowser:
  itemsPerRow: 1
```

## Players

Without `entities` the card shows **every media player** it can read; the plugin asks for access to all media
players for that. It can't tell Sonos players from others (`showNonSonosPlayers`), so list `entities` for a Sonos-only
card. Group members come from the `group_members` attribute (first = group leader).

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type`, `title` | | yes | |
| `sections` | all | partly | `player`, `groups`, `grouping`, `volumes`, `media browser` and `queue` work. `search` shows a note: Music Assistant search is the integration's own service (`music_assistant.search`), the card has no profile for it |
| `startSection`, `sectionButtonIcons`, `sectionButtonIconSize` | `player` | yes | |
| `entities`, `excludeItemsInEntitiesList`, `entityId` | | yes | |
| `entityPlatform`, `showNonSonosPlayers` | | no | The platform of an entity isn't visible to plugins |
| `entityName` | | partly | A string, or `entity`, `area`, `floor` and `text` parts; `device` and `parent_device` parts are empty (no device registry in the SDK) |
| `entityNameRegexToReplace`, `entityNameReplacement`, `mediaTitleRegexToReplace`, `mediaTitleReplacement` | | yes | |
| `doNotRememberSelectedPlayer` | `false` | partly | The selected player is remembered in the plugin's storage, not in the URL hash or session storage; `storePlayerInSessionStorage` has no effect |
| `allowGroupMembersOutsideOfEntities` | `false` | no | Members outside `entities` are only read when they are media players the card can read anyway |
| `allowPlayerVolumeEntityOutsideOfGroup`, `player.volumeEntityId` | | yes | |
| `entitiesToIgnoreVolumeLevelFor` | | yes | |
| `dynamicVolumeSlider`, `dynamicVolumeSliderMax`, `dynamicVolumeSliderThreshold` | | yes | |
| `adjustVolumeRelativeToMainPlayer`, `changeVolumeOnSlide`, `inverseGroupMuteState`, `volumeStepSize` | | yes | |
| `predefinedGroups` | | partly | `name`, `entities` (ids or `{ player, volume }`), `volume`, `unmuteWhenGrouped`, `media` (a favorite / source name), `excludeItemsInEntitiesList`. `bass`, `treble`, `loudness`, `speechEnhancement`, `nightSound`, `crossfade`, `touchControls`, `statusLight` need the speaker's own number / switch entities, which the card can't know: not supported |
| `player.*` | | partly | `hideHeader`, `hideEntityName`, `hideArtistAlbum`, `hidePlaylist`, `hideControls`, `hideControl*Button`, `hideVolume`, `hideVolumeMuteButton`, `hideVolumePercentage`, `showSource`, `showChannel`, `showFastForwardAndRewindButtons`, `fastForwardAndRewindStepSizeSeconds`, `showVolumeUpAndDownButtons`, `stopInsteadOfPause`, `controlsColor`, `controlsLargeIcons`, `volumeEntityId`, `artwork.hide`, `artwork.borderRadius`, `artwork.minHeight`, `artwork.fallback`, `artwork.overrides` yes. No: `controlsMargin`, `headerEntityFontSize`, `headerSongFontSize`, `volumeMuteButtonSize`, `volumeSliderHeight` (no CSS sizes), `showAudioInputFormat`, `showBrowseMediaButton` (no media browser), `hideControlFavoriteButton` (Music Assistant favorites need a service), `artwork.hostname`, `artwork.asBackground` (no blur or layering) |
| `player.artwork.overrides` | | partly | All the original's rules (`*Equals`, `*Regexp`, `ifMissing`) but only `imageUrl`s under `/local/`: plugins can't load other URLs; `{{ }}` templates in `imageUrl` aren't evaluated |
| `groups.*` | | partly | `title`, `compact`, `hideCurrentTrack`, `backgroundColor`, `selectedBackgroundColor` yes; `buttonWidth`, `itemMargin`, `speakersFontSize`, `titleFontSize` no (no CSS sizes) |
| `grouping.*` | | partly | `title`, `compact`, `buttonColor`, `buttonIcons`, `disableMainSpeakers`, `dontSortMembersOnTop`, `hideUngroupAllButtons`, `hideVolumes`, `skipApplyButton`, `showCustomIcons` yes; `dontSwitchPlayer`, `buttonFontSize` no |
| `volumes.*` | | partly | `title`, `hideActivePlayerName`, `labelForAllSlider` yes; `hideCogwheel` and `additionalControlsFontSize`: there is no cogwheel (bass, treble, audio delay need the speaker's own entities) |
| `mediaBrowser.*` | | partly | The browser shows the favorites: the player's `source_list` (Sonos favorites) plus `favorites.customFavorites` (`title`, `media_content_id`, `media_content_type`, `thumbnail` under `/local/`), with `title`, `exclude`, `topItems`, `numberToShow`, `customThumbnails` (`/local/`), `itemsPerRow`, `hideHeader`, `hideTitleForThumbnailIcons`. Browsing folders (`startPage`, `shortcut`, `hideItems`, `showOnlyItems`, `onlyFavorites`, `expandOnTap`, `sortByType`, ...) needs the `browse_media` WebSocket call, which plugins don't have. `useTitleAsMediaTitle` / `useThumbnailAsArtwork` aren't applied |
| `queue.*` | | partly | `title`, `hideActivePlayerName`, `itemBackgroundColor`, `itemTextColor`, `selectedItemBackgroundColor`, `selectedItemTextColor`, `showItemControls`, `showDeleteButton`, `twoLineItems` yes. The queue is the Sonos queue (`sonos.get_queue`); tap a song to play it (`sonos.play_queue`), the trash can removes upcoming songs (`sonos.remove_from_queue`). Drag-to-reorder, "play next" and the Music Assistant queue (`mass_queue`, `autoplay`) aren't available |
| `search.*` | | no | Music Assistant's own search service isn't part of the app's profiles |
| `baseFontSize`, `fontFamily`, `footerHeight`, `heightPercentage`, `widthPercentage`, `minWidth`, `listItemHeight` | | no | Plugins don't take CSS or sizes |
| Visual editor, theme variables | | no | The app has no card editor for plugins; colours follow the app's theme |

## Permissions

- **All media players** (`media_player.*`), for the default of showing every player; `entities` only narrows what the
  card shows.
- `media_player.media_play`, `media_pause`, `media_stop`, `media_next_track`, `media_previous_track`, `media_seek`,
  `volume_set`, `volume_mute`, `volume_up`, `volume_down`, `shuffle_set`, `repeat_set`, `select_source`, `play_media`,
  `join`, `unjoin`, `turn_on`, `turn_off`, `sonos.get_queue`, `sonos.play_queue`, `sonos.remove_from_queue`.
- 512 bytes of storage for the selected player.

## Original license

The original project is Apache-2.0 licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
