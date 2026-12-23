import type { StaticImageData } from "next/image";
import dashboard from "../public/screenshots/dashboard.png";
import dashboardWide from "../public/screenshots/dashboard-wide.png";
import dashboardAddWidget from "../public/screenshots/dashboard-add-widget.png";
import devices from "../public/screenshots/devices.png";
import groups from "../public/screenshots/groups.png";
import map from "../public/screenshots/map.png";
import automationEdit from "../public/screenshots/automation-edit.png";
import integrationsInstalled from "../public/screenshots/integrations-installed.png";
import integrationsMarketplace from "../public/screenshots/integrations-marketplace.png";

const imageUrl = (image: StaticImageData | string): string =>
  typeof image === "string" ? image : image.src;

export const screenshots = {
  dashboard: imageUrl(dashboard),
  dashboardWide: imageUrl(dashboardWide),
  dashboardAddWidget: imageUrl(dashboardAddWidget),
  devices: imageUrl(devices),
  groups: imageUrl(groups),
  map: imageUrl(map),
  automationEdit: imageUrl(automationEdit),
  integrationsInstalled: imageUrl(integrationsInstalled),
  integrationsMarketplace: imageUrl(integrationsMarketplace),
};
