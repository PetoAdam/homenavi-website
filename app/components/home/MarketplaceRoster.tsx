"use client";

import { formatVersion, integrationDetailHref } from "@/lib/integrations";
import { MarketplaceStatus, useMarketplaceData } from "../MarketplaceProvider";

export default function MarketplaceRoster() {
  const { integrations } = useMarketplaceData();
  const roster = integrations.slice(0, 5);
  return <section className="section roster reveal" aria-labelledby="roster-title">
    <h2 id="roster-title">Integration roster</h2>
    <p className="roster-count">Showing {roster.length} of {integrations.length} integrations <span className="roster-source"><MarketplaceStatus /></span></p>
    <ul className="roster-list">
      {roster.map((item) => <li className="roster-row" key={item.id}>
        <a href={integrationDetailHref(item.id)}>{item.name}</a>
        <span className="roster-desc">{item.description}</span>
        <span className="roster-version">{formatVersion(item.version)}</span>
      </li>)}
    </ul>
    <a className="btn primary" href="/integrations">Explore all integrations</a>
  </section>;
}
