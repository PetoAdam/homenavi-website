import { PageHeader } from "../components/ui";
import { loadMarketplace } from "../../lib/marketplace";
import MarketplaceClient from "./MarketplaceClient";

export default async function MarketplacePage() {
  const { integrations } = await loadMarketplace();

  return (
    <>
      <section className="section">
        <PageHeader
          title="Marketplace"
          subtitle="Community integrations for devices, dashboards, and automations."
        />
        <MarketplaceClient integrations={integrations} />
      </section>
    </>
  );
}
