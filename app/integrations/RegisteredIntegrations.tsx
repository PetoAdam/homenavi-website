"use client";

import { Pill } from "../components/ui";
import { MarketplaceStatus, useMarketplaceData } from "../components/MarketplaceProvider";
import { capabilities, formatVersion, integrationDetailHref } from "@/lib/integrations";

export function MarketplaceCount() {
  const { integrations, status } = useMarketplaceData();
  return <span>{integrations.length} integrations {status === "live" ? "registered" : "(snapshot)"}</span>;
}

export function RegisteredIntegrations() {
  const { integrations } = useMarketplaceData();
  return <section className="section reveal">
    <h2 className="page-title">Registered integrations</h2>
    <p className="page-subtitle">Each entry links to its marketplace detail page with manifest, previews and install instructions.</p>
    <p className="marketplace-source"><MarketplaceStatus /></p>
    <div className="integration-grid">
      {integrations.map((integration) => <a key={integration.id} className="integration-card" href={integrationDetailHref(integration.id)}>
        <div className="integration-card-head"><h3>{integration.name}</h3><div className="integration-badges">
          {integration.verified && <Pill variant="success" label="Verified" />}
          <Pill variant="primary" label={formatVersion(integration.version)} />
        </div></div>
        <p className="card-desc">{integration.description}</p>
        <div className="integration-meta"><span>{integration.publisher}</span><div className="caps">{capabilities(integration).slice(0, 3).map((capability) => <span key={capability}>{capability}</span>)}</div></div>
      </a>)}
    </div>
    {!integrations.length ? <p className="card-desc">No integrations are available.</p> : null}
  </section>;
}
