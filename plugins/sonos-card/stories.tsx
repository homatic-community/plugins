// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, type Rendered } from "@homatic/testing";
import { config, entities, serviceResponses } from "./test/fixtures.ts";

const base = { entities: entities(), serviceResponses, locale: { language: "en", uses24h: true } };
const tap = (...labels: string[]) => async (r: Rendered) => {
  for (const l of labels) await r.press(r.find("Pressable", (b) => b.props.accessibilityLabel === l));
};
const B = "media_player.sonos_bedroom"; const L = "media_player.sonos_living_room";

export default defineStories([
  { name: "Player", config, ...base },
  { name: "Player with all controls", config: { ...config, player: { showFastForwardAndRewindButtons: true, showVolumeUpAndDownButtons: true, showSource: true, showChannel: true, controlsLargeIcons: true, controlsColor: "#ff2d55" } }, ...base },
  { name: "Slim player", config: { ...config, player: { hideHeader: true, hideVolumePercentage: true, hideControlShuffleButton: true, hideControlRepeatButton: true, artwork: { hide: true } } }, ...base },
  { name: "Artwork override", config: { ...config, player: { artwork: { borderRadius: 16, overrides: [{ mediaTitleEquals: "Legendary Song", imageUrl: "/local/radio.png" }] } } }, ...base },
  { name: "Groups", config: { ...config, sections: ["groups", "player"], startSection: "groups", groups: { title: "Rooms" } }, ...base },
  { name: "Compact groups without tracks", config: { ...config, sections: ["groups"], groups: { compact: true, hideCurrentTrack: true } }, ...base },
  { name: "Grouping", config: { ...config, sections: ["grouping"], predefinedGroups: [{ name: "Inside", volume: 15, entities: [B, L] }, { name: "All", excludeItemsInEntitiesList: true, entities: [] }] }, ...base },
  { name: "Grouping with pending change", config: { ...config, sections: ["grouping"] }, ...base, play: tap("Bedroom") },
  { name: "Grouping without apply button", config: { ...config, sections: ["grouping"], grouping: { skipApplyButton: true, hideVolumes: true, dontSortMembersOnTop: true } }, ...base },
  { name: "Volumes", config: { ...config, sections: ["volumes"], volumes: { title: "Levels" }, entitiesToIgnoreVolumeLevelFor: [] }, ...base },
  { name: "Dynamic volume slider", config: { ...config, sections: ["volumes"], dynamicVolumeSlider: true, dynamicVolumeSliderThreshold: 40, dynamicVolumeSliderMax: 50 }, ...base },
  { name: "Favorites grid", config: { ...config, sections: ["media browser"] }, ...base },
  { name: "Favorites list with custom favorites", config: { ...config, sections: ["media browser"], mediaBrowser: { itemsPerRow: 1, favorites: { title: "My favorites", customFavorites: { all: [{ title: "BBC", media_content_id: "x-rincon-mp3radio://bbc", media_content_type: "music" }] }, exclude: ["tv"], topItems: ["Morning Jazz"] } } }, ...base },
  { name: "All sections", config: { ...config, title: "Home audio" }, ...base },
  { name: "Queue", config: { ...config, sections: ["player", "queue"], queue: { title: "Songs" } }, ...base, play: tap("Queue") },
  { name: "Queue options", config: { ...config, sections: ["queue"], queue: { hideActivePlayerName: true, twoLineItems: false, showDeleteButton: false, itemBackgroundColor: "#2b3a55", itemTextColor: "#ffffff", selectedItemBackgroundColor: "#1f7a4d", selectedItemTextColor: "#ffffff" } }, ...base },
  { name: "Queue empty", config: { ...config, sections: ["queue"] }, ...base, serviceResponses: { "sonos.get_queue": { "media_player.sonos_kitchen": [] } } },
  { name: "Queue not readable", config: { ...config, sections: ["queue"] }, ...base, serviceResponses: undefined },
  { name: "Search section (not available)", config: { ...config, sections: ["player", "search"] }, ...base, play: tap("Search") },
  { name: "Player names", config: { ...config, sections: ["groups"], entityNameRegexToReplace: "^Kitchen$", entityNameReplacement: "Cooking", mediaTitleRegexToReplace: " Song", mediaTitleReplacement: "" }, ...base },
  { name: "Only some players", config: { ...config, sections: ["groups"], entities: [B, L] }, ...base },
  { name: "Hungarian", config, ...base, locale: { language: "hu", uses24h: true } },
  { name: "Service error", config, ...base, serviceError: "EFAILED", play: tap("Pause") },
  { name: "Selected player unavailable", config, ...base, entities: entities({ unavailable: true }) },
  { name: "No players", config, ...base, entities: {} },
  { name: "Unknown entityId", config: { ...config, entityId: "media_player.nope", entities: ["media_player.nope"] }, ...base },
]);
