// The card's own log sits under it in the canvas; the addon panel (actions, interactions) has nothing to show.
import { addons } from "storybook/manager-api";

addons.setConfig({ layoutCustomisations: { showPanel: () => false } });
