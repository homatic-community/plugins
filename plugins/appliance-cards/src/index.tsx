import { useConfig } from "@homatic/sdk";
import AquariumCard from "./aquarium.tsx";
import LinkyCard from "./linky.tsx";
import SolarCard from "./solar.tsx";

/** One plugin for the appliance cards in use; the card type picks the view. */
export default function ApplianceCards() {
  const { type } = useConfig<{ type?: string }>();
  switch (type) {
    case "custom:appliance-linky-card": return <LinkyCard />;
    case "custom:appliance-solar-card": return <SolarCard />;
    default: return <AquariumCard />;
  }
}
