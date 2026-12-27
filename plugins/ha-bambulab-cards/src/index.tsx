import { useConfig } from "@homatic/sdk";
import AmsCard from "./ams.tsx";
import PrintControlCard from "./control.tsx";
import PrintStatusCard from "./status.tsx";

/** One plugin for the Bambu Lab cards; the card type picks the view. */
export default function BambuLabCard() {
  const { type } = useConfig<{ type?: string }>();
  switch (type) {
    case "custom:ha-bambulab-ams-card": return <AmsCard />;
    case "custom:ha-bambulab-print_control-card":
    case "custom:ha-bambulab-skipobject-card": return <PrintControlCard />;
    default: return <PrintStatusCard />;
  }
}
