import type { Metadata } from "next";
import { loadMarketplace } from "@/lib/marketplace";
import LiveIntegrationDetail from "../LiveIntegrationDetail";

export const metadata: Metadata = { title: "Marketplace integration", robots: { index: false, follow: true } };

export default async function MarketplaceLiveDetailPage() {
  const { integrations } = await loadMarketplace();
  return <><noscript><p className="page-subtitle">JavaScript is required to load this integration. <a href="/marketplace">Return to the marketplace</a>.</p></noscript><LiveIntegrationDetail initial={integrations} /></>;
}
