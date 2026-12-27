import { useConfig } from "@homatic/sdk";
import AquariumCard from "./aquarium.tsx";
import LinkyCard from "./linky.tsx";
import SolarCard from "./solar.tsx";
import StandardCard from "./standard-card.tsx";

/** One plugin for the appliance cards in use; the card type picks the view. */
export default function ApplianceCards() {
  const { type } = useConfig<{ type?: string }>();
  switch (type) {
    case "custom:appliance-linky-card": return <LinkyCard />;
    case "custom:appliance-solar-card": return <SolarCard />;
    case "custom:appliance-washer-card": return <StandardCard kind="washer" />;
    case "custom:appliance-dryer-card": return <StandardCard kind="dryer" />;
    case "custom:appliance-dishwasher-card": return <StandardCard kind="dishwasher" />;
    case "custom:appliance-fridge-card": return <StandardCard kind="fridge" />;
    case "custom:appliance-water-heater-card": return <StandardCard kind="water-heater" />;
    default: return <AquariumCard />;
  }
}
